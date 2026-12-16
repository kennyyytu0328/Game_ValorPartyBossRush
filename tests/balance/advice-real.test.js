import { describe, it, expect } from 'vitest';
import { getFailureAdvice } from '../../src/game/advice.js';
import { simulateBattle, DEFAULT_PARTIES } from '../../tools/sim/runner.mjs';
import { POLICIES } from '../../tools/sim/policies.mjs';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';

const SEED_FIRST = 1;
const SEED_COUNT = 40;

const mostlyMinion = (r) => r.log.deaths.filter((d) => d.cause === 'minion').length * 2 >= r.log.deaths.length;

function firstLoss(bossId, policy, accept = () => true) {
  const boss = BOSS_BY_ID[bossId];
  const partyIds = DEFAULT_PARTIES[bossId];
  for (let seed = SEED_FIRST; seed < SEED_FIRST + SEED_COUNT; seed += 1) {
    const result = simulateBattle({ bossId, partyIds, level: boss.recommendedLevel, policy, seed });
    if (result.outcome === 'lose' && accept(result)) return { result, boss, party: partyIds.map((id) => HERO_BY_ID[id]) };
  }
  throw new Error(`no loss found for ${bossId}`);
}

describe('failure advice on real losses', () => {
  it('a lost spore-king fight never says nobody healed', () => {
    const { result, boss, party } = firstLoss('spore-king', POLICIES.average);
    expect(getFailureAdvice(result, boss, party)).not.toContain('沒有被治療');
  });
  // Losses where most heroes fell to minions; the unanswered-interrupt rule legitimately wins the others.
  it('a lost goblin-chief fight without tapping minions mentions the minions', () => {
    const { result, boss, party } = firstLoss('goblin-chief', { ...POLICIES.average, neverFocus: true }, mostlyMinion);
    expect(getFailureAdvice(result, boss, party)).toContain('小怪');
  });
});
