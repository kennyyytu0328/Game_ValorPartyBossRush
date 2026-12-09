import { BASE_ATTACK_SPEED } from './constants.js';
import { applyHeal } from './damage.js';
import { nextRandom } from './rng.js';
import { hasStatus, isSealed, statusValue } from './statuses.js';
import { getLowestAlly } from './targeting.js';

const CONTROL_STATUSES = ['slow', 'freeze'];

function passiveOf(unit) {
  return unit.kind === 'hero' ? unit.def.passive : null;
}

// 英雄造成傷害時的被動倍率(暴擊另由 rollCrit 處理,因為它要消耗亂數)
export function attackMultipliers(hero, target) {
  const p = passiveOf(hero);
  const mults = [];
  if (p?.type === 'bonusVsMinions' && target.kind === 'minion') mults.push(p.mult);
  if (p?.type === 'bonusVsControlled' && CONTROL_STATUSES.some((k) => hasStatus(target, k))) mults.push(p.mult);
  return mults;
}

// 會修改 work.seed;回傳 { crit, mult }
export function rollCrit(work, hero) {
  const p = passiveOf(hero);
  if (p?.type !== 'crit') return { crit: false, mult: 1 };
  const { value, seed } = nextRandom(work.seed);
  work.seed = seed;
  return value < p.chance ? { crit: true, mult: p.mult } : { crit: false, mult: 1 };
}

export function mitigationBonus(unit) {
  const p = passiveOf(unit);
  if (p?.type !== 'lowHpMitigation') return 0;
  return p.maxBonus * (1 - unit.hp / unit.maxHp);
}

export function attackSpeed(unit) {
  if (hasStatus(unit, 'freeze') || isSealed(unit)) return 0;
  const p = passiveOf(unit);
  const stacking = p?.type === 'stackingHaste' ? 1 + unit.stacks * p.perStack : 1;
  return BASE_ATTACK_SPEED * (1 - statusValue(unit, 'slow')) * (1 + statusValue(unit, 'haste')) * stacking;
}

// 英雄每次普攻後呼叫(會修改 hero.stacks);dealt 是這次普攻的傷害,plainDealt 是不套陣形時的傷害
export function onHeroAttack(work, hero, target, dealt, plainDealt = dealt) {
  const p = passiveOf(hero);
  if (!p) return [];
  if (p.type === 'stackingHaste') {
    hero.stacks = Math.min(p.maxStacks, hero.stacks + 1);
    return [];
  }
  if (p.type === 'lifesteal') {
    return applyHeal(work, {
      sourceId: hero.id, targetId: hero.id, amount: Math.round(dealt * p.ratio), plainAmount: Math.round(plainDealt * p.ratio),
    });
  }
  if (p.type === 'healOnAttack') {
    const ally = getLowestAlly(work);
    if (!ally) return [];
    return applyHeal(work, { sourceId: hero.id, targetId: ally.id, amount: Math.round(ally.maxHp * p.percentMaxHp) });
  }
  return [];
}
