import { TICK } from '../src/engine/constants.js';
import { createBattle } from '../src/engine/state.js';
import { step } from '../src/engine/step.js';

const UPGRADES = [{ powerScale: 1.15 }, { powerScale: 1.3 }];
const TIME_DECIMALS = 10;

function skillDef(overrides) {
  return {
    name: '測試招式', desc: '測試用', cooldown: 8, target: 'focus', auto: false, responds: [],
    effects: [{ type: 'damage', power: 2 }], upgrades: UPGRADES.map((u) => ({ ...u })), ...overrides,
  };
}

export function heroDef(overrides = {}) {
  const { base, ...rest } = overrides;
  return {
    id: 'hero', name: '測試英雄', role: 'fighter', gender: 'm', starter: true,
    base: { hp: 1000, atk: 50, mitigation: 0, attackInterval: 2, damageType: 'physical', ...base },
    passive: { type: 'none' },
    skills: [
      skillDef({ cooldown: 8, effects: [{ type: 'damage', power: 2 }] }),
      skillDef({ cooldown: 20, effects: [{ type: 'damage', power: 4 }] }),
    ],
    ...rest,
  };
}

export function bossDef(overrides = {}) {
  const { base, ...rest } = overrides;
  return {
    id: 'test-boss', name: '測試魔王', stage: '1-1', chapter: 1, chapterBoss: false, recommendedLevel: 1,
    base: {
      hp: 10000, atk: 100, attackInterval: 2.5, mitigation: { physical: 0, magic: 0 }, damageType: 'physical', ...base,
    },
    info: { traits: ['測試特性'], recommendedRoles: [], required: [], tips: ['測試提示'] },
    abilities: [],
    minions: {},
    star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.5, label: '全隊血量保持一半以上' },
    rewards: { xp: 10, skillPoints: 1 },
    ...rest,
  };
}

export function battle({ heroes = [heroDef()], boss = bossDef(), seed = 1 } = {}) {
  return createBattle({
    seed,
    heroes: heroes.map((def) => ({ def, maxHp: def.base.hp, atk: def.base.atk, skillLevels: [1, 1] })),
    boss,
  });
}

function roundTime(time) {
  return Math.round(time * TIME_DECIMALS) / TIME_DECIMALS;
}

function commandsFor(commandsAt, time) {
  const now = roundTime(time);
  const out = [];
  for (const [key, list] of Object.entries(commandsAt)) {
    if (roundTime(Number(key)) === now) out.push(...list);
  }
  return out;
}

export function run(state, seconds, commandsAt = {}) {
  let current = state;
  const events = [];
  const ticks = Math.round(seconds / TICK);
  for (let i = 0; i < ticks; i += 1) {
    const result = step(current, TICK, commandsFor(commandsAt, current.time));
    current = result.state;
    events.push(...result.events);
  }
  return { state: current, events };
}

export function deepFreeze(obj) {
  if (obj === null || typeof obj !== 'object' || Object.isFrozen(obj)) return obj;
  Object.freeze(obj);
  for (const value of Object.values(obj)) deepFreeze(value);
  return obj;
}
