import { BOSSES } from '../src/data/bosses.js';
import { POLICIES } from './sim/policies.mjs';
import { FORMATIONS } from '../src/data/formations.js';
import { simulateMany, DEFAULT_PARTIES, expectedLevelOnArrival } from './sim/runner.mjs';
import { resolveBossDef } from '../src/game/difficulty.js';
import { DIFFICULTY_HARD } from '../src/data/hard.js';
import { simulateHard, HARD_PARTIES, bestSwitch } from './sim/hard.mjs';

const DEFAULT_RUNS = 200;
const PERCENT = 100;
const SIM_SEED = 1;
const COACHED = { respondChance: 1, reactionDelay: 1.5, focusDelay: 1.5 };
const INSPIRE_ROWS = [1, 2, 3];
const FORMATION_FIRST_CHAPTER = 5;
const SWITCH_ROWS = [['assault', 'iron-wall'], ['assault', 'renewal']];

function parseRuns(argv) {
  const at = argv.indexOf('--runs');
  const value = at >= 0 ? Number(argv[at + 1]) : DEFAULT_RUNS;
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_RUNS;
}

const pct = (v) => `${(v * PERCENT).toFixed(0)}%`.padStart(4);
const secs = (v) => `${v.toFixed(0)}s`.padStart(5);

function line(label, r) {
  return `  ${label.padEnd(20)} 勝率 ${pct(r.winRate)}  勝場中位數 ${secs(r.medianWinDuration)}  三星率 ${pct(r.threeStarRate)}`;
}

function reportFormations(boss, base) {
  const policy = POLICIES.average;
  for (const f of FORMATIONS) console.log(line(`average+${f.id}`, simulateMany({ ...base, policy, formation: { start: f.id } })));
  if (!boss.phases) return;
  for (const [start, afterTransform] of SWITCH_ROWS) {
    console.log(line(`${start}→${afterTransform}`, simulateMany({ ...base, policy, formation: { start, afterTransform } })));
  }
}

function reportBoss(boss, index, runs) {
  const base = { runs, seed: SIM_SEED, bossId: boss.id, partyIds: DEFAULT_PARTIES[boss.id], level: boss.recommendedLevel };
  console.log(`\n${boss.stage} ${boss.name}  建議等級 ${boss.recommendedLevel} / 預期抵達等級 ${expectedLevelOnArrival(index, 3)}`);
  for (const [name, policy] of Object.entries(POLICIES)) {
    console.log(line(name, simulateMany({ ...base, policy })));
  }
  if (Object.keys(boss.minions).length > 0) {
    console.log(line('average(不點小怪)', simulateMany({ ...base, policy: { ...POLICIES.average, neverFocus: true } })));
  }
  if (boss.chapter >= FORMATION_FIRST_CHAPTER) reportFormations(boss, base);
  const hinted = { ...POLICIES.beginner, ...COACHED };
  for (const stacks of INSPIRE_ROWS) {
    console.log(line(`beginner+提醒+鼓舞${stacks}`, simulateMany({ ...base, policy: hinted, inspireStacks: stacks })));
  }
}

const HARD_LEVELS = [30, 70];

const hasHardPhases = (boss) => Boolean(resolveBossDef(boss, { difficulty: DIFFICULTY_HARD, teamLevel: boss.recommendedLevel }).phases);

function reportHardBoss(boss, runs) {
  const base = { bossId: boss.id, runs, seed: SIM_SEED };
  console.log(`\n${boss.stage} ${boss.name}  建議等級 ${boss.recommendedLevel}`);
  HARD_PARTIES[boss.id].forEach((partyIds, i) => {
    console.log(line(`veteran 隊伍${i + 1}`, simulateHard({ ...base, profile: 'veteran', partyIds })));
  });
  for (const f of FORMATIONS) {
    console.log(line(`veteran ${f.id}`, simulateHard({ ...base, profile: 'veteran', formation: { start: f.id } })));
  }
  if (hasHardPhases(boss)) {
    const best = bestSwitch(boss.id, runs, SIM_SEED);
    console.log(line(`${best.formation.start}→${best.formation.afterTransform}`, best));
  }
  console.log(line('arrival', simulateHard({ ...base, profile: 'arrival' })));
  console.log(line('returning', simulateHard({ ...base, profile: 'returning' })));
  for (const level of HARD_LEVELS) console.log(line(`veteran 等級${level}`, simulateHard({ ...base, profile: 'veteran', level })));
}

const argv = process.argv.slice(2);
const runs = parseRuns(argv);
if (argv.includes('--hard')) {
  console.log(`困難模式模擬(每格 ${runs} 場)`);
  BOSSES.forEach((boss) => reportHardBoss(boss, runs));
} else {
  console.log(`平衡模擬(每格 ${runs} 場)`);
  BOSSES.forEach((boss, index) => reportBoss(boss, index, runs));
}
