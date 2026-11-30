import {
  BASE_ATTACK_SPEED, BOSS_ID, TIMER_EPSILON, TIME_PRECISION,
} from './constants.js';
import { applyDamage, computeDamage } from './damage.js';
import { findUnit, getBossTarget, getFocus } from './targeting.js';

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

function copyBoss(boss) {
  const firedThresholds = {};
  for (const [id, list] of Object.entries(boss.firedThresholds)) firedThresholds[id] = [...list];
  return {
    ...boss,
    timers: { ...boss.timers },
    firedThresholds,
    cast: boss.cast ? { ...boss.cast, targetIds: [...boss.cast.targetIds] } : null,
    shield: boss.shield ? { ...boss.shield } : null,
  };
}

function copyLog(log) {
  return {
    ...log,
    abilityUses: log.abilityUses.map((u) => ({ ...u })),
    deaths: log.deaths.map((d) => ({ ...d })),
  };
}

// def 是不可變資料,以參照共用;其餘逐層複製
function copyState(state) {
  return {
    ...state,
    heroes: state.heroes.map(copyUnit),
    enemies: state.enemies.map(copyUnit),
    boss: copyBoss(state.boss),
    log: copyLog(state.log),
  };
}

function applyFocus(work, enemyId) {
  const enemy = work.enemies.find((e) => e.id === enemyId);
  if (enemy?.alive) work.focusId = enemy.id;
}

// 1. 套用指令(cast 由 Task 5 加入)
function applyCommands(work, commands) {
  for (const command of commands) {
    if (command?.type === 'focus') applyFocus(work, command.enemyId);
  }
}

// 攻擊速度倍率(Task 5 加入緩速與加速)
function attackSpeed() {
  return BASE_ATTACK_SPEED;
}

function tickAutoAttack(work, unit, dt, events, pickTarget) {
  if (!unit.alive) return;
  unit.attackTimer -= dt * attackSpeed(unit);
  if (unit.attackTimer > TIMER_EPSILON) return;
  unit.attackTimer += unit.attackInterval;
  const target = pickTarget(work);
  if (!target) return;
  const amount = computeDamage({ atk: unit.atk, power: 1, mitigation: target.mitigation[unit.damageType] });
  events.push(...applyDamage(work, {
    sourceId: unit.id, targetId: target.id, amount, damageType: unit.damageType, cause: 'attack',
  }));
}

// 3. 魔王:招式觸發與讀條(Task 6 插在普攻之前)、普攻
function bossPhase(work, dt, events) {
  tickAutoAttack(work, findUnit(work, BOSS_ID), dt, events, getBossTarget);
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
  applyCommands(work, commands);
  // 2. 狀態每秒結算與到期(Task 5 插在這裡)
  bossPhase(work, dt, events);
  // 4. 小怪行動(Task 6 插在這裡)
  heroAttacks(work, dt, events);
  judgeOutcome(work, events);
  // 7. 時間前進(分出勝負的 tick 也照樣前進)
  work.time = Math.round((work.time + dt) * TIME_PRECISION) / TIME_PRECISION;
  return { state: work, events };
}
