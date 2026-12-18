import { DEFAULT_DAMAGE_TYPE, STATUS_TICK_INTERVAL, TIMER_EPSILON } from './constants.js';
import { applyHeal, dealDamage } from './damage.js';
import { closeStatusRecord } from './status-log.js';
import { PLAGUE_KIND } from '../data/vocab.js';

// 全隊減傷不該蓋掉坦克身上較強的自身減傷:這些狀態可以並存(較強或較久的都留著),
// 數值取最高;只丟掉數值和剩餘時間都不勝出的那一份
const STACK_BEST = ['mitigate'];

const covers = (a, b) => a.value >= b.value && a.remaining >= b.remaining;

// 沒有時限的狀態(瘟疫):不倒數、不會自己到期
export const isPersistent = (status) => status.kind === PLAGUE_KIND;

// 以下三個函式會修改傳入的單位;只用在 step 的工作副本上
export function addStatus(unit, status) {
  const fresh = { ...status, tickTimer: STATUS_TICK_INTERVAL };
  const sameSlot = (s) => s.kind === status.kind && (s.damageType ?? null) === (status.damageType ?? null);
  if (!STACK_BEST.includes(status.kind)) {
    unit.statuses = [...unit.statuses.filter((s) => !sameSlot(s)), fresh];
    return unit;
  }
  if (unit.statuses.some((s) => sameSlot(s) && covers(s, fresh))) return unit;
  unit.statuses = [...unit.statuses.filter((s) => !(sameSlot(s) && covers(fresh, s))), fresh];
  return unit;
}

export function removeCleansable(unit) {
  const removed = unit.statuses.filter((s) => s.cleansable === true);
  unit.statuses = unit.statuses.filter((s) => s.cleansable !== true);
  return removed;
}

export function statusValue(unit, kind) {
  if (STACK_BEST.includes(kind)) {
    return unit.statuses.reduce((best, s) => (s.kind === kind ? Math.max(best, s.value) : best), 0);
  }
  return unit.statuses.find((s) => s.kind === kind)?.value ?? 0;
}

export function hasStatus(unit, kind) {
  return unit.statuses.some((s) => s.kind === kind);
}

// 被封印的英雄不能普攻、施放技能或連攜
export function isSealed(unit) {
  return hasStatus(unit, 'seal');
}

function perSecondEffect(work, unit, status) {
  if (status.kind === 'dot' || isPersistent(status)) {
    return dealDamage(work, {
      target: unit, atk: status.sourceAtk, power: status.value,
      damageType: status.damageType ?? DEFAULT_DAMAGE_TYPE, cause: status.kind,
      sourceIdOverride: status.sourceId,
    }).events;
  }
  if (status.kind === 'regen') {
    return applyHeal(work, { sourceId: status.sourceId, targetId: unit.id, amount: Math.round(unit.maxHp * status.value) });
  }
  return [];
}

// 每滿 1 秒結算一次;計時器預設值讓沒有 tickTimer 的狀態也能運作
function tickOne(work, unit, status, dt, events) {
  if (!isPersistent(status)) status.remaining -= dt;
  status.tickTimer = (status.tickTimer ?? STATUS_TICK_INTERVAL) - dt;
  while (status.tickTimer <= TIMER_EPSILON) {
    status.tickTimer += STATUS_TICK_INTERVAL;
    if (unit.alive) events.push(...perSecondEffect(work, unit, status));
  }
}

function tickShield(unit, dt) {
  if (!unit.shield) return;
  const remaining = unit.shield.remaining - dt;
  unit.shield = remaining <= TIMER_EPSILON ? null : { ...unit.shield, remaining };
}

function expireStatuses(work, unit, events) {
  const isDone = (s) => !isPersistent(s) && s.remaining <= TIMER_EPSILON;
  const expired = unit.statuses.filter(isDone);
  if (expired.length === 0) return;
  unit.statuses = unit.statuses.filter((s) => !isDone(s));
  for (const s of expired) {
    events.push({ type: 'statusExpired', time: work.time, targetId: unit.id, kind: s.kind });
    if (unit.kind === 'hero' && unit.alive) {
      work.log.statusExpiries[s.kind] = (work.log.statusExpiries[s.kind] ?? 0) + 1;
      closeStatusRecord(work, unit, s.kind, 'expired');
    }
  }
}

// 步驟 2:狀態每秒結算、到期,以及單位護盾倒數
export function tickStatuses(work, dt) {
  const events = [];
  for (const unit of [...work.heroes, ...work.enemies]) {
    if (!unit.alive) continue;
    tickShield(unit, dt);
    for (const status of unit.statuses) tickOne(work, unit, status, dt, events);
    expireStatuses(work, unit, events);
  }
  return events;
}
