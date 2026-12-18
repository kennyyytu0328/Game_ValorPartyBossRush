import { describe, it, expect } from 'vitest';
import { createBattle } from '../../src/engine/state.js';
import { step } from '../../src/engine/step.js';
import { VALOR_GAINS } from '../../src/engine/valor.js';
import { heroDef, bossDef, run } from '../fixtures.js';

const CLEANSE_ALL = { type: 'cast', heroId: 'c0', skillIndex: 0 };
const PLAGUE = { type: 'status', kind: 'plague', value: 0.1, cleansable: true, spread: { every: 6, growth: 1.25 } };
const DOT = { type: 'status', kind: 'dot', value: 0.05, duration: 30, cleansable: true };
const touch = (effect) => bossDef({
  base: { attackInterval: 999 },
  abilities: [{
    id: 'touch', name: 't', hint: 'h', trigger: { type: 'interval', every: 999, first: 0.1 }, castTime: 0,
    interruptible: false, target: 'currentTarget', responds: ['cleanse'], effects: [effect],
  }],
});
const skill = (over) => ({ name: 's', desc: '', cooldown: 1, target: 'self', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, over = {}) => heroDef({ id, skills: [skill({}), skill({ cooldown: 20 })], base: { attackInterval: 999 }, ...over });
const cleanser = hero('c0', { skills: [skill({ target: 'allAllies', responds: ['cleanse'], effects: [{ type: 'cleanse' }] }), skill({ cooldown: 20 })] });

function make(effect, valor = { enabled: true }) {
  const heroes = [hero('a'), hero('b'), cleanser].map((def) => ({ def, maxHp: def.base.hp, atk: def.base.atk, skillLevels: [1, 1] }));
  return createBattle({ seed: 1, boss: touch(effect), heroes, valor });
}
const cleanseAt = (state, seconds) => {
  const ready = run(state, seconds).state;
  return step(ready, 0.1, [CLEANSE_ALL]).state;
};

describe('cleansing a plague before it spreads fills Valor', () => {
  it('a cleanse before the carrier spreads adds the countered amount', () => {
    const after = cleanseAt(make(PLAGUE), 3);
    expect(after.heroes.some((h) => h.statuses.some((s) => s.kind === 'plague'))).toBe(false);
    expect(after.valor.gauge).toBe(VALOR_GAINS.countered);
  });
  it('a cleanse after the carrier already spread adds nothing for that carrier', () => {
    const spread = run(make(PLAGUE), 6.5).state; // a spread fired once: two carriers
    expect(spread.heroes.filter((h) => h.statuses.some((s) => s.kind === 'plague'))).toHaveLength(2);
    const after = step(spread, 0.1, [CLEANSE_ALL]).state;
    expect(after.valor.gauge).toBe(VALOR_GAINS.countered); // only the infection that has not spread yet counts
  });
  it('a second cleanse of the same infection adds nothing', () => {
    const once = cleanseAt(make(PLAGUE), 3);
    const twice = run(once, 1.5, { [once.time.toFixed(1)]: [CLEANSE_ALL] }).state;
    expect(twice.valor.gauge).toBe(VALOR_GAINS.countered);
  });
  it('a non-plague cleanse earns nothing', () => {
    expect(cleanseAt(make(DOT), 3).valor.gauge).toBe(0);
  });
  it('without Valor nothing changes and nothing throws', () => {
    expect(cleanseAt(make(PLAGUE, null), 3).valor).toBeNull();
  });
});
