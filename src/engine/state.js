import { ROLE_ROW } from '../data/vocab.js';
import { DEFAULT_FORMATION_ID } from '../data/formations.js';
import { BOSS_ID } from './constants.js';
import { newSegment } from './formation.js';
import { createValorState } from './valor.js';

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
    skillLevels: [...skillLevels], skillVariant: def.variantActive === true,
  });
}

// 小怪:完整的 Unit,def 為 boss.def.minions 裡的小怪定義;minionId 是它在 minions 表裡的鍵(畫面用它查名字)
export function createMinion(def, id, minionId) {
  return baseUnit({
    ...(minionId ? { minionId } : {}),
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

function emptyHeroStat() {
  return {
    damage: 0,
    maxHit: 0,
    maxCrit: 0,
    crits: 0,
    healing: 0,
    shielding: 0,
    damageTaken: 0,
    interrupts: 0,
    cleanses: 0,
    combos: 0,
    kills: 0,
    deaths: 0,
  };
}

function initialLog(heroList, formationId) {
  const heroStats = {};
  for (const h of heroList) heroStats[h.id] = emptyHeroStat();
  return {
    abilityUses: [], comboUses: [], deaths: [], minHeroHpRatio: 1, minionSeconds: 0,
    bossShieldsExpired: 0, bossShieldsBroken: 0, healingDone: 0,
    statusExpiries: {},
    statusSpreads: {},
    plaguePeak: 0,
    plagueAnswers: 0,
    statusRecords: [],
    heroStats,
    formation: [newSegment(formationId, 0)],
    phaseTimes: {},
  };
}

export function createBattle({
  seed, heroes, boss, formationId = DEFAULT_FORMATION_ID, unlockedCombos = [], valor = null,
}) {
  const heroUnits = heroes.map(createHero);
  return {
    time: 0,
    seed,
    heroes: heroUnits,
    enemies: [createBossUnit(boss)],
    focusId: BOSS_ID,
    nextMinionId: 1,
    boss: {
      def: boss, phase: 1, timers: initialTimers(boss), firedThresholds: {},
      cast: null, shield: null, enrageStacks: 0,
    },
    comboPrep: null,
    valor: createValorState(valor),
    log: initialLog(heroUnits, formationId),
    formationId,
    formationSwitched: false,
    unlockedCombos: [...unlockedCombos],
    outcome: null,
  };
}
