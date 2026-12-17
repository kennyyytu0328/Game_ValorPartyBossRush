import { FEATURE_IDS } from '../data/vocab.js';
import { HEROES, VARIANT_HERO_IDS } from '../data/heroes.js';
import { BOSSES } from '../data/bosses.js';
import { CHAPTER_LEVEL_CAPS, SKILL_MAX_LEVEL } from '../data/progression.js';
import { xpToNext } from '../game/progression.js';
import { PARTY_SIZE } from '../game/party.js';
import { FORMATION_BY_ID, DEFAULT_FORMATION_ID } from '../data/formations.js';
import { COMBO_BY_ID } from '../data/combos.js';

export const SAVE_VERSION = 1;
const START_LEVEL = 1;
const START_SKILL_LEVEL = 1;
const DEFAULT_SPEED = 1;
const ALLOWED_SPEEDS = [1, 1.5];
export const SOUND_LEVELS = [0, 1, 2, 3];
export const STRONG_FX_MODES = ['auto', 'on', 'off'];
const DEFAULT_SOUND = 2;
const DEFAULT_STRONG_FX = 'auto';
const MAX_SKILL_POINTS = 999;
const MAX_COUNTER = 9999;
const STAR_COUNT = 3;
const MIN_COUNT = 0;

function newHardRecord() {
  return { cleared: false, stars: [false, false, false], attempts: 0 };
}

function newBossRecord() {
  return { cleared: false, stars: [false, false, false], lossStreak: 0, attempts: 0, hard: newHardRecord() };
}

function newHeroRecord(hero) {
  return { unlocked: hero.starter === true, skillLevels: [START_SKILL_LEVEL, START_SKILL_LEVEL], useVariant: false };
}

export function createNewSave(now) {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    lastExportAt: null,
    dirtySinceExport: false,
    teamLevel: START_LEVEL,
    xp: 0,
    skillPoints: 0,
    heroes: Object.fromEntries(HEROES.map((hero) => [hero.id, newHeroRecord(hero)])),
    bosses: Object.fromEntries(BOSSES.map((boss) => [boss.id, newBossRecord()])),
    features: Object.fromEntries(FEATURE_IDS.map((id) => [id, false])),
    lastParty: null,
    unlockedFormations: [],
    lastFormation: DEFAULT_FORMATION_ID,
    unlockedCombos: [],
    settings: { speed: DEFAULT_SPEED, autoCast: false, sound: DEFAULT_SOUND, music: DEFAULT_SOUND, strongFx: DEFAULT_STRONG_FX },
  };
}

const has = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function isPlainObject(value) {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function field(obj, key) {
  return isPlainObject(obj) && has(obj, key) ? obj[key] : undefined;
}

function clampInt(value, min, max, fallback) {
  if (!Number.isInteger(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function timeOr(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function boolOr(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

function sanitizeHero(raw, base, heroId) {
  const rawLevels = field(raw, 'skillLevels');
  const skillLevels = base.skillLevels.map((fallback, i) => (
    Array.isArray(rawLevels) ? clampInt(rawLevels[i], START_SKILL_LEVEL, SKILL_MAX_LEVEL, fallback) : fallback
  ));
  const useVariant = field(raw, 'useVariant') === true && VARIANT_HERO_IDS.includes(heroId);
  return { unlocked: base.unlocked || field(raw, 'unlocked') === true, skillLevels, useVariant };
}

function sanitizeStars(rawStars, fallback) {
  const valid = Array.isArray(rawStars) && rawStars.length === STAR_COUNT
    && rawStars.every((star) => typeof star === 'boolean');
  return valid ? [rawStars[0], rawStars[1], rawStars[2]] : [...fallback];
}

function sanitizeHard(raw, base) {
  return {
    cleared: boolOr(field(raw, 'cleared'), base.cleared),
    stars: sanitizeStars(field(raw, 'stars'), base.stars),
    attempts: clampInt(field(raw, 'attempts'), MIN_COUNT, MAX_COUNTER, base.attempts),
  };
}

function sanitizeBoss(raw, base) {
  return {
    cleared: boolOr(field(raw, 'cleared'), base.cleared),
    stars: sanitizeStars(field(raw, 'stars'), base.stars),
    lossStreak: clampInt(field(raw, 'lossStreak'), MIN_COUNT, MAX_COUNTER, base.lossStreak),
    attempts: clampInt(field(raw, 'attempts'), MIN_COUNT, MAX_COUNTER, base.attempts),
    hard: sanitizeHard(field(raw, 'hard'), base.hard),
  };
}

function sanitizeRecords(rawMap, baseMap, sanitizeOne) {
  const out = {};
  for (const id of Object.keys(baseMap)) {
    out[id] = sanitizeOne(field(rawMap, id), baseMap[id], id);
  }
  return out;
}

function sanitizeParty(raw, heroIds) {
  if (!Array.isArray(raw) || raw.length !== PARTY_SIZE) return null;
  const known = raw.every((id) => typeof id === 'string' && heroIds.includes(id));
  return known && new Set(raw).size === PARTY_SIZE ? [...raw] : null;
}

function sanitizeUnlockedFormations(raw) {
  if (!Array.isArray(raw)) return [];
  const known = raw.filter((id) => typeof id === 'string' && id !== DEFAULT_FORMATION_ID && FORMATION_BY_ID[id] !== undefined);
  return [...new Set(known)];
}

function sanitizeUnlockedCombos(raw) {
  if (!Array.isArray(raw)) return [];
  const known = raw.filter((id) => typeof id === 'string' && has(COMBO_BY_ID, id) && COMBO_BY_ID[id].requiresUnlock === true);
  return [...new Set(known)];
}

const union = (list, extra) => [...new Set([...list, ...extra])];

// 依通關紀錄補回首通獎勵(英雄、功能、陣形、守護連攜)。只加不減;回傳新物件
export function rederiveUnlocks(save) {
  const heroes = { ...save.heroes };
  const features = { ...save.features };
  let unlockedFormations = [...(save.unlockedFormations ?? [])];
  let unlockedCombos = [...(save.unlockedCombos ?? [])];
  for (const boss of BOSSES) {
    if (!save.bosses[boss.id]?.cleared) continue;
    const { unlockHero, unlockFeature, unlockFormations = [], unlockCombos = [] } = boss.rewards;
    if (unlockHero && heroes[unlockHero]) heroes[unlockHero] = { ...heroes[unlockHero], unlocked: true };
    if (unlockFeature) features[unlockFeature] = true;
    unlockedFormations = union(unlockedFormations, unlockFormations);
    unlockedCombos = union(unlockedCombos, unlockCombos);
  }
  return { ...save, heroes, features, unlockedFormations, unlockedCombos };
}

function sanitizeLastFormation(raw, unlocked) {
  return typeof raw === 'string' && unlocked.includes(raw) ? raw : DEFAULT_FORMATION_ID;
}

function sanitizeSettings(raw, base) {
  const speed = field(raw, 'speed');
  const rawSound = field(raw, 'sound');
  const music = field(raw, 'music');
  const strongFx = field(raw, 'strongFx');
  const sound = SOUND_LEVELS.includes(rawSound) ? rawSound : base.sound;
  return {
    speed: ALLOWED_SPEEDS.includes(speed) ? speed : base.speed,
    autoCast: boolOr(field(raw, 'autoCast'), base.autoCast),
    sound,
    // 舊存檔沒有音樂音量:跟著音效走,把聲音關掉的玩家不會突然聽到音樂
    music: SOUND_LEVELS.includes(music) ? music : sound,
    strongFx: STRONG_FX_MODES.includes(strongFx) ? strongFx : base.strongFx,
  };
}

export function sanitizeSave(raw, now) {
  if (!isPlainObject(raw) || typeof field(raw, 'version') !== 'number') return { ok: false, reason: 'invalid' };
  if (raw.version > SAVE_VERSION) return { ok: false, reason: 'version' };
  const base = createNewSave(now);
  const maxLevel = Math.max(...CHAPTER_LEVEL_CAPS);
  const teamLevel = clampInt(field(raw, 'teamLevel'), START_LEVEL, maxLevel, base.teamLevel);
  const unlockedFormations = sanitizeUnlockedFormations(field(raw, 'unlockedFormations'));
  const save = {
    version: SAVE_VERSION,
    createdAt: timeOr(field(raw, 'createdAt'), now),
    updatedAt: timeOr(field(raw, 'updatedAt'), now),
    lastExportAt: timeOr(field(raw, 'lastExportAt'), null),
    dirtySinceExport: boolOr(field(raw, 'dirtySinceExport'), base.dirtySinceExport),
    teamLevel,
    xp: clampInt(field(raw, 'xp'), 0, xpToNext(teamLevel) - 1, base.xp),
    skillPoints: clampInt(field(raw, 'skillPoints'), 0, MAX_SKILL_POINTS, base.skillPoints),
    heroes: sanitizeRecords(field(raw, 'heroes'), base.heroes, sanitizeHero),
    bosses: sanitizeRecords(field(raw, 'bosses'), base.bosses, sanitizeBoss),
    features: Object.fromEntries(FEATURE_IDS.map((id) => [id, boolOr(field(field(raw, 'features'), id), base.features[id])])),
    lastParty: sanitizeParty(field(raw, 'lastParty'), Object.keys(base.heroes)),
    unlockedFormations,
    lastFormation: sanitizeLastFormation(field(raw, 'lastFormation'), unlockedFormations),
    unlockedCombos: sanitizeUnlockedCombos(field(raw, 'unlockedCombos')),
    settings: sanitizeSettings(field(raw, 'settings'), base.settings),
  };
  return { ok: true, save: rederiveUnlocks(save) };
}
