import { createBattle } from '../../src/engine/state.js';
import { step } from '../../src/engine/step.js';
import { TICK } from '../../src/engine/constants.js';
import { summarize } from '../../src/engine/result.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { evaluateStars } from '../../src/game/stars.js';
import { applyBattleResult } from '../../src/game/progression.js';
import { createNewSave } from '../../src/save/schema.js';
import { resolveBossDef } from '../../src/game/difficulty.js';
import { DIFFICULTY_NORMAL, DIFFICULTY_HARD } from '../../src/data/hard.js';
import { BOSSES, BOSS_BY_ID } from '../../src/data/bosses.js';
import { FORMATIONS, DEFAULT_FORMATION_ID } from '../../src/data/formations.js';
import { heroDefFor } from '../../src/data/heroes.js';
import { createPolicy } from './policies.mjs';

export const MAX_SIM_SECONDS = 600;
const SAVE_TIME = 0;
const ALL_STARS = 3;
const HALF = 2;

export const DEFAULT_PARTIES = {
  'stone-golem': ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'dawn-priest'],
  'spore-king': ['shield-knight', 'flame-swordsman', 'star-mage', 'shadow-blade', 'dawn-priest'],
  'goblin-chief': ['shield-knight', 'star-mage', 'shadow-blade', 'dawn-priest', 'frost-queen'],
  'lava-colossus': ['shield-knight', 'star-mage', 'frost-queen', 'shadow-blade', 'dawn-priest'],
  'flame-shaman': ['shield-knight', 'flame-swordsman', 'thunder-valkyrie', 'shadow-blade', 'starlight-bard'],
  'magma-dragon': ['shield-knight', 'thunder-valkyrie', 'storm-duelist', 'frost-queen', 'dawn-priest'],
  'frost-yeti': ['shield-knight', 'star-mage', 'frost-queen', 'starlight-bard', 'dawn-priest'],
  'ice-lich': ['glacier-paladin', 'thunder-valkyrie', 'storm-duelist', 'ember-gunner', 'starlight-bard'],
  'frost-wyrm': ['glacier-paladin', 'thunder-valkyrie', 'storm-duelist', 'ember-gunner', 'aurora-oracle'],
  'abyss-gargoyle': ['glacier-paladin', 'star-mage', 'frost-queen', 'starlight-bard', 'aurora-oracle'],
  'abyss-assassin': ['shield-knight', 'thunder-valkyrie', 'storm-duelist', 'moon-mystic', 'starlight-bard'],
  'void-mage': ['glacier-paladin', 'thunder-valkyrie', 'storm-duelist', 'curse-breaker', 'starlight-bard'],
  'temple-warden': ['glacier-paladin', 'thunder-valkyrie', 'storm-duelist', 'shadow-blade', 'starlight-bard'],
  'storm-hawk-knight': ['glacier-paladin', 'thunder-valkyrie', 'star-mage', 'frost-queen', 'aurora-oracle'],
  'fallen-angel': ['glacier-paladin', 'thunder-valkyrie', 'storm-duelist', 'curse-breaker', 'starlight-bard'],
  'coral-crab': ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'star-mage', 'frost-queen'],
  'abyss-siren': ['glacier-paladin', 'frost-queen', 'storm-duelist', 'curse-breaker', 'starlight-bard'],
  'abyss-leviathan': ['glacier-paladin', 'dawn-priest', 'thunder-valkyrie', 'storm-duelist', 'shadow-blade'],
  'bog-crocodile': ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'star-mage', 'frost-queen'],
  'sticky-slime': ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'shadow-blade', 'star-mage'],
  'plague-matron': ['shield-knight', 'dawn-priest', 'star-mage', 'storm-duelist', 'thunder-valkyrie'],
};

// 一路打到這隻王時已經解鎖的守護連攜(前面的王首通給的)
export function combosUnlockedBefore(bossId) {
  const index = BOSSES.findIndex((b) => b.id === bossId);
  return BOSSES.slice(0, Math.max(0, index)).flatMap((b) => b.rewards.unlockCombos ?? []);
}

function buildSave({ level, partyIds, skillLevels, unlockedCombos, bossId, difficulty, valorStrike, skillVariants }) {
  const base = createNewSave(SAVE_TIME);
  // Hard 要這隻王的一般難度已通關才會生效
  const bosses = difficulty === DIFFICULTY_HARD
    ? { ...base.bosses, [bossId]: { ...base.bosses[bossId], cleared: true } } : base.bosses;
  const heroes = { ...base.heroes };
  for (const id of partyIds) heroes[id] = { unlocked: true, skillLevels: [...skillLevels], useVariant: skillVariants.includes(id) };
  const features = { ...base.features, valorStrike, skillVariants: skillVariants.length > 0 };
  return { ...base, features, bosses, teamLevel: level, heroes, unlockedFormations: FORMATIONS.map((f) => f.id), unlockedCombos: [...unlockedCombos] };
}

// A variant hero def with this battle's own variant skill; built like heroDefFor does and never stored.
function withVariantSkill(config, skillVariants, variantDefs) {
  const heroes = config.heroes.map((entry) => {
    const skill = variantDefs[entry.def.id];
    if (!skill || !skillVariants.includes(entry.def.id)) return entry;
    const def = Object.defineProperties({}, Object.getOwnPropertyDescriptors(heroDefFor(entry.def.id, true)));
    def.skills = [skill, entry.def.skills[1]];
    return { ...entry, def };
  });
  return { ...config, heroes };
}

export function simulateBattle({
  bossId, bossDef = null, partyIds, level, skillLevels = [1, 1], inspireStacks = 0, policy, seed, formation = {},
  unlockedCombos = combosUnlockedBefore(bossId), difficulty = DIFFICULTY_NORMAL,
  valorStrike = false, valorMax, skillVariants = [], variantDefs = {},
}) {
  const save = buildSave({ level, partyIds, skillLevels, unlockedCombos, bossId, difficulty, valorStrike, skillVariants });
  const formationId = formation.start ?? DEFAULT_FORMATION_ID;
  const built = buildBattleConfig({ save, bossId, partyIds, inspireStacks, seed, formationId, difficulty });
  const config = withVariantSkill(built, skillVariants, variantDefs);
  // bossDef 只覆寫這一場的魔王資料(敏感度測試用),不碰共用的 BOSS_BY_ID
  const withValorMax = valorMax === undefined ? config : { ...config, valor: { ...config.valor, max: valorMax } };
  let state = createBattle(bossDef ? { ...withValorMax, boss: bossDef } : withValorMax);
  const decide = createPolicy({ ...policy, seed, afterTransform: formation.afterTransform });
  while (state.outcome === null && state.time < MAX_SIM_SECONDS) {
    state = step(state, TICK, decide(state)).state;
  }
  const result = summarize(state);
  return state.outcome === null ? { ...result, outcome: 'lose' } : result;
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function simulateMany({ runs, seed = 1, ...options }) {
  const { difficulty = DIFFICULTY_NORMAL, level } = options;
  const bossDef = options.bossDef ?? (difficulty === DIFFICULTY_HARD
    ? resolveBossDef(BOSS_BY_ID[options.bossId], { difficulty, teamLevel: level })
    : BOSS_BY_ID[options.bossId]);
  const wins = [];
  let threeStars = 0;
  let valorFills = 0;
  let earlyWins = 0;
  for (let i = 0; i < runs; i += 1) {
    const result = simulateBattle({ ...options, seed: seed + i });
    const fullAt = result.log?.valorFullAt;
    if (fullAt !== undefined) valorFills += 1;
    if (result.outcome !== 'win') continue;
    wins.push(result.duration);
    if (fullAt !== undefined && fullAt <= result.duration / HALF) earlyWins += 1;
    if (evaluateStars(result, bossDef).filter(Boolean).length === ALL_STARS) threeStars += 1;
  }
  return {
    winRate: wins.length / runs,
    medianWinDuration: median(wins),
    threeStarRate: threeStars / runs,
    valorFillRate: valorFills / runs,
    valorEarlyRate: wins.length === 0 ? 0 : earlyWins / wins.length,
  };
}

export function expectedLevelOnArrival(bossIndex, attemptsPerBoss = 3) {
  let save = createNewSave(SAVE_TIME);
  for (const boss of BOSSES.slice(0, bossIndex)) {
    const partyIds = DEFAULT_PARTIES[boss.id];
    const lose = { bossId: boss.id, outcome: 'lose', partyIds, log: {} };
    for (let i = 1; i < attemptsPerBoss; i += 1) {
      save = applyBattleResult(save, boss, lose, [false, false, false], SAVE_TIME).save;
    }
    const win = { bossId: boss.id, outcome: 'win', partyIds, log: {} };
    save = applyBattleResult(save, boss, win, [true, false, false], SAVE_TIME).save;
  }
  return save.teamLevel;
}
