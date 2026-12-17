import { CHAPTER_LEVEL_CAPS, GROWTH_PER_LEVEL } from '../data/progression.js';
import {
  DIFFICULTY_HARD, DIFFICULTY_NORMAL, HARD_BOSSES, HARD_DEFAULTS, HARD_MIN_ATTACK_INTERVAL,
} from '../data/hard.js';
import { hydrateHardText } from '../i18n/boss-text.js';

const MIN_LEVEL = 1;
const MAX_LEVEL = Math.max(...CHAPTER_LEVEL_CAPS);
const COOLDOWN_DECIMALS = 100;

const hardCache = new Map();

export function normalizeDifficulty(value) {
  return value === DIFFICULTY_HARD ? DIFFICULTY_HARD : DIFFICULTY_NORMAL;
}

export const isHard = (difficulty) => difficulty === DIFFICULTY_HARD;

// The difficulty a resolved definition was built for (Normal definitions carry none).
export const defDifficulty = (def) => def?.difficulty ?? DIFFICULTY_NORMAL;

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

const floorInterval = (value) => Math.max(HARD_MIN_ATTACK_INTERVAL, value);

function scalePhaseEntry(stats, rules) {
  const out = { ...stats };
  if (typeof stats.attackInterval === 'number') {
    out.attackInterval = floorInterval(stats.attackInterval * rules.attackIntervalMult);
  }
  if (stats.abilities) {
    out.abilities = {};
    for (const [id, entry] of Object.entries(stats.abilities)) {
      out.abilities[id] = { ...entry, ...scaleCooldowns(entry, rules.cooldownMult) };
    }
  }
  return out;
}

function scalePhaseStats(phaseStats, rules) {
  const out = {};
  for (const [phase, stats] of Object.entries(phaseStats)) out[phase] = scalePhaseEntry(stats, rules);
  return out;
}

function mergeAbilityTables(base, row) {
  const out = { ...base };
  for (const [id, entry] of Object.entries(row)) out[id] = { ...base[id], ...entry };
  return out;
}

// Row fields win per phase key; ability override tables merge by ability id. A row's own
// attackInterval is used as given (the floor still applies).
function mergePhaseStats(scaledBase, rowStats) {
  const out = { ...scaledBase };
  for (const [phase, rowEntry] of Object.entries(rowStats ?? {})) {
    const prev = out[phase] ?? {};
    const merged = { ...prev, ...rowEntry };
    if (prev.abilities || rowEntry.abilities) merged.abilities = mergeAbilityTables(prev.abilities ?? {}, rowEntry.abilities ?? {});
    if (typeof merged.attackInterval === 'number') merged.attackInterval = floorInterval(merged.attackInterval);
    out[phase] = merged;
  }
  return out;
}

function scaleBase(base, rules, scale) {
  return {
    ...base,
    hp: Math.round(base.hp * scale * rules.hpMult),
    atk: Math.round(base.atk * scale * rules.atkMult),
    attackInterval: floorInterval(base.attackInterval * rules.attackIntervalMult),
  };
}

function scaleMinions(minions, rules, scale) {
  const out = {};
  for (const [id, minion] of Object.entries(minions ?? {})) {
    out[id] = copyWith(minion, {
      hp: Math.round(minion.hp * scale * (rules.minionHpMult ?? rules.hpMult)),
      atk: Math.round(minion.atk * scale * (rules.minionAtkMult ?? rules.atkMult)),
    });
  }
  return out;
}

// A boss that gains phases from the row: its own abilities stay active in every phase.
function phaseSpan(count) {
  return Array.from({ length: count }, (_, i) => i + 1);
}

function baseAbilities(bossDef, rules, gainedPhases) {
  return bossDef.abilities.map((ability) => {
    const scaled = scaleAbility(ability, rules.cooldownMult);
    if (!gainedPhases || ability.phase !== undefined) return scaled;
    return copyWith(scaled, { phase: phaseSpan(gainedPhases.length) });
  });
}

function phaseOverrides(bossDef, rules) {
  const overrides = {};
  const gained = !bossDef.phases && Array.isArray(rules.phases) ? rules.phases : null;
  if (gained) overrides.phases = [...gained];
  const scaled = bossDef.phaseStats ? scalePhaseStats(bossDef.phaseStats, rules) : {};
  if (bossDef.phaseStats || rules.phaseStats) overrides.phaseStats = mergePhaseStats(scaled, rules.phaseStats);
  if (bossDef.phaseHints || rules.phaseHints) overrides.phaseHints = copyWith(bossDef.phaseHints ?? {}, rules.phaseHints);
  return { overrides, gained };
}

export function buildHardDef(bossDef, config, teamLevel) {
  const rules = { ...HARD_DEFAULTS, ...config };
  const scaledLevel = clampLevel(teamLevel);
  const scale = levelScale(scaledLevel, bossDef.recommendedLevel);
  const { overrides, gained } = phaseOverrides(bossDef, rules);
  const extras = (rules.abilities ?? []).map((ability) => scaleAbility(ability, rules.cooldownMult));
  Object.assign(overrides, {
    base: scaleBase(bossDef.base, rules, scale),
    abilities: [...baseAbilities(bossDef, rules, gained), ...extras],
    minions: scaleMinions(bossDef.minions, rules, scale),
    info: copyWith(bossDef.info),
    star3: copyWith(bossDef.star3),
    difficulty: DIFFICULTY_HARD,
    scaledLevel,
  });
  return hydrateHardText(copyWith(bossDef, overrides));
}

export function resolveBossDef(bossDef, { difficulty = DIFFICULTY_NORMAL, teamLevel = 1 } = {}) {
  if (normalizeDifficulty(difficulty) !== DIFFICULTY_HARD) return bossDef;
  const level = clampLevel(teamLevel);
  const key = `${bossDef.id}|${level}`;
  if (!hardCache.has(key)) hardCache.set(key, buildHardDef(bossDef, HARD_BOSSES[bossDef.id] ?? {}, level));
  return hardCache.get(key);
}
