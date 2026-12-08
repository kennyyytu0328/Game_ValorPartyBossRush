import { describe, expect, it } from 'vitest';
import { FORMATION_BY_ID, FORMATIONS } from '../../src/data/formations.js';
import { createBattle } from '../../src/engine/state.js';
import { applyHeal } from '../../src/engine/damage.js';
import { step } from '../../src/engine/step.js';
import { bossDef, heroDef, run } from '../fixtures.js';

const cast = (heroId, skillIndex = 0) => ({ type: 'cast', heroId, skillIndex });
const BOSS_BASE = 100;

function build({ formationId, hero = heroDef(), boss = bossDef(), seed = 1 } = {}) {
  const args = {
    seed, heroes: [{ def: hero, maxHp: hero.base.hp, atk: hero.base.atk, skillLevels: [1, 1] }], boss,
  };
  return createBattle(formationId === undefined ? args : { ...args, formationId });
}

const attackCount = (events, sourceId) => events.filter((e) => e.type === 'damage' && e.sourceId === sourceId && e.cause !== 'dot').length;
const damageTo = (events, targetId, sourceId) => events
  .filter((e) => e.type === 'damage' && e.targetId === targetId && (!sourceId || e.sourceId === sourceId))
  .reduce((sum, e) => sum + e.amount, 0);

describe('formation data', () => {
  it('lists the four formations in order', () => {
    expect(FORMATIONS.map((f) => f.id)).toEqual(['balanced', 'iron-wall', 'assault', 'renewal']);
    expect(FORMATION_BY_ID['iron-wall'].mods.damageTaken).toBe(0.8);
  });
});

describe('formation engine layer', () => {
  it('balanced changes nothing', () => {
    const a = run(build({ formationId: 'balanced' }), 30, { 1: [cast('hero', 0)] });
    const b = run(build(), 30, { 1: [cast('hero', 0)] });
    expect(a.state).toEqual(b.state);
    expect(a.events).toEqual(b.events);
    expect(a.state.log.formation).toEqual([{
      formationId: 'balanced', from: 0, damageBonus: 0, damageLost: 0, damageBlocked: 0, healingBonus: 0, healingLost: 0, attacksLost: 0,
    }]);
  });

  it('iron-wall cuts damage taken and slows hero auto-attacks, not cooldowns', () => {
    const base = run(build({ formationId: 'balanced' }), 10);
    const wall = run(build({ formationId: 'iron-wall' }), 10);
    const hit = wall.events.find((e) => e.type === 'damage' && e.targetId === 'hero');
    expect(hit.amount).toBe(Math.round(BOSS_BASE * 0.8));
    expect(attackCount(wall.events, 'hero')).toBeLessThan(attackCount(base.events, 'hero'));
    const s0 = build({ formationId: 'iron-wall' });
    const s1 = build({ formationId: 'balanced' });
    const c0 = step(step(s0, 0.1, [cast('hero', 0)]).state, 1, []).state.heroes[0].cooldowns[0];
    const c1 = step(step(s1, 0.1, [cast('hero', 0)]).state, 1, []).state.heroes[0].cooldowns[0];
    expect(c0).toBeCloseTo(c1, 9);
    expect(wall.state.log.formation[0].attacksLost).toBeGreaterThan(0);
  });

  it('assault raises hero damage including skills and hero DoT', () => {
    const dotHero = heroDef({
      skills: [
        { ...heroDef().skills[0], effects: [{ type: 'damage', power: 2 }, { type: 'status', kind: 'dot', value: 0.5, duration: 3 }] },
        heroDef().skills[1],
      ],
    });
    // 1.9 秒內還沒有普攻:第一筆是技能傷害,之後是持續傷害
    const hits = (id) => run(build({ formationId: id, hero: dotHero }), 1.9, { 0.5: [cast('hero', 0)] }).events
      .filter((e) => e.type === 'damage' && e.targetId === 'boss');
    const base = hits('balanced');
    const assault = hits('assault');
    expect(base.length).toBeGreaterThan(1);
    expect(assault[0].amount).toBe(Math.round(base[0].amount * 1.15));
    expect(assault[1].amount).toBe(Math.round(base[1].amount * 1.15));
    const state = run(build({ formationId: 'assault', hero: dotHero }), 1.9, { 0.5: [cast('hero', 0)] }).state;
    expect(state.log.formation[0].damageBonus).toBeGreaterThan(0);
  });

  it('renewal raises effective healing but never shields', () => {
    const state = build({ formationId: 'renewal' });
    state.heroes[0].hp = 100;
    const healed = applyHeal(state, { sourceId: 'hero', targetId: 'hero', amount: 100 });
    expect(healed[0].amount).toBe(130);
    expect(state.log.formation[0].healingBonus).toBe(30);
    const shieldHero = heroDef({ skills: [{ ...heroDef().skills[0], target: 'self', effects: [{ type: 'shield', percentMaxHp: 0.1, duration: 5 }] }, heroDef().skills[1]] });
    const s = step(build({ formationId: 'renewal', hero: shieldHero }), 0.1, [cast('hero', 0)]).state;
    expect(s.heroes[0].shield.hp).toBe(100);
    expect(s.log.formation[0].healingBonus).toBe(0);
  });

  it('assault records healing lost and clamps to missing HP', () => {
    const state = build({ formationId: 'assault' });
    state.heroes[0].hp = 900;
    const healed = applyHeal(state, { sourceId: 'hero', targetId: 'hero', amount: 100 });
    expect(healed[0].amount).toBe(75);
    expect(state.log.formation[0].healingLost).toBe(25);
  });

  it('overheal is not counted', () => {
    const state = build({ formationId: 'renewal' });
    const events = applyHeal(state, { sourceId: 'hero', targetId: 'hero', amount: 100 });
    expect(events).toEqual([]);
    expect(state.log.formation[0].healingBonus).toBe(0);
    state.heroes[0].hp = 950;
    applyHeal(state, { sourceId: 'hero', targetId: 'hero', amount: 100 });
    expect(state.log.formation[0].healingBonus).toBe(0);
  });

  it('ledger matches a same-seed balanced run in a controlled fight', () => {
    const tank = heroDef({ base: { hp: 100000 } });
    const wall = run(build({ formationId: 'iron-wall', hero: tank }), 20);
    const base = run(build({ formationId: 'balanced', hero: tank }), 20);
    // 同一場次數不同(英雄攻擊變慢),但魔王打英雄的次數相同
    const wallHits = wall.events.filter((e) => e.type === 'damage' && e.targetId === 'hero');
    const baseHits = base.events.filter((e) => e.type === 'damage' && e.targetId === 'hero');
    expect(wallHits).toHaveLength(baseHits.length);
    expect(wall.state.log.formation[0].damageBlocked).toBe(damageTo(base.events, 'hero') - damageTo(wall.events, 'hero'));
    const assault = run(build({ formationId: 'assault', hero: tank }), 20);
    expect(assault.state.log.formation[0].damageBonus).toBe(damageTo(assault.events, 'boss') - damageTo(base.events, 'boss'));
  });
});
