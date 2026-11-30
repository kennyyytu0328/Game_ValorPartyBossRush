import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const quietBoss = bossDef({ base: { attackInterval: 999 } });
const withPassive = (id, passive, over = {}) => heroDef({ id, passive: { name: 'p', desc: '', ...passive }, ...over });

describe('被動', () => {
  it('lifesteal:普攻回補傷害的比例', () => {
    const s0 = battle({ heroes: [withPassive('a', { type: 'lifesteal', ratio: 0.1 })], boss: quietBoss });
    const hurt = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, hp: 500 })) };
    expect(run(hurt, 2.0).state.heroes[0].hp).toBe(505);
  });
  it('stackingHaste:普攻越打越快,疊到上限為止', () => {
    const fast = withPassive('a', { type: 'stackingHaste', perStack: 0.5, maxStacks: 2 });
    const plain = heroDef({ id: 'b' });
    const a = run(battle({ heroes: [fast], boss: quietBoss }), 10).state;
    const b = run(battle({ heroes: [plain], boss: quietBoss }), 10).state;
    expect(a.heroes[0].stacks).toBe(2);
    expect(a.enemies[0].hp).toBeLessThan(b.enemies[0].hp);
  });
  it('crit:chance 1 時必定暴擊並標記;chance 0 時不暴擊', () => {
    const always = withPassive('a', { type: 'crit', chance: 1, mult: 2 });
    const never = withPassive('a', { type: 'crit', chance: 0, mult: 2 });
    const hit = run(battle({ heroes: [always], boss: quietBoss }), 2.0);
    expect(hit.state.enemies[0].hp).toBe(10000 - 100);
    expect(hit.events.find((e) => e.type === 'damage').crit).toBe(true);
    expect(run(battle({ heroes: [never], boss: quietBoss }), 2.0).state.enemies[0].hp).toBe(10000 - 50);
  });
  it('healOnAttack:普攻時補血量最低的隊友', () => {
    const priest = withPassive('p', { type: 'healOnAttack', percentMaxHp: 0.03 }, { role: 'support' });
    const s0 = battle({ heroes: [heroDef({ id: 't', role: 'tank', base: { attackInterval: 999 } }), priest], boss: quietBoss });
    const hurt = { ...s0, heroes: s0.heroes.map((h) => (h.id === 't' ? { ...h, hp: 500 } : h)) };
    expect(run(hurt, 2.0).state.heroes[0].hp).toBe(530);
  });
  it('lowHpMitigation:血量越低受到的傷害越少', () => {
    const g = withPassive('g', { type: 'lowHpMitigation', maxBonus: 0.5 }, { role: 'tank', base: { attackInterval: 999 } });
    const s0 = battle({ heroes: [g] });
    const half = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, hp: 500 })) };
    expect(run(half, 2.5).state.heroes[0].hp).toBe(500 - 75);
  });
  it('bonusVsControlled:目標被緩速時傷害提高', () => {
    const q = withPassive('q', { type: 'bonusVsControlled', mult: 2 });
    const s0 = battle({ heroes: [q], boss: quietBoss });
    const slowed = { ...s0, enemies: s0.enemies.map((e) => ({ ...e, statuses: [{ kind: 'slow', value: 0.1, remaining: 99, cleansable: false, sourceAtk: 0 }] })) };
    expect(run(slowed, 2.0).state.enemies[0].hp).toBe(10000 - 100);
  });
  it('bonusIfCasting:目標帶 stagger 時倍率生效', () => {
    const skill = { name: 's', desc: '', cooldown: 20, target: 'focus', auto: false, responds: [], upgrades: [{}, {}], effects: [{ type: 'damage', power: 2, bonusIfCasting: 2 }] };
    const a = heroDef({ id: 'a', skills: [skill, skill], base: { attackInterval: 999 } });
    const s0 = battle({ heroes: [a], boss: quietBoss });
    const staggered = { ...s0, enemies: s0.enemies.map((e) => ({ ...e, statuses: [{ kind: 'stagger', value: 0, remaining: 3, cleansable: false, sourceAtk: 0 }] })) };
    expect(step(staggered, 0.1, [{ type: 'cast', heroId: 'a', skillIndex: 0 }]).state.enemies[0].hp).toBe(10000 - 200);
  });
});
