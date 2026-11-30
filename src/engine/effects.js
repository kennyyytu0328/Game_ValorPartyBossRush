import { BOSS_ID, DEFAULT_DAMAGE_TYPE } from './constants.js';
import { applyHeal, applyShield, dealDamage } from './damage.js';
import { addStatus, hasStatus, removeCleansable } from './statuses.js';

// 魔王正在讀條,或帶有 stagger 時,bonusIfCasting 的倍率才生效
function isCasting(work, target) {
  return (target.id === BOSS_ID && work.boss.cast !== null) || hasStatus(target, 'stagger');
}

function damageEffect(work, source, targets, effect) {
  const damageType = effect.damageType ?? source.damageType ?? DEFAULT_DAMAGE_TYPE;
  const events = [];
  for (const target of targets) {
    for (let hit = 0; hit < (effect.hits ?? 1) && target.alive; hit += 1) {
      const bonus = effect.bonusIfCasting && isCasting(work, target) ? [effect.bonusIfCasting] : [];
      const result = dealDamage(work, {
        source, target, power: effect.power, damageType, cause: 'attack', multipliers: bonus,
      });
      events.push(...result.events);
      if (effect.lifesteal) {
        events.push(...applyHeal(work, {
          sourceId: source.id, targetId: source.id, amount: Math.round(result.amount * effect.lifesteal),
        }));
      }
    }
  }
  return events;
}

function healEffect(work, source, targets, effect) {
  return targets.flatMap((t) => applyHeal(work, {
    sourceId: source.id, targetId: t.id, amount: Math.round(t.maxHp * effect.percentMaxHp),
  }));
}

function shieldEffect(work, source, targets, effect) {
  return targets.flatMap((t) => applyShield(work, {
    sourceId: source.id, targetId: t.id, amount: Math.round(t.maxHp * effect.percentMaxHp), duration: effect.duration,
  }));
}

function buildStatus(source, effect) {
  const status = {
    kind: effect.kind, value: effect.value, remaining: effect.duration,
    cleansable: effect.cleansable ?? false, sourceAtk: source.atk,
  };
  if (effect.damageType) status.damageType = effect.damageType;
  else if (effect.kind === 'dot') status.damageType = source.damageType;
  return status;
}

function statusEffect(work, source, targets, effect) {
  return targets.map((target) => {
    addStatus(target, buildStatus(source, effect));
    return {
      type: 'statusApplied', time: work.time, sourceId: source.id, targetId: target.id,
      kind: effect.kind, value: effect.value,
    };
  });
}

function cleanseEffect(work, source, targets) {
  return targets.flatMap((target) => removeCleansable(target).map((s) => ({
    type: 'statusExpired', time: work.time, sourceId: source.id, targetId: target.id, kind: s.kind,
  })));
}

const HANDLERS = {
  damage: damageEffect, heal: healEffect, shield: shieldEffect, status: statusEffect, cleanse: cleanseEffect,
};

// interrupt、summon、bossShield 由 Task 6、7 加入;遇到先略過
export function applyEffects(work, { source, targets, effects }) {
  const events = [];
  for (const effect of effects) {
    const handler = HANDLERS[effect.type];
    if (handler) events.push(...handler(work, source, targets, effect));
  }
  return events;
}
