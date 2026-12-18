import {
  AUTO_ATTACK_POWER, BOSS_ID, TIMER_EPSILON, TIME_PRECISION,
} from './constants.js';
import { tickBoss } from './boss.js';
import { trackCleanseReadiness } from './status-log.js';
import { tickBossShield } from './boss-shield.js';
import { dealDamage } from './damage.js';
import { NEUTRAL, applySetFormation, formationMods, recordFormation } from './formation.js';
import { attackSpeed, onHeroAttack } from './passives.js';
import {
  cancelComboPrep, castCombo, castSkill, prepCombo, tickComboPrep, tickCooldowns,
} from './skills.js';
import { tickPlague } from './plague.js';
import { isSealed, tickStatuses } from './statuses.js';
import {
  cancelValor, gainValor, prepValor, strikeValor, tickValorPrep,
} from './valor.js';
import {
  findUnit, getBossTarget, getFocus, getMinionTarget,
} from './targeting.js';

function copyUnit(unit) {
  return {
    ...unit,
    mitigation: { ...unit.mitigation },
    shield: unit.shield ? { ...unit.shield } : null,
    statuses: unit.statuses.map((s) => ({ ...s })),
    cooldowns: [...unit.cooldowns],
    skillLevels: [...unit.skillLevels],
  };
}

function copyCast(cast) {
  const copy = (list) => [...(list ?? [])];
  return {
    ...cast, targetIds: [...cast.targetIds], healedIds: copy(cast.healedIds), otherIds: copy(cast.otherIds), coveredIds: copy(cast.coveredIds),
  };
}

function copyBoss(boss) {
  const firedThresholds = {};
  for (const [id, list] of Object.entries(boss.firedThresholds)) firedThresholds[id] = [...list];
  return {
    ...boss,
    timers: { ...boss.timers },
    firedThresholds,
    cast: boss.cast ? copyCast(boss.cast) : null,
    shield: boss.shield ? { ...boss.shield } : null,
  };
}

function copyLog(log) {
  const heroStats = {};
  if (log.heroStats) {
    for (const [id, st] of Object.entries(log.heroStats)) heroStats[id] = { ...st };
  }
  return {
    ...log,
    abilityUses: log.abilityUses.map((u) => ({ ...u })),
    comboUses: (log.comboUses ?? []).map((u) => ({ ...u, heroIds: [...u.heroIds] })),
    deaths: log.deaths.map((d) => ({ ...d })),
    statusExpiries: { ...(log.statusExpiries ?? {}) },
    statusSpreads: { ...(log.statusSpreads ?? {}) },
    statusRecords: (log.statusRecords ?? []).map((r) => ({ ...r })),
    heroStats,
    formation: (log.formation ?? []).map((seg) => ({ ...seg })),
    phaseTimes: { ...(log.phaseTimes ?? {}) },
    ...(log.valorStrike ? { valorStrike: { ...log.valorStrike } } : {}),
  };
}

// def 是不可變資料,以參照共用;其餘逐層複製
function copyState(state) {
  return {
    ...state,
    heroes: state.heroes.map(copyUnit),
    enemies: state.enemies.map(copyUnit),
    boss: copyBoss(state.boss),
    comboPrep: state.comboPrep ? { ...state.comboPrep } : null,
    valor: state.valor ? { ...state.valor, prep: state.valor.prep ? { ...state.valor.prep } : null } : null,
    log: copyLog(state.log),
  };
}

function applyFocus(work, enemyId) {
  const enemy = work.enemies.find((e) => e.id === enemyId);
  if (enemy?.alive) work.focusId = enemy.id;
}

// 1. 套用指令
function applyCommands(work, commands, events) {
  for (const command of commands) {
    if (command?.type === 'focus') applyFocus(work, command.enemyId);
    if (command?.type === 'cast') events.push(...castSkill(work, command));
    if (command?.type === 'combo') events.push(...castCombo(work, command));
    if (command?.type === 'comboPrep') events.push(...prepCombo(work, command));
    if (command?.type === 'setFormation') events.push(...applySetFormation(work, command.formationId));
    if (command?.type === 'comboCancel') events.push(...cancelComboPrep(work, command.comboId));
    if (command?.type === 'valorPrep') events.push(...prepValor(work, command));
    if (command?.type === 'valorStrike') events.push(...strikeValor(work, command));
    if (command?.type === 'valorCancel') events.push(...cancelValor(work));
  }
}

function tickAutoAttack(work, unit, dt, events, pickTarget) {
  if (!unit.alive) return;
  const formationSpeed = unit.kind === 'hero' ? formationMods(work).attackSpeed : NEUTRAL;
  unit.attackTimer -= dt * attackSpeed(unit) * formationSpeed;
  if (unit.attackTimer > TIMER_EPSILON) return;
  unit.attackTimer += unit.attackInterval;
  const target = pickTarget(work);
  if (!target) return;
  if (formationSpeed < NEUTRAL) recordFormation(work, 'attacksLost', 1 / formationSpeed - 1);
  const result = dealDamage(work, {
    source: unit, target, power: AUTO_ATTACK_POWER, damageType: unit.damageType,
    cause: unit.kind === 'minion' ? 'minion' : 'attack',
  });
  events.push(...result.events);
  if (unit.kind === 'hero') events.push(...onHeroAttack(work, unit, target, result.amount, result.plainAmount));
}

// 3. 魔王:招式觸發與讀條,之後才普攻(讀條中不普攻)
function bossPhase(work, dt, events) {
  events.push(...tickBoss(work, dt));
  if (work.boss.cast !== null) return;
  tickAutoAttack(work, findUnit(work, BOSS_ID), dt, events, getBossTarget);
}

// 4. 小怪各自普攻,並累計小怪存活秒數
function minionPhase(work, dt, events) {
  const alive = () => work.enemies.filter((e) => e.kind === 'minion' && e.alive);
  for (const minion of alive()) tickAutoAttack(work, minion, dt, events, getMinionTarget);
  work.log.minionSeconds += dt * alive().length;
}

// 5. 英雄普攻
function heroAttacks(work, dt, events) {
  for (const hero of work.heroes) tickAutoAttack(work, hero, dt, events, getFocus);
}

// 6. 勝負判定:魔王倒下為 win(優先),否則英雄全倒為 lose
function judgeOutcome(work, events) {
  const bossDown = !findUnit(work, BOSS_ID).alive;
  const partyDown = work.heroes.every((h) => !h.alive);
  if (!bossDown && !partyDown) return;
  work.outcome = bossDown ? 'win' : 'lose';
  events.push({ type: 'outcome', time: work.time, outcome: work.outcome });
}

export function step(state, dt, commands = []) {
  if (state.outcome !== null) return { state, events: [] };
  const work = copyState(state);
  const events = [];
  // Snapshot before commands: interrupts and combos are logged inside applyCommands
  const before = { abilityUses: work.log.abilityUses.length, comboUses: work.log.comboUses.length, plagueAnswers: work.log.plagueAnswers ?? 0 };
  applyCommands(work, commands, events);
  // 2. 狀態每秒結算與到期、冷卻與護盾倒數
  events.push(...tickStatuses(work, dt), ...tickPlague(work, dt), ...tickBossShield(work, dt));
  tickCooldowns(work, dt);
  trackCleanseReadiness(work, isSealed);
  tickComboPrep(work, dt);
  tickValorPrep(work, dt);
  bossPhase(work, dt, events);
  minionPhase(work, dt, events);
  heroAttacks(work, dt, events);
  if (work.valor) events.push(...gainValor(work, before));
  judgeOutcome(work, events);
  // 7. 時間前進(分出勝負的 tick 也照樣前進)
  work.time = Math.round((work.time + dt) * TIME_PRECISION) / TIME_PRECISION;
  return { state: work, events };
}
