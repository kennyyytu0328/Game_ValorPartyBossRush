import { describe, expect, it } from 'vitest';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HEROES, HERO_BY_ID } from '../../src/data/heroes.js';
import { createBattle, createMinion } from '../../src/engine/state.js';
import { PARTY_SIZE, buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import {
  canPlayerControlHero,
  generateRoomCode,
  hydrateState,
  normalizeRoomCode,
  roomPeerId,
  sanitizeAssignments,
  serializeState,
} from '../../src/net/protocol.js';
import { getCoopAiCommands } from '../../src/net/coop-ai.js';
import { evaluateStars } from '../../src/game/stars.js';
import { createCoopSession } from '../../src/net/coop.js';
import { setLang, t } from '../../src/i18n/index.js';
import { unitName } from '../../src/ui/battle/render.js';

function makeSampleBattle(bossId = 'goblin-chief') {
  const save = createNewSave(1000);
  const partyIds = HEROES.filter((h) => save.heroes[h.id]?.unlocked).slice(0, PARTY_SIZE).map((h) => h.id);
  return createBattle(buildBattleConfig({ save, bossId, partyIds, seed: 42 }));
}

describe('net/protocol', () => {
  it('generates and normalizes 5-character room codes', () => {
    const code = generateRoomCode();
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    expect(normalizeRoomCode('  ab-12! ')).toBe('AB12');
    expect(roomPeerId('ab12')).toBe('vpbr-AB12');
  });

  it('round-trips battle state including summoned minions through JSON', () => {
    const state = makeSampleBattle('goblin-chief');
    const minionDef = BOSS_BY_ID['goblin-chief'].minions.goblin;
    state.enemies.push(createMinion(minionDef, 'minion-1'));

    const wire = JSON.parse(JSON.stringify(serializeState(state)));
    expect(wire.heroes[0].def).toBeUndefined();
    expect(wire.enemies[0].def).toBeUndefined();
    expect(wire.enemies[1].minionKey).toBe('goblin');

    const hydrated = hydrateState(wire);
    expect(hydrated.boss.def).toBe(BOSS_BY_ID['goblin-chief']);
    expect(hydrated.enemies[0].def).toBe(BOSS_BY_ID['goblin-chief']);
    expect(hydrated.enemies[1].def).toBe(minionDef);
    expect(hydrated.heroes[0].def).toBe(HERO_BY_ID[state.heroes[0].id]);
    expect(hydrated.heroes.length).toBe(5);
  });

  it('does not carry host-language unit names on the wire', () => {
    const state = makeSampleBattle('goblin-chief');
    state.enemies.push(createMinion(BOSS_BY_ID['goblin-chief'].minions.goblin, 'minion-1'));
    const wire = JSON.parse(JSON.stringify(serializeState(state)));
    for (const unit of [...wire.heroes, ...wire.enemies, wire.boss]) expect(unit.name, unit.id).toBeUndefined();
    const hydrated = hydrateState(wire);
    expect(hydrated.heroes[0].def.id).toBe(state.heroes[0].def.id);
  });

  it('round-trips formationId, formationSwitched and the formation ledger', () => {
    const state = makeSampleBattle('goblin-chief');
    state.formationId = 'assault';
    state.formationSwitched = true;
    state.log.formation = [
      { formationId: 'assault', from: 0, to: 30, damageBonus: 5 },
      { formationId: 'renewal', from: 30, to: 60, healingBonus: 9 },
    ];
    state.log.phaseTimes = { 2: 30 };
    const hydrated = hydrateState(JSON.parse(JSON.stringify(serializeState(state))));
    expect(hydrated.formationId).toBe('assault');
    expect(hydrated.formationSwitched).toBe(true);
    expect(hydrated.log.formation).toEqual(state.log.formation);
    expect(hydrated.log.phaseTimes).toEqual({ 2: 30 });
  });

  it('keeps the seal status and statusExpiries through a JSON round trip', () => {
    const state = makeSampleBattle('void-mage');
    state.heroes[0].statuses.push({ kind: 'seal', value: 0, remaining: 5, cleansable: true });
    state.log.statusExpiries = { seal: 2 };
    const hydrated = hydrateState(JSON.parse(JSON.stringify(serializeState(state))));
    expect(hydrated.heroes[0].statuses).toContainEqual({ kind: 'seal', value: 0, remaining: 5, cleansable: true });
    expect(hydrated.log.statusExpiries).toEqual({ seal: 2 });
    const win = (log) => ({ outcome: 'win', heroesDowned: 0, log });
    expect(evaluateStars(win(hydrated.log), BOSS_BY_ID['void-mage'])[2]).toBe(false);
    expect(evaluateStars(win({ ...hydrated.log, statusExpiries: {} }), BOSS_BY_ID['void-mage'])[2]).toBe(true);
  });

  it('enforces hero ownership and Host AI intervention rules', () => {
    const assignments = { guardian: 'host', cleric: 'guest1', ranger: null };
    expect(canPlayerControlHero(assignments, 'host', 'guardian', true)).toBe(true);
    expect(canPlayerControlHero(assignments, 'host', 'ranger', true)).toBe(true);
    expect(canPlayerControlHero(assignments, 'host', 'cleric', true)).toBe(false);
    expect(canPlayerControlHero(assignments, 'guest1', 'cleric', false)).toBe(true);
    expect(canPlayerControlHero(assignments, 'guest1', 'ranger', false)).toBe(false);
    expect(canPlayerControlHero(assignments, 'guest1', 'guardian', false)).toBe(false);
  });

  it('sanitizes assignments when players leave or party changes', () => {
    const next = sanitizeAssignments(['guardian', 'cleric', 'ranger'], {
      guardian: 'host',
      cleric: 'gone',
      mage: 'host',
    }, ['host']);
    expect(next).toEqual({ guardian: 'host', cleric: null, ranger: null });
  });
});

describe('net/coop-ai', () => {
  const FULL_PARTY = ['shield-knight', 'shadow-blade', 'dawn-priest', 'aurora-oracle', 'star-mage'];

  function makeAiBattle(bossId, partyIds = FULL_PARTY) {
    const save = createNewSave(1000);
    const config = buildBattleConfig({ save, bossId, partyIds, inspireStacks: 0, seed: 42 });
    const state = createBattle(config);
    for (const h of state.heroes) h.cooldowns = [0, 0];
    return state;
  }

  const cast = (heroId, skillIndex) => ({ type: 'cast', heroId, skillIndex });
  const withCast = (state, abilityId, remaining = 2) => {
    state.boss.cast = { abilityId, remaining, total: 3, targetIds: [] };
  };
  const heroOf = (state, id) => state.heroes.find((h) => h.id === id);
  // The AI casts at most one skill per hero per tick (ultimate first), so a test of one
  // skill puts the other on cooldown to keep it from shadowing the one under test.
  const isolateSkill = (state, heroId, skillIndex) => {
    heroOf(state, heroId).cooldowns[1 - skillIndex] = 99;
  };

  it('only commands the heroes it is given', () => {
    const state = makeAiBattle('goblin-chief');
    withCast(state, 'war-cry');
    const cmds = getCoopAiCommands(state, ['shadow-blade']);
    expect(cmds.length).toBeGreaterThan(0);
    expect(cmds.every((c) => c.heroId === 'shadow-blade')).toBe(true);
  });

  it('saves an interrupt skill for an interruptible boss cast', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'shadow-blade', 0);
    expect(getCoopAiCommands(state, ['shadow-blade'])).not.toContainEqual(cast('shadow-blade', 0));
    withCast(state, 'war-cry');
    expect(getCoopAiCommands(state, ['shadow-blade'])).toContainEqual(cast('shadow-blade', 0));
  });

  it('casts a cleanse skill only when a hero has a cleansable status', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'aurora-oracle', 0);
    expect(getCoopAiCommands(state, ['aurora-oracle'])).not.toContainEqual(cast('aurora-oracle', 0));
    heroOf(state, 'shield-knight').statuses.push({ kind: 'dot', value: 0.2, remaining: 5, cleansable: true });
    expect(getCoopAiCommands(state, ['aurora-oracle'])).toContainEqual(cast('aurora-oracle', 0));
  });

  it('ignores a status that is not cleansable when deciding to cleanse', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'aurora-oracle', 0);
    heroOf(state, 'shield-knight').statuses.push({ kind: 'dot', value: 0.2, remaining: 5 });
    expect(getCoopAiCommands(state, ['aurora-oracle'])).not.toContainEqual(cast('aurora-oracle', 0));
  });

  it('casts a cleanse-and-heal skill when a hero is hurt even without a debuff', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'aurora-oracle', 0);
    const knight = heroOf(state, 'shield-knight');
    knight.hp = knight.maxHp * 0.5;
    expect(getCoopAiCommands(state, ['aurora-oracle'])).toContainEqual(cast('aurora-oracle', 0));
  });

  it('casts a heal skill only when a hero is hurt', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'dawn-priest', 0);
    expect(getCoopAiCommands(state, ['dawn-priest'])).not.toContainEqual(cast('dawn-priest', 0));
    const knight = heroOf(state, 'shield-knight');
    knight.hp = knight.maxHp * 0.5;
    expect(getCoopAiCommands(state, ['dawn-priest'])).toContainEqual(cast('dawn-priest', 0));
  });

  it('casts a mitigate skill only while the boss casts an ability that can be mitigated', () => {
    const state = makeAiBattle('stone-golem');
    isolateSkill(state, 'shield-knight', 0);
    expect(getCoopAiCommands(state, ['shield-knight'])).not.toContainEqual(cast('shield-knight', 0));
    withCast(state, 'earth-smash');
    expect(getCoopAiCommands(state, ['shield-knight'])).toContainEqual(cast('shield-knight', 0));
  });

  it('holds a mitigate skill while the boss casts an ability that is not a mitigate answer', () => {
    const state = makeAiBattle('temple-warden');
    isolateSkill(state, 'shield-knight', 0);
    withCast(state, 'temple-hymn');
    expect(getCoopAiCommands(state, ['shield-knight'])).not.toContainEqual(cast('shield-knight', 0));
    withCast(state, 'warden-slash');
    expect(getCoopAiCommands(state, ['shield-knight'])).toContainEqual(cast('shield-knight', 0));
  });

  it('holds a team-shield ultimate until a hero is low or the boss casts something dangerous', () => {
    const state = makeAiBattle('stone-golem');
    isolateSkill(state, 'shield-knight', 1);
    expect(getCoopAiCommands(state, ['shield-knight'])).not.toContainEqual(cast('shield-knight', 1));
    withCast(state, 'earth-smash');
    expect(getCoopAiCommands(state, ['shield-knight'])).toContainEqual(cast('shield-knight', 1));
  });

  it('casts an interrupt skill when ready against a boss with nothing to interrupt', () => {
    const state = makeAiBattle('stone-golem');
    isolateSkill(state, 'shadow-blade', 0);
    expect(getCoopAiCommands(state, ['shadow-blade'])).toContainEqual(cast('shadow-blade', 0));
  });

  it('casts a mitigate skill when ready against a boss with nothing to mitigate', () => {
    const state = makeAiBattle('spore-king');
    isolateSkill(state, 'shield-knight', 0);
    expect(getCoopAiCommands(state, ['shield-knight'])).toContainEqual(cast('shield-knight', 0));
  });

  describe('moon-mystic barrier', () => {
    const PARTY = ['shield-knight', 'shadow-blade', 'dawn-priest', 'moon-mystic', 'star-mage'];
    const hurt = (state) => { heroOf(state, 'shield-knight').hp = heroOf(state, 'shield-knight').maxHp * 0.5; };

    it('holds the barrier on 4-2 until a shadow-ambush cast, even when someone is hurt', () => {
      const state = makeAiBattle('abyss-assassin', PARTY);
      isolateSkill(state, 'moon-mystic', 0);
      hurt(state);
      expect(getCoopAiCommands(state, ['moon-mystic'])).not.toContainEqual(cast('moon-mystic', 0));
      withCast(state, 'shadow-ambush');
      expect(getCoopAiCommands(state, ['moon-mystic'])).toContainEqual(cast('moon-mystic', 0));
    });
    it('still follows the heal rule on a boss that never casts anything mitigable', () => {
      const state = makeAiBattle('spore-king', PARTY);
      isolateSkill(state, 'moon-mystic', 0);
      expect(getCoopAiCommands(state, ['moon-mystic'])).not.toContainEqual(cast('moon-mystic', 0));
      hurt(state);
      expect(getCoopAiCommands(state, ['moon-mystic'])).toContainEqual(cast('moon-mystic', 0));
    });
  });

  it('holds a shield-and-cleanse ultimate until a dangerous cast, a low hero or a cleansable status', () => {
    const state = makeAiBattle('stone-golem', ['glacier-paladin', 'shield-knight', 'dawn-priest', 'star-mage', 'shadow-blade']);
    isolateSkill(state, 'glacier-paladin', 1);
    expect(getCoopAiCommands(state, ['glacier-paladin'])).not.toContainEqual(cast('glacier-paladin', 1));
    withCast(state, 'earth-smash');
    expect(getCoopAiCommands(state, ['glacier-paladin'])).toContainEqual(cast('glacier-paladin', 1));
    state.boss.cast = null;
    heroOf(state, 'star-mage').statuses.push({ kind: 'slow', value: 0.2, remaining: 5, cleansable: true });
    expect(getCoopAiCommands(state, ['glacier-paladin'])).toContainEqual(cast('glacier-paladin', 1));
  });

  it('holds a cast-bonus ultimate until the boss is casting or nearly dead', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'shadow-blade', 1);
    expect(getCoopAiCommands(state, ['shadow-blade'])).not.toContainEqual(cast('shadow-blade', 1));
    withCast(state, 'war-cry');
    expect(getCoopAiCommands(state, ['shadow-blade'])).toContainEqual(cast('shadow-blade', 1));
  });

  it('still casts an ordinary damage skill whenever it is ready', () => {
    const state = makeAiBattle('goblin-chief');
    isolateSkill(state, 'star-mage', 0);
    expect(getCoopAiCommands(state, ['star-mage'])).toContainEqual(cast('star-mage', 0));
  });

  describe('seraph-healer immunity', () => {
    const PARTY = ['shield-knight', 'shadow-blade', 'dawn-priest', 'seraph-healer', 'star-mage'];
    it('the ultimate is an immune status, which the AI reads as mitigation', () => {
      expect(HERO_BY_ID['seraph-healer'].skills[1].effects.map((e) => e.kind)).toEqual(['immune']);
    });
    it('holds the immunity ultimate until a mitigable boss cast is running', () => {
      const state = makeAiBattle('abyss-assassin', PARTY);
      isolateSkill(state, 'seraph-healer', 1);
      expect(getCoopAiCommands(state, ['seraph-healer'])).not.toContainEqual(cast('seraph-healer', 1));
      withCast(state, 'shadow-ambush');
      expect(getCoopAiCommands(state, ['seraph-healer'])).toContainEqual(cast('seraph-healer', 1));
    });
  });

  describe('seal', () => {
    const SEALED = { kind: 'seal', value: 0, remaining: 8, cleansable: true };
    const sealed = (state, heroId) => heroOf(state, heroId).statuses.push({ ...SEALED });

    it('casts a cleanse skill when an ally is sealed', () => {
      const state = makeAiBattle('void-mage', ['shield-knight', 'shadow-blade', 'dawn-priest', 'curse-breaker', 'star-mage']);
      isolateSkill(state, 'curse-breaker', 0);
      sealed(state, 'shield-knight');
      expect(getCoopAiCommands(state, ['curse-breaker'])).toContainEqual(cast('curse-breaker', 0));
    });
    it('casts aurora-oracle cleanse when an ally is sealed', () => {
      const state = makeAiBattle('void-mage');
      isolateSkill(state, 'aurora-oracle', 0);
      sealed(state, 'shield-knight');
      expect(getCoopAiCommands(state, ['aurora-oracle'])).toContainEqual(cast('aurora-oracle', 0));
    });
    it('issues no command for an AI hero that is itself sealed', () => {
      const state = makeAiBattle('void-mage');
      sealed(state, 'star-mage');
      expect(getCoopAiCommands(state, ['star-mage'])).toEqual([]);
    });
  });
});

// Minimal in-memory PeerJS mock for testing full Host <-> Guest room lifecycle
function createMockPeerNetwork() {
  const peers = new Map();
  let seq = 1;

  class MockConn {
    constructor(peerId) {
      this.peer = peerId;
      this.open = false;
      this.handlers = new Map();
      this.remote = null;
    }
    on(ev, fn) {
      if (!this.handlers.has(ev)) this.handlers.set(ev, []);
      this.handlers.get(ev).push(fn);
    }
    emit(ev, ...args) {
      for (const fn of this.handlers.get(ev) ?? []) fn(...args);
    }
    send(msg) {
      if (!this.open || !this.remote?.open) return;
      this.remote.emit('data', JSON.parse(JSON.stringify(msg)));
    }
    close() {
      if (!this.open) return;
      this.open = false;
      this.emit('close');
      if (this.remote?.open) {
        this.remote.open = false;
        this.remote.emit('close');
      }
    }
  }

  class MockPeer {
    constructor(id) {
      this.id = id || `guest-${seq++}`;
      this.handlers = new Map();
      peers.set(this.id, this);
      queueMicrotask(() => this.emit('open', this.id));
    }
    on(ev, fn) {
      if (!this.handlers.has(ev)) this.handlers.set(ev, []);
      this.handlers.get(ev).push(fn);
    }
    emit(ev, ...args) {
      for (const fn of this.handlers.get(ev) ?? []) fn(...args);
    }
    connect(targetId) {
      const target = peers.get(targetId);
      const clientConn = new MockConn(targetId);
      if (!target) {
        queueMicrotask(() => this.emit('error', { type: 'peer-unavailable' }));
        return clientConn;
      }
      const hostConn = new MockConn(this.id);
      clientConn.remote = hostConn;
      hostConn.remote = clientConn;
      queueMicrotask(() => {
        clientConn.open = true;
        hostConn.open = true;
        target.emit('connection', hostConn);
        clientConn.emit('open');
      });
      return clientConn;
    }
    destroy() {
      peers.delete(this.id);
    }
  }

  return MockPeer;
}

const flush = () => new Promise((r) => setTimeout(r, 15));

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
