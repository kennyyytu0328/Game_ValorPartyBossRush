import { describe, it, expect } from 'vitest';
import { resolveSkill } from '../../src/engine/skills.js';
import { step } from '../../src/engine/step.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const cast = (heroId, skillIndex = 0) => ({ type: 'cast', heroId, skillIndex });
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const withSkill = (id, s, over = {}) => heroDef({ id, skills: [skill(s), skill({ cooldown: 20 })], ...over });

describe('resolveSkill', () => {
  const def = skill({ cooldown: 10, effects: [{ type: 'damage', power: 2 }, { type: 'status', kind: 'slow', value: 0.2, duration: 4 }],
    upgrades: [{ powerScale: 1.5 }, { powerScale: 2, cooldownDelta: -2, durationDelta: 1 }] });
  it('1 級不變', () => { expect(resolveSkill(def, 1)).toEqual(def); });
  it('2 級只套第一段升級', () => {
    const s = resolveSkill(def, 2);
    expect(s.effects[0].power).toBeCloseTo(3);
    expect(s.cooldown).toBe(10);
  });
  it('3 級套用到第二段', () => {
    const s = resolveSkill(def, 3);
    expect(s.effects[0].power).toBeCloseTo(4);
    expect(s.effects[1].value).toBeCloseTo(0.4);
    expect(s.effects[1].duration).toBe(5);
    expect(s.cooldown).toBe(8);
  });
  it('不修改原定義', () => { resolveSkill(def, 3); expect(def.effects[0].power).toBe(2); });
});

describe('施放', () => {
  it('施放後進入冷卻,並對集火目標造成 atk × power', () => {
    const { state, events } = step(battle({ heroes: [withSkill('a', { effects: [{ type: 'damage', power: 2 }] })] }), 0.1, [cast('a')]);
    expect(state.enemies[0].hp).toBe(10000 - 100);
    expect(state.heroes[0].cooldowns[0]).toBeGreaterThan(7);
    expect(events.some((e) => e.type === 'skillUsed' && e.sourceId === 'a')).toBe(true);
  });
  it('冷卻中再點、同一個 tick 連點兩次,都只施放一次', () => {
    const s0 = battle({ heroes: [withSkill('a', { effects: [{ type: 'damage', power: 2 }] })] });
    const s1 = step(s0, 0.1, [cast('a'), cast('a')]).state;
    const s2 = step(s1, 0.1, [cast('a')]).state;
    expect(s2.enemies[0].hp).toBe(10000 - 100);
  });
  it('冷卻時間到了可以再放', () => {
    const s0 = battle({ heroes: [withSkill('a', { cooldown: 8, effects: [{ type: 'damage', power: 2 }] }, { base: { atk: 50, attackInterval: 999 } })] });
    const { state } = run(s0, 8.2, { 0: [cast('a')], 8.1: [cast('a')] });
    expect(state.enemies[0].hp).toBe(10000 - 200);
  });
  it('倒下的英雄、不存在的英雄、不存在的技能格都忽略', () => {
    const s0 = battle({ heroes: [withSkill('a', { effects: [{ type: 'damage', power: 2 }] })] });
    const dead = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, hp: 0, alive: false })) };
    expect(step(dead, 0.1, [cast('a')]).state.enemies[0].hp).toBe(10000);
    expect(() => step(s0, 0.1, [cast('ghost'), cast('a', 5), cast('a', -1)])).not.toThrow();
  });
  it('多段攻擊產生多個 damage 事件', () => {
    const { events } = step(battle({ heroes: [withSkill('a', { effects: [{ type: 'damage', power: 1, hits: 3 }] })] }), 0.1, [cast('a')]);
    expect(events.filter((e) => e.type === 'damage' && e.sourceId === 'a')).toHaveLength(3);
  });
});

describe('治療與護盾', () => {
  const healer = withSkill('h', { target: 'lowestAlly', effects: [{ type: 'heal', percentMaxHp: 0.3 }] }, { role: 'support' });
  it('補血量最低的隊友,不超過上限,並計入 healingDone', () => {
    const s0 = battle({ heroes: [heroDef({ id: 't', role: 'tank' }), healer] });
    const hurt = { ...s0, heroes: s0.heroes.map((h) => (h.id === 't' ? { ...h, hp: 900 } : h)) };
    const { state } = step(hurt, 0.1, [cast('h')]);
    expect(state.heroes[0].hp).toBe(1000);
    expect(state.log.healingDone).toBe(100);
  });
  it('護盾先吸收傷害,時間到就消失', () => {
    const tank = withSkill('t', { target: 'self', effects: [{ type: 'shield', percentMaxHp: 0.2, duration: 5 }] }, { role: 'tank' });
    const s1 = run(battle({ heroes: [tank] }), 2.5, { 0: [cast('t')] }).state;
    expect(s1.heroes[0].hp).toBe(1000);
    expect(s1.heroes[0].shield.hp).toBe(100);
    expect(run(s1, 3).state.heroes[0].shield).toBeNull();
  });
});
