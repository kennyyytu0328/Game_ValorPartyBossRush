import { describe, expect, it } from 'vitest';
import { bossDef, heroDef, run } from '../fixtures.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { createBattle } from '../../src/engine/state.js';
import { step } from '../../src/engine/step.js';
import { summarize } from '../../src/engine/result.js';
import { evaluateStars } from '../../src/game/stars.js';
import {
  VALOR_DAMAGE_RATIO, VALOR_GAINS, VALOR_MAX, VALOR_PREP_SECONDS, canStrike, gainValor,
} from '../../src/engine/valor.js';

const ON = { enabled: true };
const CONFIRM = { enabled: true, needsConfirm: true };
const STAR3_ID = 'star';
const HERO_HP = 99999;
const BOSS_HP = 10000;
const HALF = 0.5;
const strike = (playerId) => ({ type: 'valorStrike', playerId });
const prep = (playerId) => ({ type: 'valorPrep', playerId });
const cancel = { type: 'valorCancel' };
const ability = (over) => ({
  id: 'smash', name: '重擊', hint: '', trigger: { type: 'interval', every: 5, first: 2 }, castTime: 0,
  interruptible: false, target: 'currentTarget', responds: ['mitigate'], effects: [{ type: 'damage', power: 1 }], ...over,
});
const star3 = { type: 'allAbilityUsesCountered', abilityId: STAR3_ID, outcome: 'mitigated', label: 'x' };

function make({
  valor = ON, abilities = [], hp = BOSS_HP, mitigation = 0, formationId, boss = {},
} = {}) {
  const def = bossDef({
    abilities, base: { hp, attackInterval: 999, mitigation: { physical: mitigation, magic: mitigation } }, ...boss,
  });
  const heroes = ['a', 'b'].map((id) => {
    const d = heroDef({ id, base: { hp: HERO_HP, attackInterval: 999 } });
    return { def: d, maxHp: HERO_HP, atk: d.base.atk, skillLevels: [1, 1] };
  });
  return createBattle({ seed: 1, boss: def, heroes, valor, formationId });
}
function full(state) {
  state.valor.gauge = state.valor.max;
  return state;
}
const bossOf = (state) => state.enemies[0];
const send = (state, ...commands) => step(state, 0.1, commands);

describe('Valor off', () => {
  it('has no valor state and ignores every valor command', () => {
    const s0 = make({ valor: null });
    expect(s0.valor).toBeNull();
    const { state, events } = send(s0, prep('p1'), strike('p2'), cancel);
    expect(state.valor).toBeNull();
    expect(bossOf(state).hp).toBe(BOSS_HP);
    expect(events.some((e) => e.type.startsWith('valor'))).toBe(false);
    expect(state.log.valorStrike).toBeUndefined();
  });
  it('a disabled config also yields null', () => {
    expect(make({ valor: { enabled: false } }).valor).toBeNull();
  });
});

describe('Valor gauge gain', () => {
  const useOf = (outcome, abilityId = 'x') => ({ abilityId, time: 1, outcome });
  const gainFrom = (uses, combos = 0, state = make({ boss: { star3 } })) => {
    state.log.abilityUses.push(...uses);
    for (let i = 0; i < combos; i += 1) state.log.comboUses.push({ comboId: 'c', heroIds: ['a', 'b'] });
    const events = gainValor(state, { abilityUses: 0, comboUses: 0 });
    return { state, events };
  };
  it('starts empty with the configured max', () => {
    expect(make().valor).toEqual({
      gauge: 0, max: VALOR_MAX, used: false, needsConfirm: false, prep: null, fullAt: null,
    });
  });
  it('adds the value for each kind of answer, and nothing for a hit', () => {
    expect(gainFrom([useOf('hit')]).state.valor.gauge).toBe(0);
    expect(gainFrom([useOf('interrupted')]).state.valor.gauge).toBe(VALOR_GAINS.interrupted);
    expect(gainFrom([useOf('mitigated')]).state.valor.gauge).toBe(VALOR_GAINS.countered);
    expect(gainFrom([useOf('healed')]).state.valor.gauge).toBe(VALOR_GAINS.countered);
    expect(gainFrom([], 1).state.valor.gauge).toBe(VALOR_GAINS.combo);
  });
  it('only counts entries added after the recorded log lengths', () => {
    const state = make();
    state.log.abilityUses.push(useOf('mitigated'));
    gainValor(state, { abilityUses: 1, comboUses: 0 });
    expect(state.valor.gauge).toBe(0);
  });
  it('gives the star3 bonus only to the star3 ability with an accepted outcome', () => {
    const bonus = VALOR_GAINS.countered + VALOR_GAINS.star3Bonus;
    expect(gainFrom([useOf('mitigated', STAR3_ID)]).state.valor.gauge).toBe(bonus);
    expect(gainFrom([useOf('mitigated', 'other')]).state.valor.gauge).toBe(VALOR_GAINS.countered);
    expect(gainFrom([useOf('interrupted', STAR3_ID)]).state.valor.gauge).toBe(VALOR_GAINS.interrupted);
  });
  it('caps at max and announces ready exactly once, recording fullAt', () => {
    const state = make();
    state.time = 12.3;
    const first = gainFrom(Array.from({ length: 10 }, () => useOf('interrupted')), 0, state);
    expect(first.state.valor.gauge).toBe(VALOR_MAX);
    expect(first.state.valor.fullAt).toBe(12.3);
    expect(first.state.log.valorFullAt).toBe(12.3);
    expect(first.events).toEqual([{ type: 'valorReady', time: 12.3 }]);
    state.time = 20;
    state.log.abilityUses.push(useOf('interrupted'));
    expect(gainValor(state, { abilityUses: 10, comboUses: 0 })).toEqual([]);
    expect(state.valor.fullAt).toBe(12.3);
  });
  it('fills from a real mitigated ability through step', () => {
    const state = make({ abilities: [ability({ id: STAR3_ID })], boss: { star3 } });
    state.heroes[0].shield = { hp: 99999, remaining: 99 };
    state.heroes[1].shield = { hp: 99999, remaining: 99 };
    const after = run(state, 2.5).state;
    expect(after.log.abilityUses[0].outcome).toBe('mitigated');
    expect(after.valor.gauge).toBe(VALOR_GAINS.countered + VALOR_GAINS.star3Bonus);
  });
});

describe('Valor gauge through step (interrupts and combos)', () => {
  it('an interrupt of an interruptible cast fills the gauge', () => {
    const cry = ability({
      id: 'cry', castTime: 3, interruptible: true, target: 'self', responds: [], effects: [],
    });
    const breaker = heroDef({
      id: 'k', role: 'assassin', base: { hp: HERO_HP, attackInterval: 999 },
      skills: [{
        name: 's', desc: '', cooldown: 8, target: 'focus', auto: false, responds: [], effects: [{ type: 'interrupt' }], upgrades: [{}, {}],
      }, {
        name: 'u', desc: '', cooldown: 20, target: 'focus', auto: false, responds: [], effects: [], upgrades: [{}, {}],
      }],
    });
    const def = bossDef({ abilities: [cry], base: { hp: BOSS_HP, attackInterval: 999 } });
    const s0 = createBattle({
      seed: 1, boss: def, valor: ON, heroes: [{ def: breaker, maxHp: HERO_HP, atk: breaker.base.atk, skillLevels: [1, 1] }],
    });
    const casting = run(s0, 2.5).state;
    expect(casting.boss.cast).not.toBeNull();
    const { state } = send(casting, { type: 'cast', heroId: 'k', skillIndex: 0 });
    expect(state.log.abilityUses.at(-1).outcome).toBe('interrupted');
    expect(state.valor.gauge).toBe(VALOR_GAINS.interrupted);
  });
  it('a combo command fills the gauge', () => {
    const heroes = ['flame-swordsman', 'star-mage', 'shield-knight'].map((id) => {
      const def = HERO_BY_ID[id];
      return { def, maxHp: def.base.hp, atk: def.base.atk, skillLevels: [1, 1] };
    });
    const s0 = createBattle({ seed: 42, boss: BOSS_BY_ID['stone-golem'], heroes, valor: ON });
    const { state } = send(s0, { type: 'combo', comboId: 'flame-meteor' });
    expect(state.log.comboUses).toHaveLength(1);
    expect(state.valor.gauge).toBe(VALOR_GAINS.combo);
  });
});

describe('Valor gauge only from good play (Review Focus 5)', () => {
  it('stays 0 after 300 s of unanswered hits', () => {
    const state = make({ abilities: [ability({ responds: ['mitigate'] })] });
    const end = run(state, 300).state;
    expect(end.log.abilityUses.length).toBeGreaterThan(10);
    expect(end.log.abilityUses.every((u) => u.outcome === 'hit')).toBe(true);
    expect(end.valor.gauge).toBe(0);
  });
  it('stays 0 for a summon ability, which is always a hit', () => {
    const summon = ability({
      id: 'call', target: 'self', responds: [], effects: [{ type: 'summon', unitId: 'gob', count: 1 }],
    });
    const minions = { gob: { name: 'g', hp: 100, atk: 0, attackInterval: 999, damageType: 'physical' } };
    const end = run(make({ abilities: [summon], boss: { minions } }), 20).state;
    expect(end.log.abilityUses.length).toBeGreaterThan(0);
    expect(end.valor.gauge).toBe(0);
  });
});

describe('Valor strike', () => {
  it('is a no-op when the gauge is not full', () => {
    const { state, events } = send(make(), strike('p1'));
    expect(bossOf(state).hp).toBe(BOSS_HP);
    expect(state.valor.used).toBe(false);
    expect(events.some((e) => e.type === 'valorStrike')).toBe(false);
  });
  it('deals exactly 20% of max HP, ignoring mitigation and formation, crediting nobody', () => {
    const s0 = full(make({ mitigation: HALF, formationId: 'assault' }));
    expect(canStrike(s0)).toBe(true);
    const { state, events } = send(s0, strike('p1'));
    const amount = Math.round(BOSS_HP * VALOR_DAMAGE_RATIO);
    expect(bossOf(state).hp).toBe(BOSS_HP - amount);
    expect(events[0]).toEqual({ type: 'valorStrike', time: 0, amount });
    expect(state.valor.used).toBe(true);
    expect(state.log.valorStrike).toEqual({ time: 0, damage: amount, shieldAbsorbed: 0 });
    expect(state.log.heroStats.a.damage).toBe(0);
    expect(state.log.heroStats.b.damage).toBe(0);
    expect(canStrike(state)).toBe(false);
  });
  it('a second strike is a no-op', () => {
    const once = send(full(make()), strike('p1')).state;
    const twice = send(once, strike('p1')).state;
    expect(bossOf(twice).hp).toBe(bossOf(once).hp);
  });
  it('does not mutate the previous state', () => {
    const s0 = full(make());
    const hp0 = bossOf(s0).hp;
    send(s0, strike('p1'));
    expect(bossOf(s0).hp).toBe(hp0);
    expect(s0.valor.used).toBe(false);
    expect(s0.log.valorStrike).toBeUndefined();
  });
});

describe('Valor strike across boss mechanics (Review Focus 2)', () => {
  const shielded = (hp) => {
    const s0 = full(make());
    s0.boss.shield = { hp, remaining: 99, onExpire: [] };
    return s0;
  };
  const amount = Math.round(BOSS_HP * VALOR_DAMAGE_RATIO);
  it('a larger boss shield absorbs all of it', () => {
    const { state } = send(shielded(amount + 500), strike('p1'));
    expect(bossOf(state).hp).toBe(BOSS_HP);
    expect(state.boss.shield.hp).toBe(500);
    expect(state.log.valorStrike.shieldAbsorbed).toBe(amount);
  });
  it('a smaller shield breaks and the rest hits HP', () => {
    const { state } = send(shielded(300), strike('p1'));
    expect(state.boss.shield).toBeNull();
    expect(bossOf(state).hp).toBe(BOSS_HP - (amount - 300));
    expect(state.log.valorStrike.shieldAbsorbed).toBe(300);
  });
  it('still fires the phase change and the hpBelow summon after crossing both at once', () => {
    const call = ability({
      id: 'call', phase: [1, 2], trigger: { type: 'hpBelow', thresholds: [0.7] }, target: 'self', responds: [],
      effects: [{ type: 'summon', unitId: 'gob', count: 2 }],
    });
    const minions = { gob: { name: 'g', hp: 100, atk: 0, attackInterval: 999, damageType: 'physical' } };
    const s0 = full(make({ abilities: [call], boss: { minions, phases: [1, 0.7] } }));
    bossOf(s0).hp = Math.round(BOSS_HP * 0.85);
    const first = send(s0, strike('p1'));
    const rest = run(first.state, 0.2);
    const events = [...first.events, ...rest.events];
    const phaseAt = events.findIndex((e) => e.type === 'phase');
    const summonAt = events.findIndex((e) => e.type === 'summon');
    expect(phaseAt).toBeGreaterThanOrEqual(0);
    expect(summonAt).toBeGreaterThan(phaseAt);
    expect(rest.state.boss.phase).toBe(2);
    expect(rest.state.enemies.filter((e) => e.kind === 'minion')).toHaveLength(2);
  });
  it('a killing strike wins and later ticks do not crash', () => {
    const s0 = full(make());
    bossOf(s0).hp = 100;
    const { state, events } = send(s0, strike('p1'));
    expect(state.outcome).toBe('win');
    expect(events.some((e) => e.type === 'outcome' && e.outcome === 'win')).toBe(true);
    expect(step(state, 0.1, []).state).toBe(state);
  });
  it('does not interrupt a cast in progress', () => {
    const slow = ability({ id: 'slow', castTime: 3, trigger: { type: 'interval', every: 50, first: 1 } });
    const mid = run(make({ abilities: [slow] }), 1.5).state;
    expect(mid.boss.cast).not.toBeNull();
    const struck = send(full(mid), strike('p1')).state;
    expect(struck.boss.cast).not.toBeNull();
    const done = run(struck, 3).state;
    expect(done.boss.cast).toBeNull();
    const slowUse = done.log.abilityUses.find((u) => u.abilityId === 'slow');
    expect(slowUse).toBeDefined();
    expect(slowUse.outcome).not.toBe('interrupted');
  });
});

describe('Valor confirmation (Review Focus 1, 4)', () => {
  it('a direct strike without prep is a no-op', () => {
    const { state } = send(full(make({ valor: CONFIRM })), strike('p2'));
    expect(bossOf(state).hp).toBe(BOSS_HP);
    expect(state.valor.used).toBe(false);
  });
  it('prep does nothing while the gauge is not full', () => {
    const { state, events } = send(make({ valor: CONFIRM }), prep('p1'));
    expect(state.valor.prep).toBeNull();
    expect(events).toEqual([]);
  });
  it('prep by one player plus a strike by the same player is a no-op', () => {
    const s1 = send(full(make({ valor: CONFIRM })), prep('p1'));
    expect(s1.events).toEqual([{ type: 'valorPrep', time: 0, playerId: 'p1' }]);
    const s2 = send(s1.state, strike('p1'));
    expect(bossOf(s2.state).hp).toBe(BOSS_HP);
    expect(s2.state.valor.prep).not.toBeNull();
  });
  it('a prep without a player id is rejected, so one player cannot strike alone', () => {
    const s1 = send(full(make({ valor: CONFIRM })), prep(undefined));
    expect(s1.state.valor.prep).toBeNull();
    expect(s1.events).toEqual([]);
    expect(bossOf(send(s1.state, strike('p1')).state).hp).toBe(BOSS_HP);
  });
  it('a strike with no player id cannot confirm', () => {
    const s1 = send(full(make({ valor: CONFIRM })), prep('p1')).state;
    expect(bossOf(send(s1, strike(undefined)).state).hp).toBe(BOSS_HP);
  });
  it('prep by p1 plus a strike by p2 fires and clears the prep', () => {
    const s1 = send(full(make({ valor: CONFIRM })), prep('p1')).state;
    const { state } = send(s1, strike('p2'));
    expect(bossOf(state).hp).toBe(BOSS_HP - Math.round(BOSS_HP * VALOR_DAMAGE_RATIO));
    expect(state.valor).toMatchObject({ used: true, prep: null });
  });
  it('a prep left for 6 s expires and the gauge stays full', () => {
    const s1 = send(full(make({ valor: CONFIRM })), prep('p1')).state;
    const waited = run(s1, VALOR_PREP_SECONDS + 0.2).state;
    expect(waited.valor.prep).toBeNull();
    expect(waited.valor.gauge).toBe(VALOR_MAX);
    expect(bossOf(send(waited, strike('p2')).state).hp).toBe(BOSS_HP);
  });
  it('cancel clears the prep, and prep state is copied between steps', () => {
    const s1 = send(full(make({ valor: CONFIRM })), prep('p1')).state;
    const s2 = step(s1, 0.1, []).state;
    expect(s2.valor.prep).not.toBe(s1.valor.prep);
    expect(s1.valor.prep.remaining).toBeGreaterThan(s2.valor.prep.remaining);
    expect(send(s2, cancel).state.valor.prep).toBeNull();
  });
});

describe('Valor and stars', () => {
  it('evaluateStars ignores log.valorStrike', () => {
    const base = full(make({ boss: { star3: { type: 'minHeroHpRatioAtLeast', threshold: HALF, label: 'x' } } }));
    bossOf(base).hp = 100;
    const struck = send(base, strike('p1')).state;
    const plain = { ...summarize(struck), log: { ...struck.log, valorStrike: undefined } };
    const withStrike = summarize(struck);
    expect(withStrike.log.valorStrike).toBeDefined();
    expect(evaluateStars(withStrike, struck.boss.def)).toEqual(evaluateStars(plain, struck.boss.def));
  });
});
