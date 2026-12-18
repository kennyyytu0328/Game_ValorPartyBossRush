// Balance tuner: grid-searches knob values (tools/sim/knobs.mjs) against target bands.
// Usage: npm run tune -- --boss <id> --difficulty normal|hard --profile <name> --knob hpMult=0.9,1,1.1 --target winRate=0.6:0.75
// Per-phase and plague knobs: phaseAtk:<phase>, phaseInterval:<phase>, phaseEvery:<phase>:<abilityId>,
// plaguePower:<id>, plagueEvery:<id>, plagueGrowth:<id>, surgeBonus:<id> (also power:/every:/first:<id>).
import { pathToFileURL } from 'node:url';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { resolveBossDef } from '../../src/game/difficulty.js';
import { DIFFICULTY_HARD } from '../../src/data/hard.js';
import { POLICIES } from './policies.mjs';
import { simulateMany, DEFAULT_PARTIES } from './runner.mjs';
import { simulateHard, bestStatic } from './hard.mjs';
import { simulateCh7Skilled, simulateCh7Hard, simulateCh7Plague, simulateVariantShowcase, VARIANT_SHOWCASES } from './ch7.mjs';
import { applyKnobs, splitKnobs } from './knobs.mjs';

const DEFAULT_RUNS = 40;
const DEFAULT_CONFIRM_RUNS = 200;
const DEFAULT_SEED = 1;
const DEFAULT_MAX_CANDIDATES = 64;
const COACHED_REACTION_DELAY = 1.5;
const COACHED_INSPIRE_STACKS = 3;
const HALF = 2;
const PERCENT = 100;

const averageRun = (options) => simulateMany({
  ...options, partyIds: DEFAULT_PARTIES[options.bossId], level: BOSS_BY_ID[options.bossId].recommendedLevel,
  policy: POLICIES.average,
});

const coachedRun = (options) => simulateMany({
  ...options, partyIds: DEFAULT_PARTIES[options.bossId], level: BOSS_BY_ID[options.bossId].recommendedLevel,
  policy: { ...POLICIES.beginner, respondChance: 1, reactionDelay: COACHED_REACTION_DELAY },
  inspireStacks: COACHED_INSPIRE_STACKS,
});

const hardRun = (profile) => (options) => simulateHard({ ...options, profile });

// The veteran is judged the way the balance tests judge it: the best of the four held formations.
const veteranRun = ({ bossId, runs, seed, bossDef, valorMax, valorStrike }) => bestStatic(bossId, runs, seed, { bossDef, valorMax, valorStrike });

// These profiles are Hard parties; on a Normal boss they would measure nothing real.
const HARD_PROFILES = ['veteran', 'owned', 'ch7Hard'];

export const PROFILE_RUNNERS = {
  average: averageRun,
  coached: coachedRun,
  veteran: veteranRun,
  owned: hardRun('owned'),
  ch7Skilled: simulateCh7Skilled,
  ch7Hard: simulateCh7Hard,
  ch7Plague: simulateCh7Plague,
  variantShowcase: ({ heroId, runs, seed, bossDef, variantDefs }) => simulateVariantShowcase({ heroId, runs, seed, bossDef, variantDefs }),
};

const SHOWCASE_PROFILE = 'variantShowcase';

function runProfile(profile, options) {
  const runner = PROFILE_RUNNERS[profile];
  if (!runner) throw new Error(`Unknown profile: ${profile}`);
  return runner(options);
}

function assertBands(targets) {
  for (const [metric, band] of Object.entries(targets)) {
    const ok = Array.isArray(band) && band.length === HALF && band.every(Number.isFinite) && band[0] <= band[1];
    if (!ok) throw new Error(`Malformed target band for ${metric}: expected [min, max] with min <= max`);
  }
}

function assertMetrics(result, targets) {
  for (const metric of Object.keys(targets)) {
    if (!Number.isFinite(result[metric])) throw new Error(`Unknown target metric: ${metric}`);
  }
  return result;
}

function bandDistance(actual, [min, max]) {
  if (actual < min) return min - actual;
  if (actual > max) return actual - max;
  return 0;
}

function missOf(result, targets) {
  return Object.entries(targets).reduce((sum, [metric, band]) => {
    const width = band[1] - band[0];
    return sum + bandDistance(result[metric], band) / (width > 0 ? width : 1);
  }, 0);
}

function centreDistance(result, targets) {
  const [metric, band] = Object.entries(targets)[0];
  return Math.abs(result[metric] - (band[0] + band[1]) / HALF);
}

function product(knobs) {
  return Object.entries(knobs).reduce(
    (grid, [name, list]) => grid.flatMap((values) => list.map((v) => ({ ...values, [name]: v }))),
    [{}],
  );
}

function baseDef(bossId, difficulty) {
  const def = BOSS_BY_ID[bossId];
  if (!def) throw new Error(`Unknown boss: ${bossId}`);
  return difficulty === DIFFICULTY_HARD
    ? resolveBossDef(def, { difficulty, teamLevel: def.recommendedLevel }) : def;
}

// The showcase profile fights the showcase boss of --hero; every other profile needs --boss.
function resolveBossId(profile, bossId, heroId, { difficulty, knobs }) {
  if (profile !== SHOWCASE_PROFILE) return bossId;
  if (!heroId) throw new Error('Profile variantShowcase needs --hero <id>');
  if (bossId) throw new Error('Profile variantShowcase picks its own boss; drop --boss');
  if (difficulty === DIFFICULTY_HARD) throw new Error('Profile variantShowcase is Normal only; drop --difficulty hard');
  for (const name of Object.keys(knobs)) {
    const [kind, knobHero] = name.split(':');
    if ((kind === 'vpower' || kind === 'vcd') && knobHero !== heroId) throw new Error(`Knob ${name} is for ${knobHero}, not --hero ${heroId}`);
  }
  const showcase = VARIANT_SHOWCASES[heroId];
  if (!showcase) throw new Error(`No variant showcase for ${heroId}`);
  return showcase.bossId;
}

function missesOf(result, targets) {
  return Object.entries(targets)
    .filter(([metric, band]) => bandDistance(result[metric], band) > 0)
    .map(([metric, band]) => ({ metric, actual: result[metric], band }));
}

const isBetter = (a, b, targets) => !b || a.miss < b.miss
  || (a.miss === b.miss && centreDistance(a.result, targets) < centreDistance(b.result, targets));

export function tune({
  bossId: givenBossId, heroId, difficulty = 'normal', profile, knobs, targets, runs = DEFAULT_RUNS,
  confirmRuns = DEFAULT_CONFIRM_RUNS, seed = DEFAULT_SEED, maxCandidates = DEFAULT_MAX_CANDIDATES,
  runSim = runProfile,
}) {
  assertBands(targets);
  const bossId = resolveBossId(profile, givenBossId, heroId, { difficulty, knobs });
  if (HARD_PROFILES.includes(profile) && difficulty !== DIFFICULTY_HARD) {
    throw new Error(`Profile ${profile} needs --difficulty hard (got ${difficulty})`);
  }
  const grid = product(knobs);
  if (grid.length > maxCandidates) throw new Error(`Grid has ${grid.length} candidates, over the limit of ${maxCandidates}`);
  const def = baseDef(bossId, difficulty);
  const run = (values, runCount) => {
    const { bossValues, simOptions } = splitKnobs(values);
    return assertMetrics(runSim(profile, {
      bossId, heroId, difficulty, values, runs: runCount, seed, bossDef: applyKnobs(def, bossValues), ...simOptions,
    }), targets);
  };
  const candidates = grid.map((values) => {
    const result = run(values, runs);
    return { values, result, miss: missOf(result, targets) };
  });
  const winner = candidates.reduce((best, c) => (isBetter(c, best, targets) ? c : best), null);
  const confirm = run(winner.values, confirmRuns);
  return { candidates, best: { values: winner.values, result: winner.result, confirm, misses: missesOf(confirm, targets) } };
}

function parseList(text) { return text.split(',').map(Number); }

export function parseArgs(argv) {
  const opts = { knobs: {}, targets: {} };
  for (let i = 0; i < argv.length; i += HALF) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (flag === '--knob' || flag === '--target') {
      const [name, rest] = value.split('=');
      if (flag === '--knob') opts.knobs[name] = parseList(rest);
      else opts.targets[name] = rest.split(':').map(Number);
    } else if (flag === '--boss') opts.bossId = value;
    else if (flag === '--difficulty') opts.difficulty = value;
    else if (flag === '--profile') opts.profile = value;
    else if (flag === '--runs') opts.runs = Number(value);
    else if (flag === '--hero') opts.heroId = value;
    else if (flag === '--confirm' || flag === '--confirm-runs') opts.confirmRuns = Number(value);
    else throw new Error(`Unknown option: ${flag}`);
  }
  return opts;
}

const fmt = (key, v) => (/Rate$|Gain$|VsDefault$/.test(key) ? `${(v * PERCENT).toFixed(0)}%` : v.toFixed(1));
const describe = (r) => Object.entries(r).filter(([, v]) => typeof v === 'number').map(([k, v]) => `${k} ${fmt(k, v)}`).join('  ');

export function formatReport(report) {
  const lines = report.candidates.map((c) => `  ${JSON.stringify(c.values)}  miss ${c.miss.toFixed(2)}  ${describe(c.result)}`);
  const { best } = report;
  lines.push(`BEST ${JSON.stringify(best.values)}  confirm: ${describe(best.confirm)}`);
  for (const m of best.misses) lines.push(`MISS ${m.metric} ${m.actual.toFixed(2)} (band ${m.band[0]}–${m.band[1]})`);
  return lines.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(`${formatReport(tune(parseArgs(process.argv.slice(2))))}\n`);
}
