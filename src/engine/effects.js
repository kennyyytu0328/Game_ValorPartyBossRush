import { BOSS_ID, DEFAULT_DAMAGE_TYPE, STAGGER_DURATION } from './constants.js';
import { applyHeal, applyShield, dealDamage } from './damage.js';
import { addStatus, hasStatus, removeCleansable } from './statuses.js';
import { createMinion } from './state.js';

// 魔王正在讀條,或帶有 stagger 時,bonusIfCasting 的倍率才生效
function isCasting(work, target) {
  return (target.id === BOSS_ID && work.boss.cast !== null) || hasStatus(target, 'stagger');
}

function damageEffect(work, source, targets, effect, cause) {
  const damageType = effect.damageType ?? source.damageType ?? DEFAULT_DAMAGE_TYPE;
  const events = [];
  for (const target of targets) {
    for (let hit = 0; hit < (effect.hits ?? 1) && target.alive; hit += 1) {
      const bonus = effect.bonusIfCasting && isCasting(work, target) ? [effect.bonusIfCasting] : [];
      const result = dealDamage(work, {
        source, target, power: effect.power, damageType, cause, multipliers: bonus,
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

// 只有正在讀條且該招可打斷時才有作用:取消讀條、不結算效果,並讓魔王陷入 stagger
function interruptEffect(work, source, targets) {
  const boss = targets.find((t) => t.id === BOSS_ID);
  const cast = work.boss.cast;
  if (!boss || !cast) return [];
  const ability = work.boss.def.abilities.find((a) => a.id === cast.abilityId);
  if (!ability?.interruptible) return [];
  work.boss.cast = null;
  work.log.abilityUses.push({ abilityId: cast.abilityId, time: work.time, outcome: 'interrupted' });
  addStatus(boss, {
    kind: 'stagger', value: 0, remaining: STAGGER_DURATION, cleansable: false, sourceAtk: source.atk,
  });
  return [
    { type: 'castEnd', time: work.time, abilityId: cast.abilityId, interrupted: true },
    { type: 'statusApplied', time: work.time, sourceId: source.id, targetId: boss.id, kind: 'stagger', value: 0 },
  ];
}

function summonEffect(work, source, targets, effect) {
  const minionDef = work.boss.def.minions[effect.unitId];
  if (!minionDef) return [];
  const spawned = [];
  for (let i = 0; i < effect.count; i += 1) {
    spawned.push(createMinion(minionDef, `minion-${work.nextMinionId}`));
    work.nextMinionId += 1;
  }
  work.enemies = [...work.enemies, ...spawned];
  return [{ type: 'summon', time: work.time, sourceId: source.id, unitIds: spawned.map((u) => u.id) }];
}

const HANDLERS = {
  damage: damageEffect, heal: healEffect, shield: shieldEffect, status: statusEffect, cleanse: cleanseEffect,
  interrupt: interruptEffect, summon: summonEffect,
};

// bossShield 由 Task 7 加入;遇到先略過。cause 是擊倒英雄時記入 log.deaths 的死因
export function applyEffects(work, { source, targets, effects, cause = 'attack' }) {
  const events = [];
  for (const effect of effects) {
    const handler = HANDLERS[effect.type];
    if (handler) events.push(...handler(work, source, targets, effect, cause));
  }
  return events;
}
