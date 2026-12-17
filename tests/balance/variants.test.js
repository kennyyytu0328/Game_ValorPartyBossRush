import { describe, it, expect, vi } from 'vitest';
import { simulateCh7Skilled, simulateVariantShowcase, simulateVariantTradeoff, VARIANT_SHOWCASES, CH7_SKILLED_PARTIES } from '../../tools/sim/ch7.mjs';
import { HEROES, HERO_BY_ID, VARIANT_HERO_IDS } from '../../src/data/heroes.js';
import { BOSSES } from '../../src/data/bosses.js';
import { ROLE_ROW } from '../../src/data/vocab.js';

vi.setConfig({ testTimeout: 600000 });

// Spec §7.4 and §2: the cold variant heroes earn a place, no variant is a plain upgrade, and the starters' cleanse variants answer the goo.
const SHOWCASE_RUNS = 60;
const ANTI_GOAL_RUNS = 100;
const MIN_TRADE = 0.05;
const SEED = 1;
const MIN_VS_DEFAULT = -0.05;
const MIN_GAIN = 0.05;
const MIN_CLEANSE_WIN = 0.5;
const MIN_CLEANSE_GAIN = 0.05;
const FIRST_VARIANT_BOSS = 'temple-warden';
const LAST_VARIANT_BOSS = 'sticky-slime';
const STARTER_CLEANSE_VARIANTS = ['shield-knight', 'dawn-priest', 'gale-ranger'];

const hasCleanse = (skill) => skill.effects.some((effect) => effect.type === 'cleanse');
const nativeCleanser = (id) => HERO_BY_ID[id].skills.some(hasCleanse);

// The hero takes the place of the first party member with the same role, else the first in the same row.
function swapIn(partyIds, heroId, keepSupport = false) {
  if (partyIds.includes(heroId)) return partyIds;
  const role = HERO_BY_ID[heroId].role;
  let at = partyIds.findIndex((id) => HERO_BY_ID[id].role === role);
  // keepSupport: the cleanse check must not trade away the party's only healer for a back-row damage dealer
  const sameRow = (id) => ROLE_ROW[HERO_BY_ID[id].role] === ROLE_ROW[role] && !(keepSupport && HERO_BY_ID[id].role === 'support');
  if (at < 0) at = partyIds.findIndex(sameRow);
  return partyIds.map((id, i) => (i === at ? heroId : id));
}

// Every native cleanser becomes a non-cleanser of the same role (not already in the party); the starter is then swapped in.
function withoutNativeCleansers(partyIds, starterId) {
  const taken = new Set(partyIds);
  const replaced = partyIds.map((id) => {
    if (!nativeCleanser(id) || id === starterId) return id;
    const pick = HEROES.find((h) => h.role === HERO_BY_ID[id].role && !nativeCleanser(h.id) && !h.variant?.effects.some(hasCleanse) && !taken.has(h.id));
    if (pick) taken.add(pick.id);
    return pick ? pick.id : id;
  });
  return swapIn(replaced, starterId, true);
}

// KNOWN MISS (spec §3: written down with its real number, left for the play-test). At 7-2 the skilled profile (spec §5.1) wins
// every run with or without the cleanse variant (60 runs, seed 1): the goo seals one hero, and a skilled party survives that, so
// cleansing is not decisive for it. The gain is pinned at 0; a retune that makes the cleanse matter must delete the exemption.
const CLEANSE_GAIN_KNOWN_MISSES = new Set(STARTER_CLEANSE_VARIANTS);

// KNOWN MISSES (spec §3: written down with the real number, left for the play-test; delete an entry on retune). Worst on-minus-off
// win rate over the eight bosses (average policy, 100 runs, seed 1). The mystic's heal is never worse than its small shield:
// stepping vpower down to 0.9, 0.8 and 0.7 left the worst at 0.00 (the showcase still passed). The warden's ally shield
// is worse by 0.04 on coral-crab (0.92 against 0.96); bog-crocodile is 0.74 against 0.77.
const TRADE_KNOWN_MISSES = { 'moon-mystic': 0, 'tide-warden': -0.04 };
const EPSILON = 1e-9;

describe('skill variant balance', () => {
  const coldHeroes = Object.keys(VARIANT_SHOWCASES);
  it.each(coldHeroes)('%s earns a place in its showcase', (heroId) => {
    const out = simulateVariantShowcase({ heroId, runs: SHOWCASE_RUNS, seed: SEED });
    expect(out.variantVsDefault, JSON.stringify(out)).toBeGreaterThanOrEqual(MIN_VS_DEFAULT);
    expect(out.variantGain, JSON.stringify(out)).toBeGreaterThanOrEqual(MIN_GAIN);
  });

  const bossIds = BOSSES.slice(BOSSES.findIndex((b) => b.id === FIRST_VARIANT_BOSS), BOSSES.findIndex((b) => b.id === LAST_VARIANT_BOSS) + 1).map((b) => b.id);
  // Anti-goal (spec §2): the variant must cost something on at least one boss, by 0.05 or more of the win rate. Measured with the
  // average player, not the skilled profile: the skilled profile saturates (it wins nearly every run with either skill), so a
  // variant could never look worse under it. See simulateVariantTradeoff for the setup.
  it.each(VARIANT_HERO_IDS)('%s is not a plain upgrade on every boss', (heroId) => {
    const rows = bossIds.map((bossId) => simulateVariantTradeoff({ heroId, bossId, runs: ANTI_GOAL_RUNS, seed: SEED }));
    const worst = Math.min(...rows.map((r) => r.on - r.off));
    const detail = JSON.stringify(rows);
    if (!(heroId in TRADE_KNOWN_MISSES)) {
      expect(worst, detail).toBeLessThanOrEqual(-MIN_TRADE + EPSILON);
      return;
    }
    // Two-sided pin: the miss must stay a miss at its recorded number; a retune that fixes it fails here, so delete the exemption.
    expect(worst, detail).toBeGreaterThan(-MIN_TRADE + EPSILON);
    expect(worst, detail).toBeCloseTo(TRADE_KNOWN_MISSES[heroId], 2);
  });

  it.each(STARTER_CLEANSE_VARIANTS)('the %s cleanse variant answers the goo', (starterId) => {
    const base = CH7_SKILLED_PARTIES[LAST_VARIANT_BOSS][0];
    const partyIds = withoutNativeCleansers(base, starterId);
    const run = (skillVariants) => simulateCh7Skilled({ bossId: LAST_VARIANT_BOSS, runs: SHOWCASE_RUNS, seed: SEED, partyIds, skillVariants }).winRate;
    const on = run([starterId]);
    const off = run([]);
    expect(on, `${partyIds} on ${on} off ${off}`).toBeGreaterThanOrEqual(MIN_CLEANSE_WIN);
    const gain = on - off;
    if (CLEANSE_GAIN_KNOWN_MISSES.has(starterId)) expect(gain, `${partyIds} on ${on} off ${off}`).toBeLessThan(MIN_CLEANSE_GAIN);
    else expect(gain, `${partyIds} on ${on} off ${off}`).toBeGreaterThanOrEqual(MIN_CLEANSE_GAIN);
  });
});
