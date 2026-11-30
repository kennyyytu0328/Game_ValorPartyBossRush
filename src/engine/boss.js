import {
  BOSS_ID, ENRAGE_INTERVAL, ENRAGE_START, TIMER_EPSILON,
} from './constants.js';
import { applyEffects } from './effects.js';
import { hasStatus } from './statuses.js';
import { findUnit, resolveAbilityTargets } from './targeting.js';

// 軟狂暴層數:ENRAGE_START 起算 1 層,之後每 ENRAGE_INTERVAL 秒加 1 層
function enrageStacksAt(time) {
  if (time + TIMER_EPSILON < ENRAGE_START) return 0;
  return 1 + Math.floor((time - ENRAGE_START + TIMER_EPSILON) / ENRAGE_INTERVAL);
}

function tickEnrage(work) {
  const stacks = enrageStacksAt(work.time);
  if (stacks <= work.boss.enrageStacks) return [];
  work.boss.enrageStacks = stacks;
  return [{ type: 'enrage', time: work.time, stacks }];
}

function pendingThreshold(work, ability) {
  const boss = findUnit(work, BOSS_ID);
  const fired = work.boss.firedThresholds[ability.id] ?? [];
  const ratio = boss.hp / boss.maxHp;
  return ability.trigger.thresholds.find((t) => !fired.includes(t) && ratio < t);
}

function markFired(work, ability, threshold) {
  const fired = work.boss.firedThresholds[ability.id] ?? [];
  work.boss.firedThresholds = { ...work.boss.firedThresholds, [ability.id]: [...fired, threshold] };
}

function isDue(work, ability) {
  if (ability.trigger.type === 'interval') return work.boss.timers[ability.id] <= TIMER_EPSILON;
  return pendingThreshold(work, ability) !== undefined;
}

// 依 abilities 陣列順序,一次只回傳一個到點的招式
function nextDueAbility(work) {
  return work.boss.def.abilities.find((a) => isDue(work, a)) ?? null;
}

function tickTimers(work, dt) {
  const timers = {};
  for (const [id, t] of Object.entries(work.boss.timers)) timers[id] = Math.max(0, t - dt);
  work.boss.timers = timers;
}

function isMitigated(effects, targets) {
  if (!effects.some((e) => e.type === 'damage') || targets.length === 0) return false;
  return targets.every((t) => (t.shield !== null && t.shield.hp > 0) || hasStatus(t, 'mitigate'));
}

// 結算招式:略過已倒下的目標,寫入 log.abilityUses
function resolveAbility(work, ability, targetIds) {
  const targets = targetIds.map((id) => findUnit(work, id)).filter((u) => u?.alive);
  const outcome = isMitigated(ability.effects, targets) ? 'mitigated' : 'hit';
  work.log.abilityUses.push({ abilityId: ability.id, time: work.time, outcome });
  return applyEffects(work, {
    source: findUnit(work, BOSS_ID), targets, effects: ability.effects, cause: ability.id,
  });
}

function startAbility(work, ability) {
  if (ability.trigger.type === 'interval') work.boss.timers[ability.id] = ability.trigger.every;
  else markFired(work, ability, pendingThreshold(work, ability));
  const targetIds = resolveAbilityTargets(work, ability.target).map((u) => u.id);
  const { name, hint, responds } = ability;
  if (ability.castTime <= 0) {
    return [{ type: 'abilityUsed', time: work.time, abilityId: ability.id, name, hint, responds },
      ...resolveAbility(work, ability, targetIds)];
  }
  work.boss.cast = { abilityId: ability.id, remaining: ability.castTime, total: ability.castTime, targetIds };
  return [{
    type: 'castStart', time: work.time, abilityId: ability.id, name, hint, total: ability.castTime,
    interruptible: ability.interruptible, responds, targetIds,
  }];
}

// 讀條倒數;歸零時結算
function tickCast(work, dt) {
  const { cast } = work.boss;
  cast.remaining -= dt;
  if (cast.remaining > TIMER_EPSILON) return [];
  work.boss.cast = null;
  const ability = work.boss.def.abilities.find((a) => a.id === cast.abilityId);
  return [
    { type: 'castEnd', time: work.time, abilityId: cast.abilityId, interrupted: false },
    ...resolveAbility(work, ability, cast.targetIds),
  ];
}

// 步驟 3 的前半:軟狂暴、招式觸發、讀條。之後由 step 決定魔王是否普攻(讀條中不普攻)
export function tickBoss(work, dt) {
  if (!findUnit(work, BOSS_ID).alive) return [];
  const events = tickEnrage(work);
  if (work.boss.cast) return [...events, ...tickCast(work, dt)];
  tickTimers(work, dt);
  const ability = nextDueAbility(work);
  return ability ? [...events, ...startAbility(work, ability)] : events;
}
