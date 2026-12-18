import { GUARD_KIND } from './guard.js';
import {
  BOSS_FREEZE_AS_SLOW, BOSS_ID, DEFAULT_DAMAGE_TYPE, STAGGER_DURATION,
} from './constants.js';
import { applyHeal, applyShield, dealDamage } from './damage.js';
import { addStatus, hasStatus, removeCleansable } from './statuses.js';
import { createMinion } from './state.js';
import { notePlaguePeak, noteCleansedPlague } from './plague.js';
import { PLAGUE_KIND } from '../data/vocab.js';
import { closeStatusRecord, openStatusRecord } from './status-log.js';

// 魔王正在讀條,或帶有 stagger 時,bonusIfCasting 的倍率才生效
function isCasting(work, target) {
  return (target.id === BOSS_ID && work.boss.cast !== null) || hasStatus(target, 'stagger');
}

function hitBonuses(work, target, effect) {
  const bonus = effect.bonusIfCasting && isCasting(work, target) ? [effect.bonusIfCasting] : [];
  if (effect.bonusIfStatus && hasStatus(target, effect.bonusIfStatus.kind)) bonus.push(effect.bonusIfStatus.mult);
  return bonus;
}

function damageEffect(work, source, targets, effect, cause) {
  const damageType = effect.damageType ?? source.damageType ?? DEFAULT_DAMAGE_TYPE;
  const events = [];
  for (const target of targets) {
    for (let hit = 0; hit < (effect.hits ?? 1) && target.alive; hit += 1) {
      const bonus = hitBonuses(work, target, effect);
      const result = dealDamage(work, {
        source, target, power: effect.power, damageType, cause, multipliers: bonus,
      });
      events.push(...result.events);
      if (effect.lifesteal) {
        events.push(...applyHeal(work, {
          sourceId: source.id,
          targetId: source.id,
          amount: Math.round(result.amount * effect.lifesteal),
          plainAmount: Math.round(result.plainAmount * effect.lifesteal),
        }));
      }
    }
  }
  return events;
}

// 魔王讀條中英雄被補血 / 上盾 / 減傷:點名目標被補到記進 cast.healedIds(滿血也算),結算時可記為 healed;
// 給到其他英雄的記進 cast.otherIds,沒接住時用來說明「給錯人了」(招式不接受補血時,給別人的補血不記)
function markCastSupport(work, targets, healing) {
  const { cast } = work.boss;
  if (!cast) return;
  const heroes = targets.filter((t) => t.kind === 'hero');
  const add = (list, units) => [...new Set([...(list ?? []), ...units.map((t) => t.id)])];
  if (healing) cast.healedIds = add(cast.healedIds, heroes.filter((t) => cast.targetIds.includes(t.id)));
  const ability = work.boss.def.abilities.find((a) => a.id === cast.abilityId);
  if (healing && !ability?.responds?.includes('heal')) return;
  cast.otherIds = add(cast.otherIds, heroes.filter((t) => !cast.targetIds.includes(t.id)));
}

function healEffect(work, source, targets, effect) {
  markCastSupport(work, targets, true);
  return targets.flatMap((t) => applyHeal(work, {
    sourceId: source.id, targetId: t.id, amount: Math.round(t.maxHp * effect.percentMaxHp),
  }));
}

function shieldEffect(work, source, targets, effect) {
  markCastSupport(work, targets, false);
  return targets.flatMap((t) => applyShield(work, {
    sourceId: source.id, targetId: t.id, amount: Math.round(t.maxHp * effect.percentMaxHp), duration: effect.duration,
  }));
}

function plagueFields(effect) {
  return { remaining: 0, spreadEvery: effect.spread.every, spreadTimer: effect.spread.every, growth: effect.spread.growth, generation: 0, spreadFired: false };
}

function buildStatus(source, effect) {
  const status = {
    kind: effect.kind, value: effect.value, remaining: effect.duration,
    cleansable: effect.cleansable ?? false, sourceAtk: source.atk, sourceId: source.id,
  };
  if (effect.kind === PLAGUE_KIND) Object.assign(status, plagueFields(effect));
  if (effect.damageType) status.damageType = effect.damageType;
  else if (effect.kind === 'dot' || effect.kind === PLAGUE_KIND) status.damageType = source.damageType;
  if (effect.kind === GUARD_KIND) status.guardianId = source.id;
  return status;
}

// 魔王不吃控場:凍結在套用時就換成同時間的緩速
function bossSafeEffect(target, effect) {
  if (effect.kind !== 'freeze' || target.kind !== 'boss') return effect;
  return { ...effect, kind: 'slow', value: BOSS_FREEZE_AS_SLOW };
}

function statusEffect(work, source, targets, effect) {
  if (effect.kind === 'mitigate') markCastSupport(work, targets, false);
  // 封印只上英雄;守護不上施放者自己
  const eligible = (target) => (effect.kind !== 'seal' || target.kind === 'hero') && (effect.kind !== GUARD_KIND || target.id !== source.id);
  const events = targets.filter(eligible).map((target) => {
    const applied = bossSafeEffect(target, effect);
    openStatusRecord(work, target, applied.kind, hasStatus(target, applied.kind));
    addStatus(target, buildStatus(source, applied));
    return {
      type: 'statusApplied', time: work.time, sourceId: source.id, targetId: target.id,
      kind: applied.kind, value: applied.value,
    };
  });
  if (effect.kind === PLAGUE_KIND) notePlaguePeak(work);
  return events;
}

function cleanseEffect(work, source, targets) {
  return targets.flatMap((target) => {
    const removed = removeCleansable(target);
    noteCleansedPlague(work, removed);
    for (const s of removed) closeStatusRecord(work, target, s.kind, 'cleansed', { cleansedBy: source.id });
    const st = work.log?.heroStats?.[source.id];
    if (st && removed.length > 0) st.cleanses += removed.length;
    return removed.map((s) => ({
      type: 'statusExpired', time: work.time, sourceId: source.id, targetId: target.id, kind: s.kind,
    }));
  });
}

// 只有正在讀條且該招可打斷時才有作用:取消讀條、不結算效果,並讓魔王陷入 stagger。
// 與技能的集火目標無關(集火在小怪身上也能打斷魔王)
function interruptEffect(work, source) {
  const boss = work.enemies.find((e) => e.id === BOSS_ID && e.alive);
  const cast = work.boss.cast;
  if (!boss || !cast) return [];
  const ability = work.boss.def.abilities.find((a) => a.id === cast.abilityId);
  if (!ability?.interruptible) return [];
  work.boss.cast = null;
  work.log.abilityUses.push({ abilityId: cast.abilityId, time: work.time, outcome: 'interrupted' });
  const st = work.log?.heroStats?.[source.id];
  if (st) st.interrupts += 1;
  addStatus(boss, {
    kind: 'stagger', value: 0, remaining: STAGGER_DURATION, cleansable: false, sourceAtk: source.atk,
  });
  return [
    { type: 'castEnd', time: work.time, abilityId: cast.abilityId, interrupted: true, sourceId: source.id },
    { type: 'statusApplied', time: work.time, sourceId: source.id, targetId: boss.id, kind: 'stagger', value: 0 },
  ];
}

function summonEffect(work, source, targets, effect) {
  const minionDef = work.boss.def.minions[effect.unitId];
  if (!minionDef) return [];
  const spawned = [];
  for (let i = 0; i < effect.count; i += 1) {
    spawned.push(createMinion(minionDef, `minion-${work.nextMinionId}`, effect.unitId));
    work.nextMinionId += 1;
  }
  work.enemies = [...work.enemies, ...spawned];
  return [{ type: 'summon', time: work.time, sourceId: source.id, unitIds: spawned.map((u) => u.id) }];
}

// 新護盾取代舊的;cause 記下是哪個招式立的,到期懲罰擊倒英雄時當死因
function bossShieldEffect(work, source, targets, effect, cause) {
  return targets.filter((t) => t.id === BOSS_ID).map((boss) => {
    const hp = Math.round(boss.maxHp * effect.percentMaxHp);
    work.boss.shield = { hp, max: hp, remaining: effect.duration, onExpire: effect.onExpire, cause };
    return { type: 'bossShieldUp', time: work.time, sourceId: source.id, targetId: boss.id, amount: hp };
  });
}

const HANDLERS = {
  damage: damageEffect, heal: healEffect, shield: shieldEffect, status: statusEffect, cleanse: cleanseEffect,
  interrupt: interruptEffect, summon: summonEffect, bossShield: bossShieldEffect,
};

// cause 是擊倒英雄時記入 log.deaths 的死因
export function applyEffects(work, { source, targets, effects, cause = 'attack' }) {
  const events = [];
  for (const effect of effects) {
    const handler = HANDLERS[effect.type];
    // target: 'self' 的效果只給施放者(例如全隊技能附帶的自身減傷)
    const effectTargets = effect.target === 'self' ? [source] : targets;
    if (handler) events.push(...handler(work, source, effectTargets, effect, cause));
  }
  return events;
}
