import { CHAPTER_LEVEL_CAPS, GROWTH_PER_LEVEL } from '../data/progression.js';
import {
  DIFFICULTY_HARD, DIFFICULTY_NORMAL, HARD_BOSSES, HARD_DEFAULTS, HARD_MIN_ATTACK_INTERVAL,
} from '../data/hard.js';

const MIN_LEVEL = 1;
const MAX_LEVEL = Math.max(...CHAPTER_LEVEL_CAPS);
const COOLDOWN_DECIMALS = 100;

const hardCache = new Map();

export function normalizeDifficulty(value) {
  return value === DIFFICULTY_HARD ? DIFFICULTY_HARD : DIFFICULTY_NORMAL;
}

function clampLevel(level) {
  if (!Number.isInteger(level)) return MIN_LEVEL;
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level));
}

export function levelScale(teamLevel, recommendedLevel) {
  const growth = (level) => 1 + GROWTH_PER_LEVEL * (level - 1);
  return Math.max(1, growth(teamLevel) / growth(recommendedLevel));
}

// Shallow copy that keeps text getters alive, then sets plain-value overrides.
function copyWith(src, overrides = {}) {
  const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(src));
  for (const [key, value] of Object.entries(overrides)) {
    Object.defineProperty(copy, key, { value, enumerable: true, writable: true, configurable: true });
  }
  return copy;
}

const roundCooldown = (value) => Math.round(value * COOLDOWN_DECIMALS) / COOLDOWN_DECIMALS;

function scaleCooldowns(entry, mult) {
  const out = {};
  for (const key of ['every', 'first']) {
    if (typeof entry[key] === 'number') out[key] = roundCooldown(entry[key] * mult);
  }
  return out;
}

function scaleAbility(ability, mult) {
  if (ability.trigger?.type !== 'interval') return copyWith(ability);
  return copyWith(ability, { trigger: { ...ability.trigger, ...scaleCooldowns(ability.trigger, mult) } });
}

function scalePhaseStats(phaseStats, mult) {
  const out = {};
  for (const [phase, stats] of Object.entries(phaseStats)) {
    if (!stats.abilities) { out[phase] = stats; continue; }
    const abilities = {};
    for (const [id, entry] of Object.entries(stats.abilities)) {
      abilities[id] = { ...entry, ...scaleCooldowns(entry, mult) };
    }
    out[phase] = { ...stats, abilities };
  }
  return out;
}

function scaleBase(base, rules, scale) {
  const interval = base.attackInterval * rules.attackIntervalMult;
  return {
    ...base,
    hp: Math.round(base.hp * scale * rules.hpMult),
    atk: Math.round(base.atk * scale * rules.atkMult),
    attackInterval: Math.max(Math.min(base.attackInterval, HARD_MIN_ATTACK_INTERVAL), interval),
  };
}

function scaleMinions(minions, rules, scale) {
  const out = {};
  for (const [id, minion] of Object.entries(minions ?? {})) {
    out[id] = copyWith(minion, {
      hp: Math.round(minion.hp * scale * rules.hpMult),
      atk: Math.round(minion.atk * scale * rules.atkMult),
    });
  }
  return out;
}

export function buildHardDef(bossDef, config, teamLevel) {
  const rules = { ...HARD_DEFAULTS, ...config };
  const scaledLevel = clampLevel(teamLevel);
  const scale = levelScale(scaledLevel, bossDef.recommendedLevel);
  const overrides = {
    base: scaleBase(bossDef.base, rules, scale),
    abilities: bossDef.abilities.map((ability) => scaleAbility(ability, rules.cooldownMult)),
    minions: scaleMinions(bossDef.minions, rules, scale),
    info: copyWith(bossDef.info),
    star3: copyWith(bossDef.star3),
    difficulty: DIFFICULTY_HARD,
    scaledLevel,
  };
  if (bossDef.phaseStats) overrides.phaseStats = scalePhaseStats(bossDef.phaseStats, rules.cooldownMult);
  return copyWith(bossDef, overrides);
}

export function resolveBossDef(bossDef, { difficulty = DIFFICULTY_NORMAL, teamLevel = 1 } = {}) {
  if (normalizeDifficulty(difficulty) !== DIFFICULTY_HARD) return bossDef;
  const level = clampLevel(teamLevel);
  const key = `${bossDef.id}|${level}`;
  if (!hardCache.has(key)) hardCache.set(key, buildHardDef(bossDef, HARD_BOSSES[bossDef.id] ?? {}, level));
  return hardCache.get(key);
}
