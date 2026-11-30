import { ROLE_ROW } from '../data/vocab.js';
import { BOSS_ID } from './constants.js';

function baseUnit(fields) {
  return {
    shield: null, statuses: [], cooldowns: [0, 0], skillLevels: [1, 1], stacks: 0, alive: true, ...fields,
  };
}

function createHero({ def, maxHp, atk, skillLevels = [1, 1] }) {
  const { base } = def;
  return baseUnit({
    id: def.id, def, side: 'hero', kind: 'hero', name: def.name, role: def.role, row: ROLE_ROW[def.role],
    maxHp, hp: maxHp, atk,
    mitigation: { physical: base.mitigation, magic: base.mitigation },
    attackInterval: base.attackInterval, attackTimer: base.attackInterval, damageType: base.damageType,
    skillLevels: [...skillLevels],
  });
}

// 小怪:完整的 Unit,def 為 boss.def.minions 裡的小怪定義
export function createMinion(def, id) {
  return baseUnit({
    id, def, side: 'enemy', kind: 'minion', name: def.name, role: null, row: 'front',
    maxHp: def.hp, hp: def.hp, atk: def.atk, mitigation: { physical: 0, magic: 0 },
    attackInterval: def.attackInterval, attackTimer: def.attackInterval, damageType: def.damageType,
  });
}

function createBossUnit(def) {
  const { base } = def;
  return baseUnit({
    id: BOSS_ID, def, side: 'enemy', kind: 'boss', name: def.name, role: null, row: 'front',
    maxHp: base.hp, hp: base.hp, atk: base.atk,
    mitigation: { physical: base.mitigation.physical, magic: base.mitigation.magic },
    attackInterval: base.attackInterval, attackTimer: base.attackInterval, damageType: base.damageType,
  });
}

function initialTimers(def) {
  const timers = {};
  for (const ability of def.abilities) {
    if (ability.trigger.type === 'interval') timers[ability.id] = ability.trigger.first;
  }
  return timers;
}

function initialLog() {
  return {
    abilityUses: [], deaths: [], minHeroHpRatio: 1, minionSeconds: 0,
    bossShieldsExpired: 0, bossShieldsBroken: 0, healingDone: 0,
  };
}

export function createBattle({ seed, heroes, boss }) {
  return {
    time: 0,
    seed,
    heroes: heroes.map(createHero),
    enemies: [createBossUnit(boss)],
    focusId: BOSS_ID,
    nextMinionId: 1,
    boss: {
      def: boss, phase: 1, timers: initialTimers(boss), firedThresholds: {},
      cast: null, shield: null, enrageStacks: 0,
    },
    log: initialLog(),
    outcome: null,
  };
}
