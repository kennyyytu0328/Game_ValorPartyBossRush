import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { getFocus, resolveAbilityTargets } from '../../src/engine/targeting.js';
import { createMinion, createBattle } from '../../src/engine/state.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { resolveBossDef } from '../../src/game/difficulty.js';
import { isActive } from '../../src/engine/boss.js';
import { TICK } from '../../src/engine/constants.js';

const cast = (heroId, skillIndex = 0) => ({ type: 'cast', heroId, skillIndex });
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, s, over = {}) => heroDef({ id, skills: [skill(s), skill({ cooldown: 20 })], ...over });
const ability = (over) => ({ id: 'smash', name: '重擊', hint: '開護盾', trigger: { type: 'interval', every: 15, first: 5 },
  castTime: 3, interruptible: false, target: 'currentTarget', responds: ['mitigate'], effects: [{ type: 'damage', power: 3 }], ...over });
const boss = (abilities, over = {}) => bossDef({ abilities, base: { attackInterval: 999 }, ...over });
const tank = (over = {}) => heroDef({ id: 't', role: 'tank', base: { attackInterval: 999 }, ...over });

describe('讀條招式', () => {
  it('first 秒開始讀條,castTime 後結算', () => {
    const r1 = run(battle({ heroes: [tank()], boss: boss([ability()]) }), 5.1);
    expect(r1.state.boss.cast).toMatchObject({ abilityId: 'smash', total: 3 });
    const start = r1.events.find((e) => e.type === 'castStart');
    expect(start).toMatchObject({ abilityId: 'smash', interruptible: false, responds: ['mitigate'] });
    expect(start).not.toHaveProperty('name'); // 事件只帶 key,文字由各端本機語言解出(co-op 線上不帶房主語言)
    expect(start).not.toHaveProperty('hint');
    const r2 = run(r1.state, 3.0);
    expect(r2.state.boss.cast).toBeNull();
    expect(r2.state.heroes[0].hp).toBe(1000 - 300);
    expect(r2.state.log.abilityUses).toEqual([expect.objectContaining({ abilityId: 'smash', outcome: 'hit' })]);
  });
  it('結算後每 every 秒再來一次', () => {
    const { state } = run(battle({ heroes: [tank({ base: { hp: 99999, attackInterval: 999 } })], boss: boss([ability()]) }), 40);
    expect(state.log.abilityUses).toHaveLength(2);
  });
  it('目標有護盾或減傷時記為 mitigated', () => {
    const t = hero('t', { target: 'self', effects: [{ type: 'status', kind: 'mitigate', value: 0.5, duration: 4 }] }, { role: 'tank', base: { attackInterval: 999 } });
    const { state } = run(battle({ heroes: [t], boss: boss([ability()]) }), 8.5, { 6: [cast('t')] });
    expect(state.log.abilityUses[0].outcome).toBe('mitigated');
    expect(state.heroes[0].hp).toBe(1000 - 150);
  });
  describe('讀條期間補血', () => {
    const healer = (target = 'allAllies') => hero('p', { target, effects: [{ type: 'heal', percentMaxHp: 0.2 }] }, { role: 'support', base: { attackInterval: 999 } });
    const healable = ability({ responds: ['mitigate', 'heal'] });
    const outcomeOf = (b, h, at) => run(battle({ heroes: [tank(), h], boss: boss([b]) }), 8.5, { [at]: [cast('p')] }).state.log.abilityUses[0].outcome;
    it('招式可用補血應對時,讀條中補到被點名的英雄記為 healed(滿血也算)', () => {
      expect(outcomeOf(healable, healer(), 6)).toBe('healed');
    });
    it('讀條開始前的補血不算', () => {
      expect(outcomeOf(healable, healer(), 4)).toBe('hit');
    });
    it('只補到別人不算', () => {
      expect(outcomeOf(healable, healer('self'), 6)).toBe('hit');
    });
    it('招式不接受補血時仍記為 hit', () => {
      expect(outcomeOf(ability(), healer(), 6)).toBe('hit');
    });
    it('同時有護盾時記為 mitigated', () => {
      const both = hero('p', { target: 'allAllies', effects: [{ type: 'shield', percentMaxHp: 0.2, duration: 5 }, { type: 'heal', percentMaxHp: 0.2 }] }, { role: 'support', base: { attackInterval: 999 } });
      expect(outcomeOf(healable, both, 6)).toBe('mitigated');
    });
  });
  describe('結算紀錄說明怎麼接住或為什麼沒接住', () => {
    const support = (effects, target = 'allAllies') => hero('p', { target, effects }, { role: 'support', base: { attackInterval: 999 } });
    const healable = ability({ responds: ['mitigate', 'heal'] });
    const useOf = (b, h, at) => run(battle({ heroes: [tank(), h], boss: boss([b]) }), 8.5, { [at]: [cast('p')] }).state.log.abilityUses[0];
    it('記下被點名的英雄', () => {
      expect(useOf(ability(), support([]), 6).targetIds).toEqual(['t']);
    });
    it('via 標出是護盾、減傷還是補血接住', () => {
      expect(useOf(ability(), support([{ type: 'shield', percentMaxHp: 0.2, duration: 5 }]), 6).via).toBe('shield');
      expect(useOf(ability(), support([{ type: 'status', kind: 'mitigate', value: 0.3, duration: 5 }]), 6).via).toBe('mitigate');
      expect(useOf(healable, support([{ type: 'heal', percentMaxHp: 0.2 }]), 6).via).toBe('heal');
    });
    it('目標有無敵(immune)時記為 mitigated,via 為 immune', () => {
      const use = useOf(ability(), support([{ type: 'status', kind: 'immune', duration: 5 }]), 6);
      expect(use).toMatchObject({ outcome: 'mitigated', via: 'immune' });
    });
    it('無敵在打到前消失:miss 記為 expired', () => {
      const use = useOf(ability(), support([{ type: 'status', kind: 'immune', duration: 1 }]), 6);
      expect(use).toMatchObject({ outcome: 'hit', miss: 'expired' });
    });
    it('讀條中有護盾、打到前就消失:miss 記為 expired', () => {
      const use = useOf(ability(), support([{ type: 'shield', percentMaxHp: 0.2, duration: 1 }]), 6);
      expect(use).toMatchObject({ outcome: 'hit', miss: 'expired' });
    });
    it('讀條中護盾或補血只給到別人:miss 記為 otherTarget 並記下給了誰', () => {
      const use = useOf(healable, support([{ type: 'shield', percentMaxHp: 0.2, duration: 5 }, { type: 'heal', percentMaxHp: 0.2 }], 'self'), 6);
      expect(use).toMatchObject({ outcome: 'hit', miss: 'otherTarget', otherIds: ['p'] });
    });
    it('招式不接受補血時,讀條中補到被點名者:miss 記為 healNotCounted', () => {
      expect(useOf(ability(), support([{ type: 'heal', percentMaxHp: 0.2 }]), 6)).toMatchObject({ outcome: 'hit', miss: 'healNotCounted' });
    });
    it('讀條中完全沒應對:沒有 miss', () => {
      const use = useOf(ability(), support([]), 6);
      expect(use.outcome).toBe('hit');
      expect(use.miss).toBeUndefined();
    });
  });
  it('讀條期間魔王不普攻', () => {
    const b = bossDef({ abilities: [ability({ trigger: { type: 'interval', every: 15, first: 1 }, effects: [] })], base: { attackInterval: 2.5 } });
    expect(run(battle({ heroes: [tank()], boss: b }), 3.9).state.heroes[0].hp).toBe(1000);
  });
});

describe('打斷', () => {
  const breaker = hero('k', { effects: [{ type: 'interrupt' }] }, { role: 'assassin', base: { attackInterval: 999 } });
  it('可打斷的讀條被取消,不結算效果,並記為 interrupted', () => {
    const b = boss([ability({ id: 'cry', interruptible: true, target: 'self', effects: [{ type: 'status', kind: 'atkUp', value: 0.4, duration: 10 }] })]);
    const { state, events } = run(battle({ heroes: [breaker], boss: b }), 9, { 6: [cast('k')] });
    expect(state.log.abilityUses[0].outcome).toBe('interrupted');
    expect(state.enemies[0].statuses.some((s) => s.kind === 'atkUp')).toBe(false);
    expect(events.some((e) => e.type === 'castEnd' && e.interrupted)).toBe(true);
  });
  it('被打斷後魔王帶有 stagger', () => {
    const b = boss([ability({ interruptible: true })]);
    const { state } = run(battle({ heroes: [breaker], boss: b }), 6.2, { 6: [cast('k')] });
    expect(state.enemies[0].statuses.some((s) => s.kind === 'stagger')).toBe(true);
  });
  it('不可打斷的讀條不受影響;沒在讀條時打斷沒有作用', () => {
    const { state } = run(battle({ heroes: [breaker, tank()], boss: boss([ability()]) }), 8.5, { 6: [cast('k')] });
    expect(state.log.abilityUses[0].outcome).toBe('hit');
    expect(() => step(battle({ heroes: [breaker] }), 0.1, [cast('k')])).not.toThrow();
  });
  it('bonusIfCasting 在目標讀條時生效', () => {
    const stab = hero('k', { effects: [{ type: 'damage', power: 2, bonusIfCasting: 2 }] }, { base: { atk: 50, attackInterval: 999 } });
    const { state } = run(battle({ heroes: [stab], boss: boss([ability({ effects: [] })]) }), 6.2, { 6: [cast('k')] });
    expect(state.enemies[0].hp).toBe(10000 - 200);
  });
  it('集火目標是小怪時,打斷仍取消魔王讀條,傷害打在小怪身上', () => {
    const striker = hero('k', { effects: [{ type: 'damage', power: 2 }, { type: 'interrupt' }] }, { role: 'assassin', base: { atk: 50, attackInterval: 999 } });
    const b = boss([ability({ interruptible: true })]);
    const start = battle({ heroes: [striker], boss: b });
    const minion = createMinion({ name: '小怪', hp: 1000, atk: 1, attackInterval: 999, damageType: 'physical' }, 'minion-1');
    const withMinion = { ...start, enemies: [...start.enemies, minion], focusId: minion.id };
    const { state } = run(withMinion, 6.2, { 6: [cast('k')] });
    expect(state.log.abilityUses[0].outcome).toBe('interrupted');
    expect(state.enemies[0].statuses.some((s) => s.kind === 'stagger')).toBe(true);
    expect(state.enemies[0].hp).toBe(10000);
    expect(state.enemies[1].hp).toBe(1000 - 100);
  });
});

describe('血量門檻與小怪', () => {
  const summonAbility = ability({ id: 'call', trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] }, castTime: 0, target: 'self',
    responds: ['aoe'], effects: [{ type: 'summon', unitId: 'gob', count: 3 }] });
  const b = boss([summonAbility], { minions: { gob: { name: '小怪', hp: 100, atk: 20, attackInterval: 2, damageType: 'physical' } } });
  const nuker = hero('n', { cooldown: 7, effects: [{ type: 'damage', power: 70 }] }, { base: { atk: 50, attackInterval: 999 } });
  // 一擊把魔王打到 65%,再走 0.2 秒;回傳這段期間的狀態與全部事件
  const opened = (heroes = [nuker], bossDefinition = b) => {
    const first = step(battle({ heroes, boss: bossDefinition }), 0.1, [cast('n')]);
    const rest = run(first.state, 0.2);
    return { state: rest.state, events: [...first.events, ...rest.events] };
  };
  const minions = (state) => state.enemies.filter((e) => e.kind === 'minion');

  it('每個門檻只觸發一次', () => {
    const s1 = opened().state;
    expect(minions(s1)).toHaveLength(3);
    expect(minions(run(s1, 3).state)).toHaveLength(3);
  });
  it('瞬發招式產生 abilityUsed 與 summon 事件', () => {
    const { events } = opened();
    expect(events.find((e) => e.type === 'abilityUsed')).toMatchObject({ abilityId: 'call', responds: ['aoe'] });
    expect(events.find((e) => e.type === 'abilityUsed')).not.toHaveProperty('name');
    expect(events.find((e) => e.type === 'abilityUsed')).not.toHaveProperty('hint');
    expect(events.find((e) => e.type === 'summon').unitIds).toHaveLength(3);
  });
  it('小怪攻擊血量比例最低的英雄,死因記為 minion', () => {
    const weak = heroDef({ id: 'w', role: 'support', base: { attackInterval: 999 } });
    const s = opened([nuker, weak]).state;
    const hurt = { ...s, heroes: s.heroes.map((h) => (h.id === 'w' ? { ...h, hp: 30 } : h)) };
    const { state } = run(hurt, 2.5);
    expect(state.log.deaths[0]).toMatchObject({ heroId: 'w', cause: 'minion' });
  });
  it('可以集火小怪;小怪倒下後回到魔王', () => {
    const s1 = opened().state;
    const minionId = minions(s1)[0].id;
    const s2 = step(s1, 0.1, [{ type: 'focus', enemyId: minionId }]).state;
    expect(getFocus(s2).id).toBe(minionId);
    const killed = { ...s2, enemies: s2.enemies.map((e) => (e.id === minionId ? { ...e, hp: 0, alive: false } : e)) };
    expect(getFocus(killed).id).toBe('boss');
  });
  it('allEnemies 技能同時打到魔王與小怪;bonusVsMinions 只放大對小怪的傷害', () => {
    const aoe = hero('a', { target: 'allEnemies', effects: [{ type: 'damage', power: 1 }] },
      { base: { atk: 50, attackInterval: 999 }, passive: { type: 'bonusVsMinions', mult: 2, name: 'p', desc: '' } });
    const s1 = opened([nuker, aoe]).state;
    const bossHp = s1.enemies[0].hp;
    const s2 = step(s1, 0.1, [cast('a')]).state;
    expect(s2.enemies[0].hp).toBe(bossHp - 50);
    expect(minions(s2).every((e) => !e.alive)).toBe(true);
  });
  it('minionSeconds 累計小怪存活的時間', () => {
    const quiet = boss([summonAbility], { minions: { gob: { name: '小怪', hp: 100, atk: 0, attackInterval: 999, damageType: 'physical' } } });
    expect(run(opened([nuker], quiet).state, 2.0).state.log.minionSeconds).toBeGreaterThan(5);
  });
});

describe('其他', () => {
  it('lowestHpBack 沒有後排時改取活著的英雄中最低者', () => {
    const b = boss([ability({ target: 'lowestHpBack', trigger: { type: 'interval', every: 15, first: 1 }, castTime: 0 })]);
    const { state } = run(battle({ heroes: [tank()], boss: b }), 1.2);
    expect(state.heroes[0].hp).toBe(1000 - 300);
  });
  it('軟狂暴:240 秒後魔王傷害逐步提高', () => {
    const sturdy = tank({ base: { hp: 9999999, attackInterval: 999 } });
    const { state, events } = run(battle({ heroes: [sturdy], boss: bossDef({ base: { hp: 9999999 } }) }), 261);
    expect(state.boss.enrageStacks).toBe(3);
    expect(events.some((e) => e.type === 'enrage')).toBe(true);
  });
  it('minHeroHpRatio 記錄最低的血量比例', () => {
    const { state } = run(battle({ heroes: [tank()] , boss: bossDef() }), 2.5);
    expect(state.log.minHeroHpRatio).toBeCloseTo(0.9, 5);
  });
});

describe('topAtkNonCleanser 目標', () => {
  const cleanse = { type: 'cleanse' };
  const member = (id, atk, canCleanse) => heroDef({
    id, base: { atk, attackInterval: 999 },
    skills: [skill({ effects: canCleanse ? [cleanse] : [] }), skill({ cooldown: 20 })],
  });
  const targetIds = (heroes, mutate = (s) => s) => resolveAbilityTargets(mutate(battle({ heroes })), 'topAtkNonCleanser').map((u) => u.id);
  const kill = (id) => (s) => ({ ...s, heroes: s.heroes.map((h) => (h.id === id ? { ...h, alive: false, hp: 0 } : h)) });
  it('在沒有解除技能的英雄中取攻擊最高者', () => {
    expect(targetIds([member('a', 80, false), member('b', 90, true), member('c', 60, false)])).toEqual(['a']);
  });
  it('全員都能解除時取攻擊最高者', () => {
    expect(targetIds([member('a', 80, true), member('b', 90, true), member('c', 60, true)])).toEqual(['b']);
  });
  it('攻擊相同時取較前面的英雄', () => {
    expect(targetIds([member('a', 80, false), member('b', 80, false)])).toEqual(['a']);
  });
  it('最高者倒下改取次高;只剩一人就是他;全滅回傳空陣列', () => {
    const party = [member('a', 80, false), member('b', 70, false), member('c', 60, true)];
    expect(targetIds(party, kill('a'))).toEqual(['b']);
    expect(targetIds(party, (s) => kill('b')(kill('a')(s)))).toEqual(['c']);
    expect(targetIds(party, (s) => kill('c')(kill('b')(kill('a')(s))))).toEqual([]);
  });
  it('讀條開始時選定的目標在結算前倒下:招式無目標且不丟錯', () => {
    const b = boss([ability({ target: 'topAtkNonCleanser', trigger: { type: 'interval', every: 15, first: 1 }, castTime: 3 })]);
    const started = run(battle({ heroes: [member('a', 80, false), member('b', 70, false)], boss: b }), 1.1).state;
    expect(started.boss.cast.targetIds).toEqual(['a']);
    const dead = { ...started, heroes: started.heroes.map((h) => (h.id === 'a' ? { ...h, alive: false, hp: 0 } : h)) };
    const { state } = run(dead, 3.1);
    expect(state.boss.cast).toBeNull();
    expect(state.heroes.find((h) => h.id === 'b').hp).toBe(1000);
    expect(state.log.abilityUses).toHaveLength(1);
  });
});

describe('封印紀錄(log.statusRecords)', () => {
  const sealCage = ability({ id: 'cage', trigger: { type: 'interval', every: 30, first: 1 }, responds: ['cleanse'],
    effects: [{ type: 'status', kind: 'seal', value: 0, duration: 4, cleansable: true }] });
  const cleanser = hero('c', { target: 'allAllies', effects: [{ type: 'cleanse' }] }, { role: 'marksman', base: { attackInterval: 999 } });
  const recordsOf = (heroes, at = {}) => run(battle({ heroes, boss: boss([sealCage]) }), 10, at).state.log.statusRecords;
  it('封印被解除:記下誰解除的', () => {
    expect(recordsOf([tank(), cleanser], { 5: [cast('c')] })).toEqual([
      expect.objectContaining({ kind: 'seal', heroId: 't', outcome: 'cleansed', cleansedBy: 'c' }),
    ]);
  });
  it('解除技能轉好了卻沒按:封印到期,cleanseReady 為 true', () => {
    expect(recordsOf([tank(), cleanser])).toEqual([expect.objectContaining({ heroId: 't', outcome: 'expired', cleanseReady: true, hadCleanser: true })]);
  });
  it('解除技能太早用掉、整段封印都在冷卻:cleanseReady 為 false', () => {
    expect(recordsOf([tank(), cleanser], { 2: [cast('c')] })).toEqual([expect.objectContaining({ outcome: 'expired', cleanseReady: false, hadCleanser: true })]);
  });
  it('隊伍沒有能解除的英雄:hadCleanser 為 false', () => {
    expect(recordsOf([tank()])).toEqual([expect.objectContaining({ outcome: 'expired', hadCleanser: false })]);
  });
  it('expired 紀錄的筆數與 statusExpiries.seal 一致', () => {
    const { log } = run(battle({ heroes: [tank()], boss: boss([{ ...sealCage, trigger: { type: 'interval', every: 8, first: 1 } }]) }), 30).state;
    expect(log.statusRecords.filter((r) => r.outcome === 'expired').length).toBe(log.statusExpiries.seal);
    expect(log.statusExpiries.seal).toBeGreaterThan(1);
  });
  it('記錄被封印的時間', () => {
    expect(recordsOf([tank()])[0].time).toBeCloseTo(4, 0);
  });
});

describe('階段強化 phaseStats', () => {
  const PHASE_ATK_MULT = 1.2;
  const PHASE_INTERVAL = 1.9;
  const BIG_HIT = 120;
  const ambush = ability({ id: 'ambush', trigger: { type: 'interval', every: 15, first: 5 }, target: 'allHeroes' });
  const rage = ability({ id: 'rage', phase: 2, castTime: 0, trigger: { type: 'interval', every: 15, first: 3 }, effects: [{ type: 'status', kind: 'haste', value: 0.1, duration: 99 }] });
  const phased = () => boss([ambush, rage], {
    phases: [1, 0.5],
    base: { attackInterval: 999, atk: 100 },
    phaseStats: { 2: { atkMult: PHASE_ATK_MULT, attackInterval: PHASE_INTERVAL } },
  });
  const striker = () => hero('n', { effects: [{ type: 'damage', power: BIG_HIT }] }, { base: { attackInterval: 999 } });

  it('跨過 50% 時攻擊力與攻擊間隔更新一次,攻擊計時保留,第一階段計時凍結,第二階段招式觸發', () => {
    const start = battle({ heroes: [tank(), striker()], boss: phased() });
    const mid = run(start, 3.0);
    const frozenTimer = mid.state.boss.timers.ambush;
    const crossed = run(mid.state, 0.2, { 3.1: [cast('n')] });
    const phaseEvents = crossed.events.filter((e) => e.type === 'phase');
    expect(phaseEvents).toHaveLength(1);
    const unit = crossed.state.enemies[0];
    expect(unit.atk).toBe(Math.round(100 * PHASE_ATK_MULT));
    expect(unit.attackInterval).toBe(PHASE_INTERVAL);
    expect(unit.attackTimer).toBeGreaterThan(900);
    const later = run(crossed.state, 4);
    expect(later.state.enemies[0].atk).toBe(Math.round(100 * PHASE_ATK_MULT));
    expect(later.state.boss.timers.ambush).toBe(crossed.state.boss.timers.ambush);
    expect(crossed.state.boss.timers.ambush).toBeLessThan(frozenTimer + 1e-6);
    expect(later.state.log.abilityUses.map((u) => u.abilityId)).toContain('rage');
  });

  it('phaseStats.mitigation 在變身時換掉魔王的減傷,變身前維持原值', () => {
    const tough = boss([ambush, rage], {
      phases: [1, 0.5],
      base: { attackInterval: 999, atk: 100 },
      phaseStats: { 2: { atkMult: 1, attackInterval: 999, mitigation: { physical: 0.4, magic: 0.4 } } },
    });
    const start = battle({ heroes: [tank(), striker()], boss: tough });
    const before = run(start, 3.0).state;
    expect(before.enemies[0].mitigation).toEqual({ physical: 0, magic: 0 });
    const after = run(before, 0.2, { 3.1: [cast('n')] }).state;
    expect(after.boss.phase).toBe(2);
    expect(after.enemies[0].mitigation).toEqual({ physical: 0.4, magic: 0.4 });
  });

  it('phaseStats.thorns:變身後任何一排的英雄打魔王都會被反傷 dealt × thorns,變身前(含觸發變身那一下)不會', () => {
    const spiky = boss([ambush, rage], {
      phases: [1, 0.5],
      base: { attackInterval: 999, atk: 100 },
      phaseStats: { 2: { atkMult: 1, attackInterval: 999, thorns: 0.1 } },
    });
    const back = hero('m', { effects: [{ type: 'damage', power: 2 }] }, { role: 'mage', base: { attackInterval: 999 } });
    const start = battle({ heroes: [tank(), striker(), back], boss: spiky });
    const before = run(start, 3.0).state;
    expect(before.enemies[0].thorns ?? 0).toBe(0);
    const after = run(before, 0.3, { 3.1: [cast('n')] }).state;
    expect(after.boss.phase).toBe(2);
    expect(after.enemies[0].thorns).toBe(0.1);
    expect(after.heroes[1].hp).toBe(after.heroes[1].maxHp);
    const hit = run(after, 0.2, { [after.time + 0.1]: [cast('m')] }).state;
    const dealt = after.enemies[0].hp - hit.enemies[0].hp;
    expect(dealt).toBeGreaterThan(0);
    expect(hit.heroes[2].maxHp - hit.heroes[2].hp).toBe(Math.round(dealt * 0.1));
  });

  describe('跨階段招式與 phaseStats.abilities', () => {
    const wave = ability({
      id: 'wave', phase: [1, 2], castTime: 0, target: 'allHeroes',
      trigger: { type: 'interval', every: 20, first: 1 }, effects: [{ type: 'damage', power: 1 }],
    });
    const raging = (abilities) => boss([wave], {
      phases: [1, 0.5],
      base: { attackInterval: 999, atk: 100 },
      phaseStats: { 2: { atkMult: 1, attackInterval: 999, abilities } },
    });
    const lossOf = (state) => state.heroes[0].maxHp - state.heroes[0].hp;
    const toPhase2 = (def) => {
      const start = battle({ heroes: [tank(), striker()], boss: def });
      return run(start, 1.4, { 1.2: [cast('n')] }).state;
    };

    it('phase 陣列讓招式在列出的每個階段都生效', () => {
      const after = run(toPhase2(raging({})), 20).state;
      expect(after.boss.phase).toBe(2);
      expect(after.log.abilityUses.filter((u) => u.abilityId === 'wave')).toHaveLength(2);
    });
    it('進入新階段時 every 換新,計時縮短到 first(已經更短就不動)', () => {
      const mid = toPhase2(raging({ wave: { every: 8, first: 3 } }));
      expect(mid.boss.timers.wave).toBeLessThanOrEqual(3);
      expect(mid.boss.timers.wave).toBeGreaterThan(2.5);
      const later = run(mid, 3.2).state;
      expect(later.log.abilityUses.filter((u) => u.abilityId === 'wave')).toHaveLength(2);
      expect(later.boss.timers.wave).toBeCloseTo(8 - 0.1, 0);
    });
    it('powerMult 放大新階段招式的傷害', () => {
      const plain = run(toPhase2(raging({})), 20).state;
      const strong = run(toPhase2(raging({ wave: { powerMult: 2 } })), 20).state;
      const firstHit = lossOf(run(battle({ heroes: [tank(), striker()], boss: raging({}) }), 1.1).state);
      expect(lossOf(plain) - firstHit).toBe(firstHit);
      expect(lossOf(strong) - firstHit).toBe(firstHit * 2);
    });
  });

  it('phaseStats 沒寫 mitigation 時維持原本減傷', () => {
    const { state } = run(battle({ heroes: [tank(), striker()], boss: phased() }), 4, { 3.1: [cast('n')] });
    expect(state.boss.phase).toBe(2);
    expect(state.enemies[0].mitigation).toEqual({ physical: 0, magic: 0 });
  });

  it('沒有 phaseStats 的階段不改數值', () => {
    const plain = boss([ambush, rage], { phases: [1, 0.5], base: { attackInterval: 999, atk: 100 } });
    const { state } = run(battle({ heroes: [tank(), striker()], boss: plain }), 4, { 3.1: [cast('n')] });
    expect(state.boss.phase).toBe(2);
    expect(state.enemies[0].atk).toBe(100);
    expect(state.enemies[0].attackInterval).toBe(999);
  });

  it('第一階段讀條中轉階段、被點名的英雄在讀條中倒下:讀條照常結算,結果只看活著的目標(全有無敵,記為 mitigated)', () => {
    const doomed = hero('d', {}, { role: 'mage', base: { hp: 400, attackInterval: 999 } });
    const start = battle({ heroes: [tank(), doomed, striker()], boss: phased() });
    const casting = run(start, 5.5);
    expect(casting.state.boss.cast).toMatchObject({ abilityId: 'ambush' });
    expect(casting.state.boss.cast.targetIds).toContain('d');
    const crossed = run(casting.state, 0.2, { 5.6: [cast('n')] });
    expect(crossed.state.boss.phase).toBe(2);
    expect(crossed.state.boss.cast).not.toBeNull();
    const IMMUNE = { kind: 'immune', value: 0, remaining: 99, cleansable: false };
    // 活著的英雄都有無敵,倒下的 d 沒有:只看活著的目標,所以整次記為 mitigated
    const killed = {
      ...crossed.state,
      heroes: crossed.state.heroes.map((h) => (h.id === 'd'
        ? { ...h, hp: 0, alive: false }
        : { ...h, statuses: [...h.statuses, IMMUNE] })),
    };
    const end = run(killed, 3);
    expect(end.state.boss.cast).toBeNull();
    const use = end.state.log.abilityUses.find((u) => u.abilityId === 'ambush');
    expect(use).toMatchObject({ outcome: 'mitigated' });
    expect(use.targetIds).toContain('d');
    expect(end.state.heroes.find((h) => h.id === 'd').hp).toBe(0);
    expect(end.state.heroes.find((h) => h.id === 't').hp).toBe(1000);
  });
});

describe('star-3 immune 的傷害類型範圍', () => {
  const support = (statusExtra) => hero('p', { target: 'allAllies', effects: [{ type: 'status', kind: 'immune', duration: 5, ...statusExtra }] }, { role: 'support', base: { attackInterval: 999 } });
  const useWith = (statusExtra) => run(battle({ heroes: [tank(), support(statusExtra)], boss: boss([ability()]) }), 8.5, { 6: [cast('p')] }).state.log.abilityUses[0];
  it('只對魔法無敵的英雄擋不住物理招式:記為 hit', () => {
    expect(useWith({ damageType: 'magic' })).toMatchObject({ outcome: 'hit' });
  });
  it('對物理無敵的英雄擋得住物理招式', () => {
    expect(useWith({ damageType: 'physical' })).toMatchObject({ outcome: 'mitigated', via: 'immune' });
  });
});

describe('全隊必殺與守護', () => {
  const wave = ability({ id: 'wave', target: 'allHeroes', nuke: true, responds: ['mitigate'], effects: [{ type: 'damage', power: 1 }] });
  it('讀條開始的事件帶 nuke 標記', () => {
    const { events } = run(battle({ heroes: [tank()], boss: boss([wave]) }), 5.1);
    expect(events.find((e) => e.type === 'castStart')).toMatchObject({ abilityId: 'wave', nuke: true });
  });
  it('只有守護的目標也算擋住,via 記 guard', () => {
    const guarded = heroDef({ id: 'a', role: 'mage', base: { attackInterval: 999 } });
    const start = battle({ heroes: [tank(), guarded], boss: boss([wave]) });
    const mid = run(start, 5.5).state;
    const t = mid.heroes[0];
    t.statuses = [...t.statuses, { kind: 'mitigate', value: 0.2, remaining: 9, cleansable: false, sourceId: 't', sourceAtk: 0, tickTimer: 1 }];
    const a = mid.heroes[1];
    a.statuses = [...a.statuses, { kind: 'guard', value: 0.3, remaining: 9, guardianId: 't', cleansable: false, sourceId: 't', sourceAtk: 0, tickTimer: 1 }];
    const { state } = run(mid, 3);
    expect(state.log.abilityUses[0]).toMatchObject({ abilityId: 'wave', outcome: 'mitigated' });
    const onlyGuard = run(battle({ heroes: [guarded, tank()], boss: boss([wave]) }), 5.5).state;
    onlyGuard.heroes.forEach((h) => { h.statuses = [...h.statuses, { kind: 'guard', value: 0.3, remaining: 9, guardianId: h.id === 'a' ? 't' : 'a', cleansable: false, sourceId: 'x', sourceAtk: 0, tickTimer: 1 }]; });
    const after = run(onlyGuard, 3).state;
    expect(after.log.abilityUses[0]).toMatchObject({ outcome: 'mitigated', via: 'guard' });
  });
  it('守護者已經倒下時,隊友身上殘留的守護不算擋住', () => {
    const guarded = heroDef({ id: 'a', role: 'mage', base: { attackInterval: 999 } });
    const mid = run(battle({ heroes: [tank(), guarded], boss: boss([wave]) }), 5.5).state;
    const [t, a] = mid.heroes;
    t.alive = false;
    t.hp = 0;
    a.statuses = [...a.statuses, { kind: 'guard', value: 0.3, remaining: 9, guardianId: 't', cleansable: false, sourceId: 't', sourceAtk: 0, tickTimer: 1 }];
    const { state } = run(mid, 3);
    expect(state.log.abilityUses[0]).toMatchObject({ abilityId: 'wave', outcome: 'hit' });
  });
});


describe('Hard plague matron: a Valor strike across the half-health line', () => {
  const HARD_LEVEL = 35;
  const STRIKE_RATIO = 0.2;
  const START_RATIO = 0.55;
  const TWO_TICKS = 2;
  it('a strike from 55% to the far side of 50% gives a phase event, and rot-bloom is active within two ticks', () => {
    const def = resolveBossDef(BOSS_BY_ID['plague-matron'], { difficulty: 'hard', teamLevel: HARD_LEVEL });
    const hero = heroDef({ id: 'h', base: { hp: 9999999, attackInterval: 999 } });
    const state = createBattle({
      seed: 1, boss: def, valor: { enabled: true },
      heroes: [{ def: hero, maxHp: hero.base.hp, atk: hero.base.atk, skillLevels: [1, 1] }],
    });
    const bossUnit = state.enemies.find((u) => u.id === 'boss');
    const bloom = state.boss.def.abilities.find((a) => a.id === 'rot-bloom');
    expect(isActive(state, bloom)).toBe(false);
    bossUnit.hp = Math.round(bossUnit.maxHp * START_RATIO);
    state.valor.gauge = state.valor.max;
    let current = step(state, TICK, [{ type: 'valorStrike', playerId: 'p1' }]);
    const events = [...current.events];
    for (let i = 1; i < TWO_TICKS; i += 1) {
      current = step(current.state, TICK, []);
      events.push(...current.events);
    }
    expect(current.state.enemies.find((u) => u.id === 'boss').hp / bossUnit.maxHp).toBeLessThan(START_RATIO - STRIKE_RATIO + 0.05);
    expect(events.some((e) => e.type === 'phase' && e.phase === 2)).toBe(true);
    expect(isActive(current.state, bloom)).toBe(true);
  });
});
