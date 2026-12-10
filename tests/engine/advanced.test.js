import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { validateBoss } from '../../src/data/validate.js';
import { BOSSES } from '../../src/data/bosses.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const cast = (heroId, skillIndex = 0) => ({ type: 'cast', heroId, skillIndex });
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, s, over = {}) => heroDef({ id, skills: [skill(s), skill({ cooldown: 20 })], base: { atk: 50, attackInterval: 999 }, ...over });
const ability = (over) => ({ id: 'a', name: 'A', hint: 'h', trigger: { type: 'interval', every: 30, first: 1 }, castTime: 0,
  interruptible: false, target: 'self', responds: [], effects: [], ...over });
const boss = (abilities, over = {}) => bossDef({ abilities, base: { attackInterval: 999 }, ...over });
const shieldAbility = ability({ responds: ['burst'], effects: [{ type: 'bossShield', percentMaxHp: 0.05, duration: 8, onExpire: [{ type: 'damage', power: 2 }] }] });

describe('魔王護盾', () => {
  it('護盾先吸收傷害;打破後記錄並產生事件', () => {
    const big = hero('n', { effects: [{ type: 'damage', power: 12 }] });
    const { state, events } = run(battle({ heroes: [big], boss: boss([shieldAbility]) }), 1.3, { 1.2: [cast('n')] });
    expect(state.boss.shield).toBeNull();
    expect(state.enemies[0].hp).toBe(10000 - 100);
    expect(state.log.bossShieldsBroken).toBe(1);
    expect(events.some((e) => e.type === 'bossShieldBroken')).toBe(true);
  });
  it('時限內沒打破:對全體英雄結算懲罰', () => {
    const idle = hero('n', {});
    const { state, events } = run(battle({ heroes: [idle], boss: boss([shieldAbility]) }), 9.5);
    expect(state.log.bossShieldsExpired).toBe(1);
    expect(state.heroes[0].hp).toBe(1000 - 200);
    expect(events.some((e) => e.type === 'bossShieldExpired')).toBe(true);
  });
});

describe('免疫與反傷', () => {
  it('immune 讓指定類型的傷害歸零', () => {
    const b = boss([ability({ effects: [{ type: 'status', kind: 'immune', value: 1, duration: 20, damageType: 'magic' }] })]);
    const m = hero('m', { effects: [{ type: 'damage', power: 2, damageType: 'magic' }] });
    const p = hero('p', { effects: [{ type: 'damage', power: 2 }] });
    const { state } = run(battle({ heroes: [m, p], boss: b }), 1.4, { 1.2: [cast('m')], 1.3: [cast('p')] });
    expect(state.enemies[0].hp).toBe(10000 - 100);
  });
  it('reflect 只反彈前排英雄造成的傷害', () => {
    const b = boss([ability({ effects: [{ type: 'status', kind: 'reflect', value: 0.5, duration: 20 }] })]);
    const front = hero('f', { effects: [{ type: 'damage', power: 2 }] }, { role: 'fighter' });
    const back = hero('m', { effects: [{ type: 'damage', power: 2 }] }, { role: 'mage' });
    const { state } = run(battle({ heroes: [front, back], boss: b }), 1.4, { 1.2: [cast('f')], 1.3: [cast('m')] });
    expect(state.heroes[0].hp).toBe(1000 - 50);
    expect(state.heroes[1].hp).toBe(1000);
  });
  it('英雄身上的 reflect 把魔王打來的傷害反彈回去,並算在該英雄的傷害上', () => {
    const tank = hero('t', { target: 'self', effects: [{ type: 'status', kind: 'reflect', value: 0.3, duration: 20 }] }, { role: 'tank' });
    const b = boss([], { base: { attackInterval: 2 } });
    const { state } = run(battle({ heroes: [tank], boss: b }), 7, { 1.2: [cast('t')] });
    const taken = 1000 - state.heroes[0].hp;
    expect(taken).toBeGreaterThan(0);
    expect(state.enemies[0].hp).toBe(10000 - taken * 0.3);
    expect(state.log.heroStats.t.damage).toBe(taken * 0.3);
  });
  it('沒有 reflect 的英雄被打時不反彈', () => {
    const b = boss([], { base: { attackInterval: 2 } });
    const { state } = run(battle({ heroes: [hero('t', {}, { role: 'tank' })], boss: b }), 7);
    expect(state.heroes[0].hp).toBeLessThan(1000);
    expect(state.enemies[0].hp).toBe(10000);
  });
});

describe('階段', () => {
  const phased = boss([
    ability({ id: 'p1', effects: [{ type: 'status', kind: 'atkUp', value: 0.1, duration: 99 }] }),
    ability({ id: 'p2', phase: 2, effects: [{ type: 'status', kind: 'haste', value: 0.1, duration: 99 }] }),
  ], { phases: [1, 0.5] });
  it('第二階段的招式在血量低於門檻前不觸發', () => {
    const { state } = run(battle({ heroes: [hero('n', {})], boss: phased }), 5);
    expect(state.boss.phase).toBe(1);
    expect(state.log.abilityUses.map((u) => u.abilityId)).toEqual(['p1']);
  });
  it('血量低於門檻後進入第二階段並產生事件', () => {
    const big = hero('n', { effects: [{ type: 'damage', power: 120 }] });
    const { state, events } = run(battle({ heroes: [big], boss: phased }), 6, { 2: [cast('n')] });
    expect(state.boss.phase).toBe(2);
    expect(events.some((e) => e.type === 'phase' && e.phase === 2)).toBe(true);
    expect(state.log.abilityUses.map((u) => u.abilityId)).toContain('p2');
  });
});

describe('凍結', () => {
  const freezer = hero('z', { target: 'allEnemies', effects: [{ type: 'status', kind: 'freeze', value: 0, duration: 3 }] });
  it('魔王被凍結時改為緩速', () => {
    const { state } = step(battle({ heroes: [freezer] }), 0.1, [cast('z')]);
    expect(state.enemies[0].statuses.map((s) => s.kind)).toEqual(['slow']);
    expect(state.enemies[0].statuses[0].value).toBe(0.5);
  });
  it('小怪被凍結時不攻擊', () => {
    const b = boss([ability({ effects: [{ type: 'summon', unitId: 'gob', count: 1 }] })],
      { minions: { gob: { name: 'g', hp: 100, atk: 20, attackInterval: 1, damageType: 'physical' } } });
    const { state } = run(battle({ heroes: [freezer], boss: b }), 3.5, { 1.2: [cast('z')] });
    expect(state.heroes[0].hp).toBe(1000);
  });
});

describe('validateBoss 的階段與護盾檢查', () => {
  const ids = ['forest-guardian', 'frost-queen'];
  it('phases 不是遞減時回報錯誤', () => {
    const b = { ...structuredClone(BOSSES[0]), phases: [0.5, 1] };
    expect(validateBoss(b, ids)).not.toEqual([]);
  });
  it('招式的 phase 超過階段數時回報錯誤', () => {
    const b = structuredClone(BOSSES[0]); b.phases = [1, 0.5]; b.abilities[0].phase = 3;
    expect(validateBoss(b, ids)).not.toEqual([]);
  });
  it('bossShield 沒有 onExpire 陣列時回報錯誤', () => {
    const b = structuredClone(BOSSES[0]);
    b.abilities[0].effects = [{ type: 'bossShield', percentMaxHp: 0.05, duration: 8 }];
    expect(validateBoss(b, ids)).not.toEqual([]);
  });
});
