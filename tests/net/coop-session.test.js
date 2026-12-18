import { describe, expect, it } from 'vitest';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { step } from '../../src/engine/step.js';
import { joinRefusal } from '../../src/net/coop-difficulty.js';
import { createBattle, createMinion } from '../../src/engine/state.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { hydrateState, serializeState } from '../../src/net/protocol.js';
import { getCoopAiCommands } from '../../src/net/coop-ai.js';
import { createCoopSession } from '../../src/net/coop.js';
import { PROTOCOL_VERSION } from '../../src/net/protocol.js';
import { setLang, t } from '../../src/i18n/index.js';
import { unitName } from '../../src/ui/battle/render.js';
import { resolveBossDef } from '../../src/game/difficulty.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { battle } from '../fixtures.js';
import { createMockPeerNetwork, flush, makeSampleBattle } from './coop-helpers.js';

describe('net/coop session', () => {
  it('connects Host and Guest, assigns heroes, validates commands, and reverts to AI on disconnect', async () => {
    const MockPeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: MockPeer });
    const guest = createCoopSession({ PeerClass: MockPeer });

    const partyIds = ['guardian', 'cleric', 'ranger', 'mage', 'assassin'];
    host.hostRoom({ name: '房主小明', bossId: 'stone-golem', partyIds, teamLevel: 3 });
    await flush();

    const hostState = host.getState();
    expect(hostState.active).toBe(true);
    expect(hostState.room.assignments.guardian).toBe(hostState.myId);

    guest.joinRoom({ code: hostState.room.code, name: '隊友小華' });
    await flush();

    const guestState = guest.getState();
    expect(guestState.active).toBe(true);
    expect(guestState.room.players.length).toBe(2);
    // Guest should be auto-assigned the first unclaimed hero ('cleric')
    expect(guestState.room.assignments.cleric).toBe(guestState.myId);

    // Command validation on Host
    const received = [];
    host.subscribe((ev) => {
      if (ev.type === 'remoteCmd') received.push(ev.cmd);
    });
    // Allowed: Guest casts cleric
    guest.sendBattleCmd({ type: 'cast', heroId: 'cleric', skillIndex: 0 });
    // Rejected: Guest tries to cast Host's guardian
    guest.sendBattleCmd({ type: 'cast', heroId: 'guardian', skillIndex: 0 });
    await flush();
    expect(received).toEqual([{ type: 'cast', heroId: 'cleric', skillIndex: 0 }]);

    // Guest leaves -> cleric seamlessly reverts to AI (null)
    guest.leave();
    await flush();
    expect(host.getState().room.players.length).toBe(1);
    expect(host.getState().room.assignments.cleric).toBeNull();

    host.leave();
  });
  it('the host formation rides on room sync; unknown or un-owned ids are ignored; guests cannot set it', async () => {
    const MockPeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: MockPeer });
    const guest = createCoopSession({ PeerClass: MockPeer });
    const partyIds = ['guardian', 'cleric', 'ranger', 'mage', 'assassin'];
    const save = { unlockedFormations: ['iron-wall', 'assault'] };
    host.hostRoom({ name: '房主', bossId: 'stone-golem', partyIds, teamLevel: 3, formationId: 'iron-wall' });
    await flush();
    expect(host.getState().room.formationId).toBe('iron-wall');
    guest.joinRoom({ code: host.getState().room.code, name: '隊友' });
    await flush();
    expect(guest.getState().room.formationId).toBe('iron-wall');

    host.hostSetFormation('assault', save);
    await flush();
    expect(guest.getState().room.formationId).toBe('assault');

    host.hostSetFormation('toString', save);
    host.hostSetFormation('nope', save);
    await flush();
    expect(host.getState().room.formationId).toBe('assault');

    // an id the host's save does not own resolves like the battle does: to balanced
    host.hostSetFormation('renewal', save);
    await flush();
    expect(host.getState().room.formationId).toBe('balanced');
    expect(guest.getState().room.formationId).toBe('balanced');

    host.hostSetFormation('assault', save);
    guest.hostSetFormation?.('renewal', { unlockedFormations: ['renewal'] });
    await flush();
    expect(host.getState().room.formationId).toBe('assault');
    expect(guest.getState().room.formationId).toBe('assault');
    host.leave();
  });

  it('a host who unlocks formations after the room was created can then pick one, and the guest sees it', async () => {
    const MockPeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: MockPeer });
    const guest = createCoopSession({ PeerClass: MockPeer });
    host.hostRoom({
      name: '房主', bossId: 'stone-golem', partyIds: ['guardian', 'cleric', 'ranger', 'mage', 'assassin'], teamLevel: 1, formationId: null,
    });
    await flush();
    guest.joinRoom({ code: host.getState().room.code, name: '隊友' });
    await flush();
    expect(host.getState().room.formationId).toBeNull();
    // the host's save gains formations mid-room (won 5-1 and came back to the lobby)
    host.hostSetFormation('assault', { unlockedFormations: ['assault'] });
    await flush();
    expect(host.getState().room.formationId).toBe('assault');
    expect(guest.getState().room.formationId).toBe('assault');
    host.leave();
  });

  it('a host picking a formation the save does not own while the room is still null resolves to balanced', async () => {
    const MockPeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: MockPeer });
    host.hostRoom({
      name: '房主', bossId: 'stone-golem', partyIds: ['guardian', 'cleric', 'ranger', 'mage', 'assassin'], teamLevel: 1, formationId: null,
    });
    await flush();
    host.hostSetFormation('assault', { unlockedFormations: [] });
    expect(host.getState().room.formationId).toBe('balanced');
    host.leave();
  });

  it('a guest-sent setFormation battleCmd is dropped on the host and never reaches the engine', async () => {
    const MockPeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: MockPeer });
    const guest = createCoopSession({ PeerClass: MockPeer });
    host.hostRoom({ name: '房主', bossId: 'stone-golem', partyIds: ['guardian', 'cleric', 'ranger', 'mage', 'assassin'], teamLevel: 1 });
    await flush();
    guest.joinRoom({ code: host.getState().room.code, name: '隊友' });
    await flush();
    const received = [];
    host.subscribe((ev) => { if (ev.type === 'remoteCmd') received.push(ev.cmd); });
    guest.sendBattleCmd({ type: 'setFormation', formationId: 'assault' });
    guest.sendBattleCmd({ type: 'bogus', x: 1 });
    guest.sendBattleCmd({ type: 'focus', heroId: 'cleric' });
    guest.sendBattleCmd({ type: 'cast', heroId: 'cleric', skillIndex: 0 });
    await flush();
    expect(received.map((c) => c.type)).toEqual(['focus', 'cast']);
    host.leave();
  });
});

describe('co-op 的守護連攜鎖', async () => {
  const { step } = await import('../../src/engine/step.js');
  const { FIXTURE_COMBO_ID, installFixtureCombo } = await import('../combo-fixture.js');
  it('隊友送來鎖住的連攜:房主引擎忽略,不耗冷卻;解鎖後同一個指令可以施放', async () => {
    const remove = installFixtureCombo();
    try {
      const MockPeer = createMockPeerNetwork();
      const host = createCoopSession({ PeerClass: MockPeer });
      const guest = createCoopSession({ PeerClass: MockPeer });
      const partyIds = ['shield-knight', 'dawn-priest', 'star-mage', 'flame-swordsman', 'gale-ranger'];
      host.hostRoom({ name: '房主', bossId: 'stone-golem', partyIds, teamLevel: 3 });
      await flush();
      guest.joinRoom({ code: host.getState().room.code, name: '隊友' });
      await flush();
      expect(host.getState().room.assignments['dawn-priest']).toBe(guest.getState().myId);
      const received = [];
      host.subscribe((ev) => { if (ev.type === 'remoteCmd') received.push(ev.cmd); });
      guest.sendBattleCmd({ type: 'combo', comboId: FIXTURE_COMBO_ID });
      await flush();
      expect(received).toHaveLength(1);

      const save = createNewSave(1000);
      const unlockedSave = { ...save, heroes: { ...save.heroes, 'dawn-priest': { unlocked: true, skillLevels: [1, 1] } } };
      const locked = createBattle(buildBattleConfig({ save: unlockedSave, bossId: 'stone-golem', partyIds, seed: 1 }));
      const r1 = step(locked, 0.1, received);
      expect(r1.events.some((e) => e.type === 'comboUsed')).toBe(false);
      expect(r1.state.heroes.every((h) => h.cooldowns[1] <= 0)).toBe(true);

      const open = createBattle(buildBattleConfig({ save: { ...unlockedSave, unlockedCombos: [FIXTURE_COMBO_ID] }, bossId: 'stone-golem', partyIds, seed: 1 }));
      expect(step(open, 0.1, received).events.some((e) => e.type === 'comboUsed' && e.comboId === FIXTURE_COMBO_ID)).toBe(true);
      guest.leave(); host.leave();
    } finally { remove(); }
  });
});

describe('co-op 大廳的守護連攜清單', () => {
  it('房主的解鎖清單跟著房間同步;只收字串;房主可更新', async () => {
    const MockPeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: MockPeer });
    const guest = createCoopSession({ PeerClass: MockPeer });
    host.hostRoom({ name: '房主', bossId: 'stone-golem', partyIds: ['guardian', 'cleric', 'ranger', 'mage', 'assassin'], teamLevel: 1, unlockedCombos: ['a', 7, null, 'a'] });
    await flush();
    expect(host.getState().room.unlockedCombos).toEqual(['a']);
    guest.joinRoom({ code: host.getState().room.code, name: '隊友' });
    await flush();
    expect(guest.getState().room.unlockedCombos).toEqual(['a']);
    host.hostSetUnlockedCombos(['a', 'b']);
    await flush();
    expect(guest.getState().room.unlockedCombos).toEqual(['a', 'b']);
    guest.hostSetUnlockedCombos(['z']);
    await flush();
    expect(host.getState().room.unlockedCombos).toEqual(['a', 'b']);
    guest.leave(); host.leave();
  });
  it('沒給清單時是空陣列', async () => {
    const host = createCoopSession({ PeerClass: createMockPeerNetwork() });
    host.hostRoom({ name: '房主', bossId: 'stone-golem', partyIds: ['guardian', 'cleric', 'ranger', 'mage', 'assassin'] });
    await flush();
    expect(host.getState().room.unlockedCombos).toEqual([]);
    host.leave();
  });
});

describe('co-op AI 與全隊必殺', async () => {
  const { step } = await import('../../src/engine/step.js');
  const PARTY = ['shield-knight', 'tide-warden', 'dawn-priest', 'seraph-healer', 'forest-guardian'];
  const unlockAll = (save) => ({ ...save, heroes: Object.fromEntries(Object.entries(save.heroes).map(([id, r]) => [id, { ...r, unlocked: true }])) });
  function leviathanBattle(unlockedCombos = []) {
    const save = { ...unlockAll(createNewSave(1000)), unlockedCombos };
    const state = createBattle(buildBattleConfig({ save, bossId: 'abyss-leviathan', partyIds: PARTY, inspireStacks: 0, seed: 7 }));
    for (const h of state.heroes) h.cooldowns = [0, 0];
    return state;
  }
  const waveCast = (state, remaining) => { state.boss.cast = { abilityId: 'tidal-wave', remaining, total: 3, targetIds: state.heroes.map((h) => h.id) }; };
  const teamSupport = (state, cmd) => {
    if (cmd.type !== 'cast') return false;
    const skill = state.heroes.find((h) => h.id === cmd.heroId).def.skills[cmd.skillIndex];
    return skill.target === 'allAllies' && skill.responds.some((r) => r === 'mitigate' || r === 'heal');
  };

  it('巨浪快打下來時,AI 控制的兩位英雄放出已解鎖的守護連攜', () => {
    const state = leviathanBattle(['holy-bulwark']);
    waveCast(state, 1.2);
    expect(getCoopAiCommands(state, PARTY)).toContainEqual({ type: 'combo', comboId: 'holy-bulwark' });
  });
  it('連攜沒解鎖、或搭檔不是 AI 時不放連攜', () => {
    const locked = leviathanBattle([]);
    waveCast(locked, 1.2);
    expect(getCoopAiCommands(locked, PARTY).some((c) => c.type === 'combo')).toBe(false);
    const human = leviathanBattle(['holy-bulwark']);
    waveCast(human, 1.2);
    expect(getCoopAiCommands(human, PARTY.filter((id) => id !== 'dawn-priest')).some((c) => c.type === 'combo')).toBe(false);
  });
  it('沒有連攜時,每次巨浪最多放兩個全隊防守技能', () => {
    const state = leviathanBattle([]);
    waveCast(state, 2.5);
    const first = getCoopAiCommands(state, PARTY).filter((c) => teamSupport(state, c));
    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThanOrEqual(2);
    // 已經放了兩個(冷卻剛開始),之後的 tick 不再放
    let after = state;
    for (const c of first) after = step(after, 0.1, [c]).state;
    after.boss.cast = { ...state.boss.cast, remaining: 2.2 };
    after.heroes.forEach((h) => { h.statuses = h.statuses.filter((s) => !['mitigate', 'guard', 'immune'].includes(s.kind)); h.shield = null; });
    const more = getCoopAiCommands(after, PARTY).filter((c) => teamSupport(after, c));
    expect(first.length + more.length).toBeLessThanOrEqual(2);
  });
  it('5 秒的最終巨浪:AI 不在讀條一開始就放防守(效果會在打到前消失),全隊擋住', () => {
    let state = leviathanBattle([]);
    state.boss.phase = 3;
    state.heroes.forEach((h) => { h.attackTimer = 999; });
    state.enemies[0].attackTimer = 999;
    state.boss.cast = { abilityId: 'final-wave', remaining: 5, total: 5, targetIds: state.heroes.map((h) => h.id), healedIds: [], otherIds: [], coveredIds: [] };
    expect(getCoopAiCommands(state, PARTY).filter((c) => teamSupport(state, c))).toEqual([]);
    for (let t = 0; t < 60 && !state.log.abilityUses.some((u) => u.abilityId === 'final-wave'); t += 1) {
      state = step(state, 0.1, getCoopAiCommands(state, PARTY)).state;
    }
    expect(state.log.abilityUses.find((u) => u.abilityId === 'final-wave')).toMatchObject({ outcome: 'mitigated' });
  });
  it.each([['void-mage', 'void-collapse'], ['fallen-angel', 'final-judgment']])('困難的 %s:%s 讀條中,AI 放出全隊防守', (bossId, abilityId) => {
    const hard = resolveBossDef(BOSS_BY_ID[bossId], { difficulty: 'hard', teamLevel: BOSS_BY_ID[bossId].recommendedLevel });
    const state = battle({ heroes: PARTY.map((id) => HERO_BY_ID[id]), boss: hard });
    expect(state.boss.def.difficulty).toBe('hard');
    for (const h of state.heroes) h.cooldowns = [0, 0];
    state.boss.phase = 2;
    state.boss.cast = { abilityId, remaining: 2, total: 3, targetIds: state.heroes.map((h) => h.id), healedIds: [], otherIds: [], coveredIds: [] };
    expect(getCoopAiCommands(state, PARTY).filter((c) => teamSupport(state, c)).length).toBeGreaterThan(0);
  });
  it('第三階段一般巨浪不會再來:凍結的巨浪計時不會讓 AI 一直留著大招', () => {
    const state = leviathanBattle(['holy-bulwark']);
    state.boss.phase = 3;
    state.boss.timers = { ...state.boss.timers, 'tidal-wave': 5 };
    state.heroes.forEach((h) => { h.hp = Math.round(h.maxHp * 0.3); });
    expect(getCoopAiCommands(state, PARTY)).toContainEqual({ type: 'cast', heroId: 'dawn-priest', skillIndex: 1 });
  });
  it('下一波巨浪 8 秒內會來時,守護連攜的 AI 英雄先留著大招', () => {
    const state = leviathanBattle(['holy-bulwark']);
    state.boss.timers = { ...state.boss.timers, 'tidal-wave': 5 };
    state.heroes.forEach((h) => { h.hp = Math.round(h.maxHp * 0.3); });
    const cmds = getCoopAiCommands(state, PARTY);
    expect(cmds).not.toContainEqual({ type: 'cast', heroId: 'shield-knight', skillIndex: 1 });
    expect(cmds).not.toContainEqual({ type: 'cast', heroId: 'dawn-priest', skillIndex: 1 });
    state.boss.timers = { ...state.boss.timers, 'tidal-wave': 20 };
    expect(getCoopAiCommands(state, PARTY)).toContainEqual({ type: 'cast', heroId: 'dawn-priest', skillIndex: 1 });
  });
});

const HAS_CJK = /[\u3400-\u9fff\uff00-\uffef]/;
const PARTY5 = ['guardian', 'cleric', 'ranger', 'mage', 'assassin'];

async function openRoom(MockPeer, guestNames) {
  const host = createCoopSession({ PeerClass: MockPeer });
  host.hostRoom({ name: 'Hosty', bossId: 'stone-golem', partyIds: PARTY5, teamLevel: 1 });
  await flush();
  const guests = [];
  for (const name of guestNames) {
    const g = createCoopSession({ PeerClass: MockPeer });
    g.joinRoom({ code: host.getState().room.code, name });
    await flush();
    guests.push(g);
  }
  return { host, guests };
}

describe('net/coop message keys', () => {
  it('a zh-Hant host emits the join notice as key + params, with no finished text', async () => {
    const MockPeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: MockPeer });
    const events = [];
    host.subscribe((ev) => events.push(ev));
    host.hostRoom({ name: 'Hosty', bossId: 'stone-golem', partyIds: PARTY5, teamLevel: 1 });
    await flush();
    const guest = createCoopSession({ PeerClass: MockPeer });
    guest.joinRoom({ code: host.getState().room.code, name: 'Sam' });
    await flush();
    const notice = events.find((ev) => ev.type === 'notice');
    expect(notice).toMatchObject({ key: 'coop.joined', params: { name: 'Sam' } });
    expect(notice.text).toBeUndefined();
    setLang('en');
    expect(HAS_CJK.test(t(notice.key, notice.params))).toBe(false);
    expect(t(notice.key, notice.params)).toContain('Sam');
  });

  it('a leave notice carries the AI-takeover variant as its own key', async () => {
    const { host, guests } = await openRoom(createMockPeerNetwork(), ['Sam']);
    const events = [];
    host.subscribe((ev) => events.push(ev));
    guests[0].leave();
    await flush();
    expect(events.find((ev) => ev.type === 'notice')).toMatchObject({ key: 'coop.left', params: { name: 'Sam' } });
  });

  it('pings travel as pingId with no label, and render per receiver language', async () => {
    const { host, guests } = await openRoom(createMockPeerNetwork(), ['Sam']);
    const hostPings = [];
    const guestPings = [];
    host.subscribe((ev) => { if (ev.type === 'ping') hostPings.push(ev); });
    guests[0].subscribe((ev) => { if (ev.type === 'ping') guestPings.push(ev); });
    host.sendPing('shield');
    guests[0].sendPing('heal');
    await flush();
    for (const ev of [...hostPings, ...guestPings]) {
      expect(ev.label).toBeUndefined();
      expect(typeof ev.pingId).toBe('string');
    }
    expect(guestPings.map((p) => p.pingId)).toEqual(['shield', 'heal']);
    setLang('en');
    expect(HAS_CJK.test(t(`coop.ping.${guestPings[0].pingId}`))).toBe(false);
    setLang('zh-Hant');
    expect(HAS_CJK.test(t(`coop.ping.${guestPings[0].pingId}`))).toBe(true);
  });

  it('a full room answers with a key, and the guest reads it in its own language', async () => {
    const MockPeer = createMockPeerNetwork();
    const { guests } = await openRoom(MockPeer, ['a', 'b', 'c', 'd']);
    expect(guests).toHaveLength(4);
    const host = createCoopSession({ PeerClass: MockPeer });
    host.hostRoom({ name: 'H2', bossId: 'stone-golem', partyIds: PARTY5, teamLevel: 1 });
    await flush();
    const extra = [];
    for (let i = 0; i < 5; i += 1) {
      const g = createCoopSession({ PeerClass: MockPeer });
      g.subscribe((ev) => { if (ev.type === 'error') extra.push(ev); });
      g.joinRoom({ code: host.getState().room.code, name: `p${i}` });
      await flush();
    }
    const full = extra.find((ev) => ev.key === 'coop.error.roomFull');
    expect(full).toBeDefined();
    expect(full.text).toBeUndefined();
    setLang('en');
    expect(HAS_CJK.test(t(full.key, full.params))).toBe(false);
  });

  it('connection errors are keys, and the state keeps the key for the entry banner', async () => {
    const guest = createCoopSession({ PeerClass: createMockPeerNetwork() });
    const events = [];
    guest.subscribe((ev) => events.push(ev));
    guest.joinRoom({ code: 'ZZZZZ', name: 'Sam' });
    await flush();
    const err = events.find((ev) => ev.type === 'error');
    expect(err.key).toBe('coop.error.noSuchRoom');
    expect(err.text).toBeUndefined();
    expect(guest.getState().error).toMatchObject({ key: 'coop.error.noSuchRoom' });
    guest.joinRoom({ code: 'ab', name: 'Sam' });
    expect(guest.getState().error.key).toBe('coop.error.badCode');
  });

  it('the host fills a neutral numbered name when hello carries none', async () => {
    const MockPeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: MockPeer });
    host.hostRoom({ name: 'Hosty', bossId: 'stone-golem', partyIds: PARTY5, teamLevel: 1 });
    await flush();
    const guest = createCoopSession({ PeerClass: MockPeer });
    guest.joinRoom({ code: host.getState().room.code, name: '   ' });
    await flush();
    expect(host.getState().room.players[1].name).toBe(t('coop.defaultName.guest'));
    setLang('en');
    expect(t('coop.defaultName.numbered', { n: 2 })).toBe('Player 2');
  });

  it('a guest drops pings with an unknown id and shows a generic error for an unknown error key', async () => {
    const BasePeer = createMockPeerNetwork();
    const conns = [];
    class SpyPeer extends BasePeer {
      connect(id) {
        const conn = super.connect(id);
        conns.push(conn);
        return conn;
      }
    }
    const host = createCoopSession({ PeerClass: BasePeer });
    host.hostRoom({ name: 'Hosty', bossId: 'stone-golem', partyIds: PARTY5, teamLevel: 1 });
    await flush();
    const guest = createCoopSession({ PeerClass: SpyPeer });
    const events = [];
    guest.subscribe((ev) => events.push(ev));
    guest.joinRoom({ code: host.getState().room.code, name: 'Sam' });
    await flush();
    conns[0].remote.send({ type: 'ping', from: 'Hosty', color: '#fff', pingId: 'made-up' });
    conns[0].remote.send({ type: 'ping', from: 'Hosty', color: '#fff', pingId: 'nice' });
    expect(events.filter((ev) => ev.type === 'ping').map((ev) => ev.pingId)).toEqual(['nice']);
    conns[0].remote.send({ type: 'error', key: 'coop.error.not-a-real-key' });
    expect(guest.getState().error.key).toBe('coop.error.joinFailed');
  });

  it('battle unit names built under zh-Hant read in English on an en guest', async () => {
    const { host, guests } = await openRoom(createMockPeerNetwork(), ['Sam']);
    const state = makeSampleBattle('goblin-chief');
    state.enemies.push(createMinion(BOSS_BY_ID['goblin-chief'].minions.goblin, 'minion-1', 'goblin'));
    expect(HAS_CJK.test(state.enemies[1].name)).toBe(true);
    let received = null;
    guests[0].subscribe((ev) => { if (ev.type === 'battleTick') received = ev; });
    host.hostSendTick(serializeState(state), []);
    await flush();
    const hydrated = hydrateState(received.snap);
    setLang('en');
    const names = [...hydrated.heroes, ...hydrated.enemies].map((u) => unitName(u));
    expect(names.every((n) => !HAS_CJK.test(n))).toBe(true);
    expect(unitName(hydrated.enemies[1])).toBe(t('enemy.goblin.name'));
    expect(unitName(hydrated.enemies[0])).toBe(t('boss.goblin-chief.name'));
  });
});


describe('net/coop room difficulty', () => {
  const clearedSave = () => {
    const save = createNewSave(0);
    save.bosses['stone-golem'].cleared = true;
    return save;
  };

  // A host room with one raw connection that says hello with the given payload (null = no hello).
  async function openWithRaw(hello, { hostDifficulty = 'normal', hostSave = hostDifficulty === 'hard' ? clearedSave() : undefined } = {}) {
    const BasePeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: BasePeer });
    host.hostRoom({ name: 'Hosty', bossId: 'stone-golem', partyIds: PARTY5, teamLevel: 1, difficulty: hostDifficulty, save: hostSave });
    await flush();
    const raw = new BasePeer();
    const received = [];
    let closed = false;
    const conn = raw.connect(`vpbr-${host.getState().room.code}`);
    conn.on('data', (msg) => received.push(msg));
    conn.on('close', () => { closed = true; });
    conn.on('open', () => { if (hello) conn.send(hello); });
    await flush();
    await new Promise((r) => setTimeout(r, 200));
    return { host, received, isClosed: () => closed };
  }

  it('hostRoom runs the same Hard check: no clear, no save or a garbled value gives a normal room', async () => {
    for (const [difficulty, save] of [['hard', createNewSave(0)], ['hard', undefined], ['nightmare', clearedSave()]]) {
      const BasePeer = createMockPeerNetwork();
      const host = createCoopSession({ PeerClass: BasePeer });
      host.hostRoom({ name: 'Hosty', bossId: 'stone-golem', partyIds: PARTY5, teamLevel: 1, difficulty, save });
      await flush();
      expect(host.getState().room.difficulty).toBe('normal');
    }
    const BasePeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: BasePeer });
    host.hostRoom({ name: 'Hosty', bossId: 'stone-golem', partyIds: PARTY5, teamLevel: 1, difficulty: 'hard', save: clearedSave() });
    await flush();
    expect(host.getState().room.difficulty).toBe('hard');
  });

  it('the host can pick hard only for a boss cleared on normal', async () => {
    const { host, guests: [guest] } = await openRoom(createMockPeerNetwork(), ['Sam']);
    expect(host.hostSetDifficulty('hard', createNewSave(0))).toEqual({ ok: false, reason: 'locked' });
    expect(host.hostSetDifficulty('hard', clearedSave())).toEqual({ ok: true });
    await flush();
    expect(guest.getState().room.difficulty).toBe('hard');
    expect(host.hostSetDifficulty('normal', createNewSave(0))).toEqual({ ok: true });
    expect(host.getState().room.difficulty).toBe('normal');
  });

  it('a garbled difficulty asked for by the host is treated as normal', async () => {
    const { host } = await openRoom(createMockPeerNetwork(), []);
    expect(host.hostSetDifficulty('nightmare', clearedSave())).toEqual({ ok: true });
    expect(host.getState().room.difficulty).toBe('normal');
  });

  it('changing the boss puts the room back on normal, and guests see it', async () => {
    const { host, guests: [guest] } = await openRoom(createMockPeerNetwork(), ['Sam']);
    expect(host.hostSetDifficulty('hard', clearedSave())).toEqual({ ok: true });
    await flush();
    expect(guest.getState().room.difficulty).toBe('hard');
    host.hostSetBoss('spore-king');
    await flush();
    expect(host.getState().room.difficulty).toBe('normal');
    expect(guest.getState().room.difficulty).toBe('normal');
  });

  it('picking the boss that is already selected keeps hard', async () => {
    const { host } = await openRoom(createMockPeerNetwork(), []);
    expect(host.hostSetDifficulty('hard', clearedSave())).toEqual({ ok: true });
    host.hostSetBoss(host.getState().room.bossId);
    expect(host.getState().room.difficulty).toBe('hard');
  });

  it('switching to hard without a save is refused, not a crash', async () => {
    const { host } = await openRoom(createMockPeerNetwork(), []);
    expect(host.hostSetDifficulty('hard', null)).toEqual({ ok: false, reason: 'locked' });
  });

  it('a guest on the old protocol cannot join a hard room', async () => {
    const { host, received, isClosed } = await openWithRaw({ type: 'hello', name: 'Old' }, { hostDifficulty: 'hard' });
    expect(received).toContainEqual({ type: 'error', key: 'coop.error.outdated' });
    expect(isClosed()).toBe(true);
    expect(host.getState().room.players.map((p) => p.name)).toEqual(['Hosty']);
  });

  it('a non-integer protocol version counts as the old protocol', async () => {
    const { host, received } = await openWithRaw({ type: 'hello', name: 'Odd', v: '2' }, { hostDifficulty: 'hard' });
    expect(received).toContainEqual({ type: 'error', key: 'coop.error.outdated' });
    expect(host.getState().room.players).toHaveLength(1);
  });

  it('a guest on the old protocol can still join a normal room', async () => {
    const { host, received } = await openWithRaw({ type: 'hello', name: 'Old' });
    expect(received.some((m) => m.type === 'error')).toBe(false);
    expect(host.getState().room.players.map((p) => p.name)).toEqual(['Hosty', 'Old']);
    expect(host.getState().room.players[1].v).toBe(1);
  });

  it('the host cannot switch to hard while an old-protocol guest is in the room', async () => {
    const { host } = await openWithRaw({ type: 'hello', name: 'Old' });
    expect(host.hostSetDifficulty('hard', clearedSave())).toEqual({ ok: false, reason: 'outdatedGuest' });
    expect(host.getState().room.difficulty).toBe('normal');
  });

  it('a current guest sends its protocol version in hello and the host records it', async () => {
    const { host } = await openRoom(createMockPeerNetwork(), ['Sam']);
    const [me, guest] = host.getState().room.players;
    expect(me.v).toBe(PROTOCOL_VERSION);
    expect(guest.v).toBe(PROTOCOL_VERSION);
  });

  it('battle end tells guests the difficulty; a garbled value becomes normal', async () => {
    const BasePeer = createMockPeerNetwork();
    const conns = [];
    class SpyPeer extends BasePeer {
      connect(id) {
        const conn = super.connect(id);
        conns.push(conn);
        return conn;
      }
    }
    const host = createCoopSession({ PeerClass: BasePeer });
    host.hostRoom({ name: 'Hosty', bossId: 'stone-golem', partyIds: PARTY5, teamLevel: 1 });
    await flush();
    const guest = createCoopSession({ PeerClass: SpyPeer });
    const ends = [];
    guest.subscribe((ev) => { if (ev.type === 'battleEnd') ends.push(ev); });
    guest.joinRoom({ code: host.getState().room.code, name: 'Sam' });
    await flush();
    host.hostSendBattleEnd({ snap: {}, result: {}, stars: [], bossId: 'stone-golem', difficulty: 'hard' });
    host.hostSendBattleEnd({ snap: {}, result: {}, stars: [], bossId: 'stone-golem', difficulty: 'nightmare' });
    conns[0].remote.send({ type: 'battleEnd', snap: {}, result: {}, stars: [], bossId: 'stone-golem', difficulty: { x: 1 } });
    conns[0].remote.send({ type: 'battleEnd', snap: {}, result: {}, stars: [], bossId: 'stone-golem' });
    expect(ends.map((e) => e.difficulty)).toEqual(['hard', 'normal', 'normal', 'normal']);
  });
});

describe('net/coop valor commands', () => {
  async function pair() {
    const MockPeer = createMockPeerNetwork();
    const host = createCoopSession({ PeerClass: MockPeer });
    const guest = createCoopSession({ PeerClass: MockPeer });
    host.hostRoom({ name: 'Hosty', bossId: 'stone-golem', partyIds: ['guardian', 'cleric', 'ranger', 'mage', 'assassin'], teamLevel: 3 });
    await flush();
    guest.joinRoom({ code: host.getState().room.code, name: 'Guesty' });
    await flush();
    const received = [];
    host.subscribe((ev) => { if (ev.type === 'remoteCmd') received.push(ev.cmd); });
    host.hostStartBattle({}, 1);
    return { host, guest, received };
  }
  const readyBattle = (prep) => {
    const save = createNewSave(1000);
    const partyIds = Object.keys(save.heroes).filter((id) => save.heroes[id].unlocked).slice(0, 5);
    const state = createBattle({
      ...buildBattleConfig({ save, bossId: 'stone-golem', partyIds, seed: 3 }),
      valor: { enabled: true, needsConfirm: true },
    });
    state.valor = { ...state.valor, gauge: state.valor.max, prep };
    return state;
  };
  const bossHp = (state) => state.enemies[0].hp;

  it('the host stamps the guest id on every valor command, overwriting a forged one', async () => {
    const { host, guest, received } = await pair();
    const hostId = host.getState().myId;
    for (const type of ['valorPrep', 'valorStrike', 'valorCancel']) guest.sendBattleCmd({ type, playerId: hostId });
    await flush();
    expect(received.map((c) => c.type)).toEqual(['valorPrep', 'valorStrike', 'valorCancel']);
    expect(received.every((c) => c.playerId === guest.getState().myId)).toBe(true);
    expect(received.some((c) => c.playerId === hostId)).toBe(false);
  });

  it('a forged confirm that claims the host id still reaches the engine as the guest, so it confirms a host prep', async () => {
    const { host, guest, received } = await pair();
    const hostId = host.getState().myId;
    guest.sendBattleCmd({ type: 'valorStrike', playerId: hostId });
    await flush();
    const before = readyBattle({ playerId: hostId, remaining: 4 });
    const after = step(before, 0.1, received).state;
    expect(after.valor.used).toBe(true);
    expect(bossHp(after)).toBeLessThan(bossHp(before));
  });

  it('a guest cannot confirm its own prep even when it claims the host id', async () => {
    const { host, guest, received } = await pair();
    guest.sendBattleCmd({ type: 'valorStrike', playerId: host.getState().myId });
    await flush();
    const before = readyBattle({ playerId: guest.getState().myId, remaining: 4 });
    const after = step(before, 0.1, received).state;
    expect(after.valor.used).toBe(false);
    expect(bossHp(after)).toBe(bossHp(before));
  });
});

describe('net/coop valor protocol gate', () => {
  it('a protocol 2 guest is refused in a hard room, protocol 3 is let in', () => {
    const hardRoom = { difficulty: 'hard', players: [{ id: 'h', v: PROTOCOL_VERSION }] };
    expect(PROTOCOL_VERSION).toBe(5);
    expect(joinRefusal(hardRoom, 2)).toBe('coop.error.outdated');
    expect(joinRefusal(hardRoom, 3)).toBeNull();
  });
});
