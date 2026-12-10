import {
  BOSS_ID, DEFAULT_DAMAGE_TYPE, ENRAGE_INTERVAL, ENRAGE_START, TIMER_EPSILON,
} from './constants.js';
import { isImmune } from './damage.js';
import { applyEffects } from './effects.js';
import { guardSplit } from './guard.js';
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
  return [{ type: 'enrage', time: work.time, stacks, targetId: BOSS_ID }];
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

// 有 phases 的魔王只有目前階段的招式生效(phase 可以是陣列,列出的每個階段都生效);沒有 phases 則全部生效
export function isActive(work, ability) {
  if (!work.boss.def.phases) return true;
  const phase = ability.phase ?? 1;
  return Array.isArray(phase) ? phase.includes(work.boss.phase) : phase === work.boss.phase;
}

// 目前階段對招式的覆寫(phaseStats[n].abilities[id]):every、first、powerMult
function abilityOverride(work, ability) {
  return work.boss.def.phaseStats?.[work.boss.phase]?.abilities?.[ability.id] ?? null;
}

const intervalOf = (work, ability) => abilityOverride(work, ability)?.every ?? ability.trigger.every;

// 傷害效果的 power 乘上目前階段的 powerMult
function scaledEffects(work, ability) {
  const mult = abilityOverride(work, ability)?.powerMult;
  if (!mult) return ability.effects;
  return ability.effects.map((e) => (e.type === 'damage' ? { ...e, power: e.power * mult } : e));
}

// 進入新階段時,有寫 first 的覆寫把計時縮短到 first(已經更短就不動)
function applyAbilityOverrides(work, phase) {
  const table = work.boss.def.phaseStats?.[phase]?.abilities ?? {};
  const timers = { ...work.boss.timers };
  for (const [id, override] of Object.entries(table)) {
    if (override.first !== undefined && timers[id] !== undefined) timers[id] = Math.min(timers[id], override.first);
  }
  work.boss.timers = timers;
}

// 進入階段 n 時套用 phaseStats[n]:atk 依基礎攻擊力重算(不疊加),攻擊間隔換新,攻擊計時保留;
// 有 mitigation 時整組換掉魔王的減傷;有 thorns 時換上反傷比例(任何一排的英雄打到她都會被反傷)
function applyPhaseStats(work, phase) {
  const stats = work.boss.def.phaseStats?.[phase];
  if (!stats) return;
  const boss = findUnit(work, BOSS_ID);
  // 階段 1 的讀條在轉階段後才結算時,用的是階段 2 的 atk
  boss.atk = Math.round(work.boss.def.base.atk * stats.atkMult);
  boss.attackInterval = stats.attackInterval;
  if (stats.mitigation) boss.mitigation = { physical: stats.mitigation.physical, magic: stats.mitigation.magic };
  if (stats.thorns !== undefined) boss.thorns = stats.thorns;
}

// phases[0] 是階段 1 的起點(100%);血量比例低於 phases[n](n ≥ 1)時進入階段 n + 1,階段只增不減
function tickPhase(work) {
  const { phases } = work.boss.def;
  if (!phases) return [];
  const boss = findUnit(work, BOSS_ID);
  const ratio = boss.hp / boss.maxHp;
  const events = [];
  while (work.boss.phase < phases.length && ratio < phases[work.boss.phase]) {
    work.boss.phase += 1;
    work.log.phaseTimes = { ...work.log.phaseTimes, [work.boss.phase]: work.time };
    applyPhaseStats(work, work.boss.phase);
    applyAbilityOverrides(work, work.boss.phase);
    events.push({ type: 'phase', time: work.time, phase: work.boss.phase });
  }
  return events;
}

function isDue(work, ability) {
  if (!isActive(work, ability)) return false;
  if (ability.trigger.type === 'interval') return work.boss.timers[ability.id] <= TIMER_EPSILON;
  return pendingThreshold(work, ability) !== undefined;
}

// 依 abilities 陣列順序,一次只回傳一個到點的招式
function nextDueAbility(work) {
  return work.boss.def.abilities.find((a) => isDue(work, a)) ?? null;
}

function tickTimers(work, dt) {
  const timers = {};
  for (const ability of work.boss.def.abilities) {
    const t = work.boss.timers[ability.id];
    if (t === undefined) continue;
    timers[ability.id] = isActive(work, ability) ? Math.max(0, t - dt) : t;
  }
  work.boss.timers = timers;
}

// 招式每個傷害效果的傷害類型(與 effects.js 相同:效果指定 > 魔王本身 > 預設)
function damageTypesOf(work, ability) {
  const own = findUnit(work, BOSS_ID).damageType ?? DEFAULT_DAMAGE_TYPE;
  return (ability?.effects ?? []).filter((e) => e.type === 'damage').map((e) => e.damageType ?? own);
}

// 無敵要擋得住招式的每一種傷害類型,與傷害結算的無敵判定一致(限定類型的無敵不算擋住其他類型)
const immuneTo = (t, types) => types.length > 0 && types.every((type) => isImmune(t, type));
const hasShield = (t) => t.shield !== null && t.shield.hp > 0;
// 守護也算有防守:被守護的隊友有一部分傷害由坦克承擔
// 守護只在守護者還活著、真的會分擔時才算(guardSplit 為 null 就不分擔)
const isGuarded = (work, t) => guardSplit(work, t) !== null;
const isCovered = (work, t, types) => hasShield(t) || hasStatus(t, 'mitigate') || isGuarded(work, t) || immuneTo(t, types);
const guardOnly = (work, t) => isGuarded(work, t) && !hasShield(t) && !hasStatus(t, 'mitigate');

// 全員無敵才記 immune;全員只靠守護記 guard;混合情況維持原本的 shield / mitigate 判斷
function mitigatedVia(work, targets, types) {
  if (targets.every((t) => immuneTo(t, types))) return 'immune';
  if (targets.every((t) => guardOnly(work, t))) return 'guard';
  return targets.every(hasShield) ? 'shield' : 'mitigate';
}

function isMitigated(work, effects, targets, types) {
  if (!effects.some((e) => e.type === 'damage') || targets.length === 0) return false;
  return targets.every((t) => isCovered(work, t, types));
}

// 招式接受補血應對,且讀條中每個活著的目標都被技能補過
function isHealed(ability, targets, healedIds) {
  if (!ability.responds?.includes('heal') || targets.length === 0) return false;
  return targets.every((t) => healedIds.includes(t.id));
}

// 結算紀錄:接住的寫 via(shield / mitigate / immune / heal);沒接住的寫 miss —
// expired:護盾或減傷在打到前消失;healNotCounted:補到了但這招不吃補血;
// otherTarget:讀條中的護盾、減傷或補血只給到別人,otherIds 記下給了誰
function missOf(work, ability, targets, cast, types) {
  const covered = cast.coveredIds ?? [];
  if (targets.some((t) => !isCovered(work, t, types) && covered.includes(t.id))) return { miss: 'expired' };
  const healed = cast.healedIds ?? [];
  if (!ability.responds?.includes('heal') && targets.some((t) => healed.includes(t.id))) return { miss: 'healNotCounted' };
  const otherIds = cast.otherIds ?? [];
  return otherIds.length > 0 ? { miss: 'otherTarget', otherIds: [...otherIds] } : {};
}

// targetIds 記讀條點名的全部目標(含讀條中倒下的),結算判定只看還活著的
function abilityUse(work, ability, targetIds, targets, cast) {
  const types = damageTypesOf(work, ability);
  const base = { abilityId: ability.id, time: work.time, targetIds: [...targetIds] };
  if (isMitigated(work, ability.effects, targets, types)) {
    return { ...base, outcome: 'mitigated', via: mitigatedVia(work, targets, types) };
  }
  if (isHealed(ability, targets, cast.healedIds ?? [])) return { ...base, outcome: 'healed', via: 'heal' };
  return { ...base, outcome: 'hit', ...missOf(work, ability, targets, cast, types) };
}

// 結算招式:略過已倒下的目標,寫入 log.abilityUses
function resolveAbility(work, ability, targetIds, cast = {}) {
  const targets = targetIds.map((id) => findUnit(work, id)).filter((u) => u?.alive);
  work.log.abilityUses.push(abilityUse(work, ability, targetIds, targets, cast));
  return applyEffects(work, {
    source: findUnit(work, BOSS_ID), targets, effects: scaledEffects(work, ability), cause: ability.id,
  });
}

function startAbility(work, ability) {
  if (ability.trigger.type === 'interval') work.boss.timers[ability.id] = intervalOf(work, ability);
  else markFired(work, ability, pendingThreshold(work, ability));
  const targetIds = resolveAbilityTargets(work, ability.target).map((u) => u.id);
  const { name, hint, responds } = ability;
  if (ability.castTime <= 0) {
    return [{ type: 'abilityUsed', time: work.time, abilityId: ability.id, name, hint, responds },
      ...resolveAbility(work, ability, targetIds)];
  }
  work.boss.cast = { abilityId: ability.id, remaining: ability.castTime, total: ability.castTime, targetIds, healedIds: [], otherIds: [], coveredIds: [] };
  return [{
    type: 'castStart', time: work.time, abilityId: ability.id, name, hint, total: ability.castTime,
    interruptible: ability.interruptible, responds, targetIds, ...(ability.nuke ? { nuke: true } : {}),
  }];
}

// 讀條倒數;歸零時結算
function tickCast(work, dt) {
  const { cast } = work.boss;
  const types = damageTypesOf(work, work.boss.def.abilities.find((a) => a.id === cast.abilityId));
  const covered = cast.targetIds.filter((id) => {
    const unit = findUnit(work, id);
    return unit?.alive && isCovered(work, unit, types);
  });
  cast.coveredIds = [...new Set([...(cast.coveredIds ?? []), ...covered])];
  cast.remaining -= dt;
  if (cast.remaining > TIMER_EPSILON) return [];
  work.boss.cast = null;
  const ability = work.boss.def.abilities.find((a) => a.id === cast.abilityId);
  return [
    { type: 'castEnd', time: work.time, abilityId: cast.abilityId, interrupted: false },
    ...resolveAbility(work, ability, cast.targetIds, cast),
  ];
}

// 步驟 3 的前半:軟狂暴、招式觸發、讀條。之後由 step 決定魔王是否普攻(讀條中不普攻)
export function tickBoss(work, dt) {
  if (!findUnit(work, BOSS_ID).alive) return [];
  const events = [...tickEnrage(work), ...tickPhase(work)];
  if (work.boss.cast) return [...events, ...tickCast(work, dt)];
  tickTimers(work, dt);
  const ability = nextDueAbility(work);
  return ability ? [...events, ...startAbility(work, ability)] : events;
}
