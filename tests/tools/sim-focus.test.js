import { describe, it, expect, vi } from 'vitest';
import { createBattle } from '../../src/engine/state.js';
import { step } from '../../src/engine/step.js';
import { TICK } from '../../src/engine/constants.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { simulateMany, DEFAULT_PARTIES } from '../../tools/sim/runner.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';

// Simulations are CPU-bound; under coverage or a busy machine the 5 s default is not enough.
vi.setConfig({ testTimeout: 30000 });

const BOSS = BOSS_BY_ID['goblin-chief'];
const PARTY = DEFAULT_PARTIES['goblin-chief'];
const RUNS = 60;
const MIN_NO_FOCUS_WIN_RATE = 0.15;
const MAX_SECONDS = 300;

function freshSummon() {
  const base = createNewSave(0);
  const heroes = { ...base.heroes };
  for (const id of PARTY) heroes[id] = { unlocked: true, skillLevels: [1, 1] };
  const save = { ...base, teamLevel: BOSS.recommendedLevel, heroes };
  let state = createBattle(buildBattleConfig({ save, bossId: BOSS.id, partyIds: PARTY, inspireStacks: 0, seed: 1 }));
  while (state.time < MAX_SECONDS) {
    const result = step(state, TICK, []);
    state = result.state;
    if (result.events.some((e) => e.type === 'summon')) return state;
    if (state.outcome) throw new Error(`battle ended (${state.outcome}) at t=${state.time} before any summon`);
    // Keep the command-less party alive so the boss can reach its summon threshold.
    state = { ...state, heroes: state.heroes.map((h) => ({ ...h, alive: true, hp: h.maxHp })) };
  }
  throw new Error('no summon happened');
}

describe('goblin chief minions', () => {
  it('all AoE ultimates together clear a freshly summoned wave at the recommended level', () => {
    let state = freshSummon();
    expect(state.enemies.filter((e) => e.kind === 'minion' && e.alive).length).toBeGreaterThan(0);
    // The wave is judged against a healthy party with every ultimate ready.
    state = { ...state, heroes: state.heroes.map((h) => ({ ...h, alive: true, hp: h.maxHp, cooldowns: [h.cooldowns[0], 0] })) };
    const casts = state.heroes
      .filter((h) => h.alive && h.def.skills[1].target === 'allEnemies' && h.def.skills[1].responds.includes('aoe'))
      .map((h) => ({ type: 'cast', heroId: h.id, skillIndex: 1 }));
    expect(casts.length).toBeGreaterThanOrEqual(2);
    state = step(state, TICK, casts).state;
    expect(state.enemies.filter((e) => e.kind === 'minion' && e.alive)).toEqual([]);
  });

  it('a player who never taps minions still wins sometimes', () => {
    const r = simulateMany({
      runs: RUNS, seed: 1, bossId: BOSS.id, partyIds: PARTY, level: BOSS.recommendedLevel,
      policy: { ...POLICIES.average, neverFocus: true },
    });
    expect(r.winRate).toBeGreaterThanOrEqual(MIN_NO_FOCUS_WIN_RATE);
  });
});
