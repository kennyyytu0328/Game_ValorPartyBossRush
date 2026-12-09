import { BOSSES } from '../src/data/bosses.js';
import { POLICIES } from './sim/policies.mjs';
import { FORMATIONS } from '../src/data/formations.js';
import { simulateMany, DEFAULT_PARTIES, expectedLevelOnArrival } from './sim/runner.mjs';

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

const runs = parseRuns(process.argv.slice(2));
console.log(`平衡模擬(每格 ${runs} 場)`);
BOSSES.forEach((boss, index) => reportBoss(boss, index, runs));
