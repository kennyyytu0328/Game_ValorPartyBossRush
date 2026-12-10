import { guardSplit } from './guard.js';
import { BOSS_ID, ENRAGE_STEP } from './constants.js';
import { absorbWithBossShield } from './boss-shield.js';
import { attackMultipliers, mitigationBonus, rollCrit } from './passives.js';
import { NEUTRAL, formationMods, recordDelta, recordFormation } from './formation.js';
import { closeAllStatusRecords } from './status-log.js';
import { statusValue } from './statuses.js';
import { findUnit } from './targeting.js';

export function computeDamage({ atk, power, mitigation, multipliers = [] }) {
  const raw = atk * power * (1 - mitigation) * multipliers.reduce((a, b) => a * b, 1);
  return Math.max(0, Math.round(raw));
}

// 就地修改 step 的工作副本;先扣護盾,剩下的才扣 hp
function absorbWithShield(target, amount) {
  if (!target.shield) return amount;
  const absorbed = Math.min(target.shield.hp, amount);
  const remaining = target.shield.hp - absorbed;
  target.shield = remaining > 0 ? { ...target.shield, hp: remaining } : null;
  return amount - absorbed;
}

function trackHeroHp(state, target) {
  if (target.side !== 'hero') return;
  state.log.minHeroHpRatio = Math.min(state.log.minHeroHpRatio, target.hp / target.maxHp);
}

function damageEvent(state, {
  sourceId, targetId, amount, damageType, crit, immune,
}) {
  const event = { type: 'damage', time: state.time, sourceId, targetId, amount, damageType };
  if (crit) event.crit = true;
  if (immune) event.immune = true;
  return event;
}

export function applyDamage(state, spec) {
  const target = findUnit(state, spec.targetId);
  if (!target || !target.alive) return [];
  const events = [damageEvent(state, spec)];
  let { amount } = spec;
  const stats = state.log?.heroStats;
  if (stats && amount > 0) {
    const srcStat = spec.sourceId ? stats[spec.sourceId] : null;
    if (srcStat && target.side === 'enemy') {
      srcStat.damage += amount;
      if (amount > srcStat.maxHit) srcStat.maxHit = amount;
      if (spec.crit) {
        srcStat.crits += 1;
        if (amount > srcStat.maxCrit) srcStat.maxCrit = amount;
      }
    }
    const tgtStat = target.side === 'hero' ? stats[target.id] : null;
    if (tgtStat) tgtStat.damageTaken += amount;
  }
  if (target.id === BOSS_ID) {
    const absorbed = absorbWithBossShield(state, amount);
    amount = absorbed.remaining;
    events.push(...absorbed.events);
  }
  target.hp = Math.max(0, target.hp - absorbWithShield(target, amount));
  trackHeroHp(state, target);
  if (target.hp > 0) return events;
  target.alive = false;
  events.push({ type: 'unitDown', time: state.time, sourceId: spec.sourceId, targetId: target.id });
  if (target.side === 'enemy' && spec.sourceId && stats?.[spec.sourceId]) {
    stats[spec.sourceId].kills += 1;
  }
  if (target.side === 'hero') {
    state.log.deaths.push({ heroId: target.id, time: state.time, cause: spec.cause ?? 'attack' });
    closeAllStatusRecords(state, target, 'died');
    if (stats?.[target.id]) stats[target.id].deaths += 1;
  }
  return events;
}

// 治療不超過 maxHp;實際補量計入 log.healingDone,補不到血就不產生事件。
// plainAmount 是不套陣形時的補量(吸血依未加成的傷害算),陣形記帳以它為基準
export function applyHeal(state, { sourceId, targetId, amount, plainAmount = amount }) {
  const target = findUnit(state, targetId);
  if (!target || !target.alive) return [];
  const room = target.maxHp - target.hp;
  const received = target.side === 'hero' ? Math.round(amount * formationMods(state).healingTaken) : amount;
  const healed = Math.min(received, room);
  if (target.side === 'hero') recordDelta(state, healed, Math.min(plainAmount, room), 'healingBonus', 'healingLost');
  if (healed <= 0) return [];
  target.hp += healed;
  if (target.side === 'hero') {
    state.log.healingDone += healed;
    const srcStat = sourceId ? state.log?.heroStats?.[sourceId] : null;
    if (srcStat) srcStat.healing += healed;
  }
  return [{ type: 'heal', time: state.time, sourceId, targetId, amount: healed }];
}

// 新護盾取代舊的
export function applyShield(state, { sourceId, targetId, amount, duration }) {
  const target = findUnit(state, targetId);
  if (!target || !target.alive) return [];
  target.shield = { hp: amount, remaining: duration };
  if (target.side === 'hero' && sourceId && amount > 0) {
    const srcStat = state.log?.heroStats?.[sourceId];
    if (srcStat) srcStat.shielding += amount;
  }
  return [{ type: 'shield', time: state.time, sourceId, targetId, amount }];
}

// 受到傷害的總減傷:單位減傷、mitigate 狀態、低血量被動三層相乘
function effectiveMitigation(target, damageType) {
  const kept = (1 - target.mitigation[damageType]) * (1 - statusValue(target, 'mitigate')) * (1 - mitigationBonus(target));
  return 1 - kept;
}

function vulnerableMultiplier(target, damageType) {
  const best = target.statuses
    .filter((s) => s.kind === 'vulnerable' && (!s.damageType || s.damageType === damageType))
    .reduce((max, s) => Math.max(max, s.value ?? 0), 0);
  return 1 + best;
}

export function isImmune(target, damageType) {
  return target.statuses.some((s) => s.kind === 'immune' && (!s.damageType || s.damageType === damageType));
}

// 反彈比例:reflect 狀態只反彈前排英雄;魔王階段的 thorns 反彈任何一排的英雄
function reflectRatio(source, target) {
  const status = source.row === 'front' ? statusValue(target, 'reflect') : 0;
  return status + (target.thorns ?? 0);
}

// 英雄打到帶 reflect / thorns 的目標時,自己吃 dealt × 比例 的反彈傷害;
// 敵人打到帶 reflect 的英雄時,敵人吃 dealt × 比例,算在該英雄頭上。
// 反彈走 source 為空的結算,所以不會再被反彈,也不會觸發吸血
function reflectedDamage(work, { source, target, dealt, damageType }) {
  if (!source || dealt <= 0) return [];
  const heroAttacker = source.kind === 'hero';
  const ratio = heroAttacker ? reflectRatio(source, target) : statusValue(target, 'reflect');
  if (ratio <= 0 || (!heroAttacker && target.side !== 'hero')) return [];
  return dealDamage(work, {
    target: source, atk: dealt * ratio, power: 1, damageType, cause: 'attack',
    sourceIdOverride: heroAttacker ? null : target.id,
  }).events;
}

// 造成傷害的一方(有 source 時)的倍率:atkUp、被動、暴擊
function outgoing(work, source, target) {
  if (!source) return { mults: [], crit: false };
  const roll = rollCrit(work, source);
  const mults = [1 + statusValue(source, 'atkUp'), ...attackMultipliers(source, target), roll.mult];
  // 軟狂暴只放大魔王本體,不含小怪
  if (source.kind === 'boss') mults.push(1 + work.boss.enrageStacks * ENRAGE_STEP);
  return { mults, crit: roll.crit };
}

function isHeroDealer(work, source, sourceIdOverride) {
  if (source) return source.kind === 'hero';
  return sourceIdOverride !== null && work.heroes.some((h) => h.id === sourceIdOverride);
}

// 套用陣形倍率並記帳:傷害類差額都以同樣的四捨五入與免疫規則算出
function formationDamageParts(work, { dealerIsHero, target, params, immune }) {
  const mods = formationMods(work);
  const plain = computeDamage(params);
  const withMult = (mult, base) => (mult === NEUTRAL ? base : computeDamage({ ...params, multipliers: [...params.multipliers, mult] }));
  const dealt = withMult(dealerIsHero ? mods.damageDealt : NEUTRAL, plain);
  const taken = target.side === 'hero' && mods.damageTaken !== NEUTRAL
    ? computeDamage({ ...params, multipliers: [...params.multipliers, dealerIsHero ? mods.damageDealt : NEUTRAL, mods.damageTaken] })
    : dealt;
  if (!immune) {
    recordDelta(work, dealt, plain, 'damageBonus', 'damageLost');
    if (dealt > taken) recordFormation(work, 'damageBlocked', dealt - taken);
  }
  return { taken, plain };
}

// 完整的傷害結算:各層倍率相乘、最後四捨五入一次。source 可省略(持續傷害)
function dealOne(work, { source = null, target, atk, power, damageType, cause, multipliers = [], sourceIdOverride = null, redirected = false }) {
  if (!target.alive) return { events: [], amount: 0, plainAmount: 0 };
  const out = outgoing(work, source, target);
  const immune = isImmune(target, damageType);
  const { taken: amount, plain } = formationDamageParts(work, {
    dealerIsHero: isHeroDealer(work, source, sourceIdOverride),
    target,
    immune,
    params: {
      atk: atk ?? source.atk,
      power,
      mitigation: effectiveMitigation(target, damageType),
      multipliers: [...multipliers, vulnerableMultiplier(target, damageType), ...out.mults],
    },
  });
  const dealt = immune ? 0 : amount;
  const events = applyDamage(work, {
    sourceId: source?.id ?? sourceIdOverride ?? undefined, targetId: target.id, amount: dealt, damageType, cause, crit: out.crit, immune,
  });
  if (!redirected) events.push(...reflectedDamage(work, { source, target, dealt, damageType }));
  return { events, amount: dealt, plainAmount: immune ? 0 : plain };
}

// 被守護的英雄:power 依分擔比例拆成兩份,各自走完整的傷害流程(守護者那份套用守護者自己的減傷、無敵、陣形);
// 轉過去的那份標記 redirected,不再拆、不反彈。目標無敵時整下都不轉
export function dealDamage(work, spec) {
  const { target, damageType } = spec;
  const split = spec.redirected || !target.alive || isImmune(target, damageType) ? null : guardSplit(work, target);
  if (!split) return dealOne(work, spec);
  const own = dealOne(work, { ...spec, power: spec.power * (1 - split.share) });
  const shared = dealOne(work, { ...spec, target: split.guardian, power: spec.power * split.share, redirected: true });
  return {
    events: [...own.events, ...shared.events],
    amount: own.amount + shared.amount,
    plainAmount: own.plainAmount + shared.plainAmount,
  };
}
