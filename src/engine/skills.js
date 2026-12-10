import { COMBO_BY_ID, COMBO_PREP_SECONDS, isComboUnlocked } from '../data/combos.js';
import { TIMER_EPSILON } from './constants.js';
import { applyEffects } from './effects.js';
import { isSealed } from './statuses.js';
import { getFocus, getLowestAlly } from './targeting.js';

const ULTIMATE_SKILL_INDEX = 1;
const SCALED_BY_POWER = { damage: 'power', heal: 'percentMaxHp', shield: 'percentMaxHp', status: 'value' };
const HAS_DURATION = new Set(['shield', 'status']);

function scaleEffect(effect, scale, durationDelta) {
  const next = { ...effect };
  const field = SCALED_BY_POWER[effect.type];
  if (field && scale !== undefined) next[field] = effect[field] * scale;
  if (HAS_DURATION.has(effect.type)) next.duration = effect.duration + durationDelta;
  return next;
}

function upgradeScale(skillDef, level) {
  const applied = skillDef.upgrades.slice(0, Math.max(0, level - 1));
  return applied.reduce((last, u) => u.powerScale ?? last, undefined);
}

// 升級逐級累計:powerScale 取最後定義的一個,cooldownDelta 與 durationDelta 相加
export function resolveSkill(skillDef, level) {
  const applied = skillDef.upgrades.slice(0, Math.max(0, level - 1));
  const scale = upgradeScale(skillDef, level);
  const sum = (key) => applied.reduce((total, u) => total + (u[key] ?? 0), 0);
  const durationDelta = sum('durationDelta');
  return {
    ...skillDef,
    cooldown: skillDef.cooldown + sum('cooldownDelta'),
    effects: skillDef.effects.map((e) => scaleEffect(e, scale, durationDelta)),
  };
}

function skillTargets(work, hero, target) {
  switch (target) {
    case 'focus': return [getFocus(work)];
    case 'self': return [hero];
    case 'allEnemies': return work.enemies.filter((e) => e.alive);
    case 'allAllies': return work.heroes.filter((h) => h.alive);
    case 'lowestAlly': return [getLowestAlly(work)];
    default: return [];
  }
}

export function canCastCombo(state, comboId) {
  const combo = COMBO_BY_ID[comboId];
  // 鎖住的守護連攜一律不能用(co-op 時以房主的解鎖狀態為準)
  if (!combo || !isComboUnlocked(combo, state.unlockedCombos ?? [])) return false;
  return combo.heroes.every((id) => {
    const hero = state.heroes.find((h) => h.id === id);
    return Boolean(hero?.alive) && !isSealed(hero) && hero.cooldowns[ULTIMATE_SKILL_INDEX] <= TIMER_EPSILON;
  });
}

// 英雄活著、冷卻為 0 才施放;其餘情況忽略。會修改 work
export function castSkill(work, { heroId, skillIndex }) {
  const hero = work.heroes.find((h) => h.id === heroId);
  const def = hero?.alive && !isSealed(hero) ? hero.def.skills[skillIndex] : undefined;
  if (!def || hero.cooldowns[skillIndex] > TIMER_EPSILON) return [];
  const skill = resolveSkill(def, hero.skillLevels[skillIndex]);
  hero.cooldowns[skillIndex] = skill.cooldown;
  if (skillIndex === ULTIMATE_SKILL_INDEX && work.comboPrep) {
    const prepCombo = COMBO_BY_ID[work.comboPrep.comboId];
    if (prepCombo?.heroes.includes(heroId)) work.comboPrep = null;
  }
  const targets = skillTargets(work, hero, skill.target).filter(Boolean);
  const used = { type: 'skillUsed', time: work.time, sourceId: hero.id, skillIndex };
  return [used, ...applyEffects(work, { source: hero, targets, effects: skill.effects })];
}

export function prepCombo(work, { comboId, heroId, playerId }) {
  if (!canCastCombo(work, comboId)) return [];
  const combo = COMBO_BY_ID[comboId];
  if (!combo.heroes.includes(heroId)) return [];
  work.comboPrep = {
    comboId,
    heroId,
    playerId: playerId ?? null,
    remaining: COMBO_PREP_SECONDS,
  };
  return [{ type: 'comboReady', time: work.time, comboId, heroId, playerId: playerId ?? null }];
}

export function cancelComboPrep(work, comboId) {
  if (!work.comboPrep) return [];
  if (comboId && work.comboPrep.comboId !== comboId) return [];
  work.comboPrep = null;
  return [];
}

export function castCombo(work, { comboId }) {
  if (!canCastCombo(work, comboId)) return [];
  const combo = COMBO_BY_ID[comboId];
  const heroMap = new Map();
  for (const id of combo.heroes) {
    const hero = work.heroes.find((h) => h.id === id);
    const ult = resolveSkill(hero.def.skills[ULTIMATE_SKILL_INDEX], hero.skillLevels[ULTIMATE_SKILL_INDEX]);
    hero.cooldowns[ULTIMATE_SKILL_INDEX] = ult.cooldown;
    heroMap.set(id, hero);
  }
  work.comboPrep = null;
  const events = [{ type: 'comboUsed', time: work.time, comboId: combo.id, heroIds: [...combo.heroes] }];
  const enemyIds = new Set(work.enemies.map((e) => e.id));
  let totalDamage = 0;
  let maxHit = 0;
  let hits = 0;
  for (const part of combo.parts) {
    const hero = heroMap.get(part.heroId);
    if (!hero) continue;
    const scale = upgradeScale(hero.def.skills[ULTIMATE_SKILL_INDEX], hero.skillLevels[ULTIMATE_SKILL_INDEX]);
    const scaled = part.effects.map((e) => scaleEffect(e, scale, 0));
    const targets = skillTargets(work, hero, part.target).filter(Boolean);
    const partEvents = applyEffects(work, { source: hero, targets, effects: scaled });
    for (const ev of partEvents) {
      // 只算打在敵人身上的傷害(魔王荊棘反彈到英雄身上的不算連攜傷害)
      if (ev.type === 'damage' && ev.amount > 0 && enemyIds.has(ev.targetId)) {
        totalDamage += ev.amount;
        if (ev.amount > maxHit) maxHit = ev.amount;
        hits += 1;
      }
    }
    events.push(...partEvents);
  }
  if (work.log) {
    if (!work.log.comboUses) work.log.comboUses = [];
    work.log.comboUses.push({
      comboId: combo.id,
      heroIds: [...combo.heroes],
      time: work.time,
      damage: totalDamage,
      maxHit,
      hits,
    });
    for (const id of combo.heroes) {
      const st = work.log.heroStats?.[id];
      if (st) st.combos = (st.combos ?? 0) + 1;
    }
  }
  return events;
}

export function tickCooldowns(work, dt) {
  for (const hero of work.heroes) {
    hero.cooldowns = hero.cooldowns.map((c) => (c - dt <= TIMER_EPSILON ? 0 : c - dt));
  }
}

export function tickComboPrep(work, dt) {
  if (!work.comboPrep) return;
  const next = work.comboPrep.remaining - dt;
  if (next <= TIMER_EPSILON || !canCastCombo(work, work.comboPrep.comboId)) {
    work.comboPrep = null;
  } else {
    work.comboPrep.remaining = next;
  }
}
