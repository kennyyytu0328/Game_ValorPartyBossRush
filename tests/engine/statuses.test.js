import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { addStatus, isPersistent, isSealed } from '../../src/engine/statuses.js';
import { canCastCombo } from '../../src/engine/skills.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { COMBO_BY_ID } from '../../src/data/combos.js';
import { TICK } from '../../src/engine/constants.js';
import { heroDef, bossDef, battle, run, deepFreeze } from '../fixtures.js';

const cast = (heroId, skillIndex = 0) => ({ type: 'cast', heroId, skillIndex });
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, s, over = {}) => heroDef({ id, skills: [skill(s), skill({ cooldown: 20 })], ...over });
const idle = { base: { atk: 50, attackInterval: 999 } };

describe('狀態', () => {
  it('mitigate 0.6:魔王一擊 100 只扣 40', () => {
    const t = hero('t', { target: 'self', effects: [{ type: 'status', kind: 'mitigate', value: 0.6, duration: 4 }] }, { role: 'tank' });
    expect(run(battle({ heroes: [t] }), 2.5, { 0: [cast('t')] }).state.heroes[0].hp).toBe(960);
  });
  it('較弱的減傷不會蓋掉身上較強的減傷;較強的會取代較弱的', () => {
    const strong = hero('t', { target: 'self', effects: [{ type: 'status', kind: 'mitigate', value: 0.6, duration: 4 }] }, { role: 'tank' });
    const team = hero('p', { target: 'allAllies', effects: [{ type: 'status', kind: 'mitigate', value: 0.3, duration: 5 }] }, { role: 'support', ...idle });
    const hpAfter = (order) => run(battle({ heroes: [strong, team] }), 2.5, order).state.heroes[0].hp;
    expect(hpAfter({ 0: [cast('t')], 0.1: [cast('p')] })).toBe(960);
    expect(hpAfter({ 0: [cast('p')], 0.1: [cast('t')] })).toBe(960);
  });
  it('較強的減傷先到期後,較久的較弱減傷仍然有效', () => {
    const short = hero('t', { target: 'self', effects: [{ type: 'status', kind: 'mitigate', value: 0.6, duration: 1 }] }, { role: 'tank' });
    const team = hero('p', { target: 'allAllies', effects: [{ type: 'status', kind: 'mitigate', value: 0.3, duration: 5 }] }, { role: 'support', ...idle });
    const { state } = run(battle({ heroes: [short, team] }), 2.5, { 0: [cast('t')], 0.1: [cast('p')] });
    expect(state.heroes[0].hp).toBe(930);
    expect(state.heroes[0].statuses.filter((s) => s.kind === 'mitigate')).toHaveLength(1);
  });
  it('vulnerable 只放大指定的傷害類型', () => {
    const a = hero('a', { effects: [{ type: 'status', kind: 'vulnerable', value: 0.2, duration: 6, damageType: 'physical' }] }, idle);
    const phys = hero('p', { effects: [{ type: 'damage', power: 2 }] }, idle);
    const magic = hero('m', { effects: [{ type: 'damage', power: 2, damageType: 'magic' }] }, idle);
    const { state } = run(battle({ heroes: [a, phys, magic] }), 0.3, { 0: [cast('a')], 0.1: [cast('p')], 0.2: [cast('m')] });
    expect(state.enemies[0].hp).toBe(10000 - 120 - 100);
  });
  it('dot 每秒結算一次,到期後停止', () => {
    const a = hero('a', { effects: [{ type: 'status', kind: 'dot', value: 0.5, duration: 3 }] }, idle);
    const { state } = run(battle({ heroes: [a] }), 6, { 0: [cast('a')] });
    expect(state.enemies[0].hp).toBe(10000 - 25 * 3);
  });
  it('regen 每秒回復 maxHp 的比例', () => {
    const t = hero('t', { target: 'self', effects: [{ type: 'status', kind: 'regen', value: 0.04, duration: 2 }] }, idle);
    const s0 = battle({ heroes: [t], boss: bossDef({ base: { attackInterval: 999 } }) });
    const hurt = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, hp: 500 })) };
    expect(run(hurt, 3, { 0: [cast('t')] }).state.heroes[0].hp).toBe(580);
  });
  it('slow 拉長攻擊間隔;haste 縮短攻擊間隔', () => {
    const slower = hero('a', { effects: [{ type: 'status', kind: 'slow', value: 0.5, duration: 20 }] }, idle);
    const tank = heroDef({ id: 't', role: 'tank' });
    const slowed = run(battle({ heroes: [tank, slower] }), 5.0, { 0: [cast('a')] }).state;
    expect(slowed.heroes[0].hp).toBe(1000 - 100);
    const fast = hero('f', { target: 'self', effects: [{ type: 'status', kind: 'haste', value: 1, duration: 20 }] }, { base: { atk: 50, attackInterval: 2 } });
    const hasted = run(battle({ heroes: [fast] }), 2.0, { 0: [cast('f')] }).state;
    expect(hasted.enemies[0].hp).toBe(10000 - 100);
  });
  it('cleanse 只移除可解除的狀態', () => {
    const cleaner = hero('c', { target: 'allAllies', effects: [{ type: 'cleanse' }] }, idle);
    const s0 = battle({ heroes: [cleaner] });
    const poisoned = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, statuses: [
      { kind: 'dot', value: 0.1, remaining: 9, cleansable: true, sourceAtk: 100 },
      { kind: 'mitigate', value: 0.2, remaining: 9, cleansable: false, sourceAtk: 0 },
    ] })) };
    expect(step(poisoned, 0.1, [cast('c')]).state.heroes[0].statuses.map((s) => s.kind)).toEqual(['mitigate']);
  });
  it('物理與魔法 vulnerable 可並存且各自只放大對應傷害', () => {
    const pv = hero('pv', { effects: [{ type: 'status', kind: 'vulnerable', value: 0.2, duration: 6, damageType: 'physical' }] }, idle);
    const mv = hero('mv', { effects: [{ type: 'status', kind: 'vulnerable', value: 0.25, duration: 6, damageType: 'magic' }] }, idle);
    const phys = hero('p', { effects: [{ type: 'damage', power: 2 }] }, idle);
    const magic = hero('m', { effects: [{ type: 'damage', power: 2, damageType: 'magic' }] }, idle);
    const { state } = run(battle({ heroes: [pv, mv, phys, magic] }), 0.4, {
      0: [cast('pv')], 0.1: [cast('mv')], 0.2: [cast('p')], 0.3: [cast('m')],
    });
    expect(state.enemies[0].hp).toBe(10000 - 120 - 125);
  });
  it('同種狀態以新的取代舊的', () => {
    const a = hero('a', { cooldown: 7, effects: [{ type: 'status', kind: 'slow', value: 0.3, duration: 10 }] }, idle);
    const { state } = run(battle({ heroes: [a] }), 7.2, { 0: [cast('a')], 7.1: [cast('a')] });
    expect(state.enemies[0].statuses.filter((s) => s.kind === 'slow')).toHaveLength(1);
  });
});

const SEAL = { kind: 'seal', value: 0, remaining: 8, cleansable: true };
const withSeal = (state, index = 0, over = {}) => {
  const work = { ...state, heroes: state.heroes.map((h) => ({ ...h, statuses: [...h.statuses] })) };
  addStatus(work.heroes[index], { ...SEAL, ...over });
  return work;
};

describe('封印 seal', () => {
  it('被封印的英雄不普攻,到期後恢復普攻', () => {
    const s0 = withSeal(battle({ heroes: [heroDef()] }), 0, { remaining: 5 });
    expect(isSealed(s0.heroes[0])).toBe(true);
    const sealed = run(s0, 4.9);
    expect(sealed.state.enemies[0].hp).toBe(10000);
    const after = run(sealed.state, 4);
    expect(after.state.enemies[0].hp).toBeLessThan(10000);
  });
  it('castSkill 對被封印的英雄回傳 [] 且不進冷卻', () => {
    const s0 = withSeal(battle({ heroes: [hero('a', {}, idle)] }));
    const { state, events } = step(s0, 0.1, [cast('a')]);
    expect(events.filter((e) => e.type === 'skillUsed')).toEqual([]);
    expect(state.heroes[0].cooldowns[0]).toBe(0);
    expect(state.enemies[0].hp).toBe(10000);
  });
  it('任一夥伴被封印時不能連攜,進行中的 comboPrep 下一步被清除', () => {
    const [a, b] = COMBO_BY_ID['flame-meteor'].heroes;
    const heroes = [a, b].map((id) => HERO_BY_ID[id]);
    const s0 = battle({ heroes });
    expect(canCastCombo(s0, 'flame-meteor')).toBe(true);
    const prepped = { ...s0, comboPrep: { comboId: 'flame-meteor', heroId: a, playerId: null, remaining: 6 } };
    expect(step(prepped, 0.1).state.comboPrep).not.toBeNull();
    for (const index of [0, 1]) {
      const sealed = withSeal(prepped, index);
      expect(canCastCombo(sealed, 'flame-meteor')).toBe(false);
      expect(step(sealed, 0.1).state.comboPrep).toBeNull();
      const cmd = step(withSeal(s0, index), 0.1, [{ type: 'combo', comboId: 'flame-meteor' }]);
      expect(cmd.events.some((e) => e.type === 'comboUsed')).toBe(false);
    }
  });
  it('解除封印不計入自然到期;自然到期計 1 次', () => {
    const cleaner = hero('c', { target: 'allAllies', effects: [{ type: 'cleanse' }] }, idle);
    const s0 = withSeal(battle({ heroes: [heroDef(), cleaner] }));
    const cleansed = step(s0, 0.1, [cast('c')]).state;
    expect(isSealed(cleansed.heroes[0])).toBe(false);
    expect(run(cleansed, 10).state.log.statusExpiries.seal ?? 0).toBe(0);
    const natural = run(withSeal(battle({ heroes: [heroDef()] }), 0, { remaining: 1 }), 2);
    expect(natural.state.log.statusExpiries.seal).toBe(1);
  });
  it('封印中倒下或戰鬥結束都不計自然到期', () => {
    const weak = heroDef({ base: { hp: 1 } });
    const killer = bossDef({ base: { attackInterval: 0.5 } });
    const durable = heroDef({ id: 'durable', base: { hp: 999999, attackInterval: 999 } });
    const died = run(withSeal(battle({ heroes: [weak, durable], boss: killer }), 0, { remaining: 3 }), 5);
    expect(died.state.heroes[0].alive).toBe(false);
    expect(died.state.outcome).toBeNull();
    expect(died.state.log.statusExpiries.seal ?? 0).toBe(0);
    const frail = battle({ heroes: [heroDef()], boss: bossDef({ base: { hp: 1 } }) });
    const won = withSeal({ ...frail, enemies: frail.enemies.map((e) => ({ ...e, hp: 0, alive: false })) }, 0, { remaining: 0.5 });
    const ended = run({ ...won, outcome: 'win' }, 2);
    expect(ended.state.log.statusExpiries.seal ?? 0).toBe(0);
  });
  it('同一步被持續傷害打倒時,到期的封印不計入', () => {
    const dot = { kind: 'dot', value: 1, remaining: 5, sourceAtk: 1000, sourceId: 'boss', damageType: 'physical', cleansable: false };
    const weak = heroDef({ id: 'weak', base: { hp: 1, attackInterval: 999 } });
    const durable = heroDef({ id: 'durable', base: { hp: 999999, attackInterval: 999 } });
    const s0 = withSeal(battle({ heroes: [weak, durable], boss: bossDef({ base: { attackInterval: 999 } }) }), 0, { remaining: TICK });
    addStatus(s0.heroes[0], { ...dot });
    s0.heroes[0].statuses.find((s) => s.kind === 'dot').tickTimer = TICK;
    const { state } = step(s0, TICK);
    expect(state.heroes[0].alive).toBe(false);
    expect(state.outcome).toBeNull();
    expect(state.log.statusExpiries.seal ?? 0).toBe(0);
  });
  it('對魔王或小怪施加 seal 不會生效也不發 statusApplied', () => {
    const sealer = hero('s', { target: 'allEnemies', effects: [{ type: 'status', kind: 'seal', value: 0, duration: 5, cleansable: true }] }, idle);
    const s0 = battle({ heroes: [sealer], boss: bossDef({ minions: { gob: { name: '小怪', hp: 100, atk: 0, attackInterval: 999, damageType: 'physical' } } }) });
    const withMinion = { ...s0, enemies: [...s0.enemies, { ...s0.enemies[0], id: 'm1', kind: 'minion', statuses: [] }] };
    const { state, events } = step(withMinion, 0.1, [cast('s')]);
    expect(events.filter((e) => e.type === 'statusApplied')).toEqual([]);
    expect(state.enemies.every((e) => !e.statuses.some((st) => st.kind === 'seal'))).toBe(true);
  });
  it('step 不與輸入共用 log.statusExpiries', () => {
    const s0 = deepFreeze(withSeal(battle({ heroes: [heroDef()] }), 0, { remaining: 0.05 }));
    const out = step(s0, 0.1).state;
    expect(out.log.statusExpiries).not.toBe(s0.log.statusExpiries);
    expect(out.log.statusExpiries.seal).toBe(1);
    expect(s0.log.statusExpiries).toEqual({});
  });
});

describe('持續型狀態', () => {
  it('isPersistent 只對 plague 成立', () => {
    expect(isPersistent({ kind: 'plague' })).toBe(true);
    expect(isPersistent({ kind: 'dot' })).toBe(false);
  });
  it('plague 不倒數 remaining、不到期;step 不與輸入共用 log.statusSpreads', () => {
    const plague = { kind: 'plague', value: 0, remaining: 0, cleansable: true, sourceAtk: 1, sourceId: 'boss', spreadEvery: 6, spreadTimer: 6, growth: 1, generation: 0 };
    const s0 = battle({ heroes: [heroDef(), heroDef({ id: 'h2' })], boss: bossDef({ base: { attackInterval: 999 } }) });
    addStatus(s0.heroes[0], plague);
    const frozen = deepFreeze(s0);
    const out = step(frozen, 0.1).state;
    expect(out.heroes[0].statuses[0].remaining).toBe(0);
    expect(out.heroes[0].statuses).toHaveLength(1);
    expect(out.log.statusSpreads).not.toBe(frozen.log.statusSpreads);
  });
});

