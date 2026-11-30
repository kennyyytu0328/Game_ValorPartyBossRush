import { TIMER_EPSILON } from './constants.js';
import { applyEffects } from './effects.js';
import { getFocus, getLowestAlly } from './targeting.js';

const SCALED_BY_POWER = { damage: 'power', heal: 'percentMaxHp', shield: 'percentMaxHp', status: 'value' };
const HAS_DURATION = new Set(['shield', 'status']);

function scaleEffect(effect, scale, durationDelta) {
  const next = { ...effect };
  const field = SCALED_BY_POWER[effect.type];
  if (field && scale !== undefined) next[field] = effect[field] * scale;
  if (HAS_DURATION.has(effect.type)) next.duration = effect.duration + durationDelta;
  return next;
}

// 升級逐級累計:powerScale 取最後定義的一個,cooldownDelta 與 durationDelta 相加
export function resolveSkill(skillDef, level) {
  const applied = skillDef.upgrades.slice(0, Math.max(0, level - 1));
  const scale = applied.reduce((last, u) => u.powerScale ?? last, undefined);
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

// 英雄活著、冷卻為 0 才施放;其餘情況忽略。會修改 work
export function castSkill(work, { heroId, skillIndex }) {
  const hero = work.heroes.find((h) => h.id === heroId);
  const def = hero?.alive ? hero.def.skills[skillIndex] : undefined;
  if (!def || hero.cooldowns[skillIndex] > TIMER_EPSILON) return [];
  const skill = resolveSkill(def, hero.skillLevels[skillIndex]);
  hero.cooldowns[skillIndex] = skill.cooldown;
  const targets = skillTargets(work, hero, skill.target).filter(Boolean);
  const used = { type: 'skillUsed', time: work.time, sourceId: hero.id, skillIndex };
  return [used, ...applyEffects(work, { source: hero, targets, effects: skill.effects })];
}

export function tickCooldowns(work, dt) {
  for (const hero of work.heroes) {
    hero.cooldowns = hero.cooldowns.map((c) => (c - dt <= TIMER_EPSILON ? 0 : c - dt));
  }
}
