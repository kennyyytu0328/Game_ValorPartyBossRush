import { HEROES } from '../data/heroes.js';
import { BOSSES } from '../data/bosses.js';

export const SAVE_VERSION = 1;
const START_LEVEL = 1;
const START_SKILL_LEVEL = 1;
const DEFAULT_SPEED = 1;

function newBossRecord() {
  return { cleared: false, stars: [false, false, false], lossStreak: 0, attempts: 0 };
}

function newHeroRecord(hero) {
  return { unlocked: hero.starter === true, skillLevels: [START_SKILL_LEVEL, START_SKILL_LEVEL] };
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
    features: { skillUpgrade: false },
    lastParty: null,
    settings: { speed: DEFAULT_SPEED, autoCast: false },
  };
}
