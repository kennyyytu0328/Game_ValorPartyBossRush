import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const cast = (heroId, skillIndex = 0) => ({ type: 'cast', heroId, skillIndex });
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, s, over = {}) => heroDef({ id, skills: [skill(s), skill({ cooldown: 20 })], ...over });
const idle = { base: { atk: 50, attackInterval: 999 } };

describe('狀態', () => {
  it('mitigate 0.6:魔王一擊 100 只扣 40', () => {
    const t = hero('t', { target: 'self', effects: [{ type: 'status', kind: 'mitigate', value: 0.6, duration: 4 }] }, { role: 'tank' });
    expect(run(battle({ heroes: [t] }), 2.5, { 0: [cast('t')] }).state.heroes[0].hp).toBe(960);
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
