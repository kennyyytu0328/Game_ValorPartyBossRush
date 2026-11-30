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

function damageEvent(state, { sourceId, targetId, amount, damageType, crit }) {
  const event = { type: 'damage', time: state.time, sourceId, targetId, amount, damageType };
  if (crit !== undefined) event.crit = crit;
  return event;
}

export function applyDamage(state, spec) {
  const target = findUnit(state, spec.targetId);
  if (!target || !target.alive) return [];
  const events = [damageEvent(state, spec)];
  target.hp = Math.max(0, target.hp - absorbWithShield(target, spec.amount));
  trackHeroHp(state, target);
  if (target.hp > 0) return events;
  target.alive = false;
  events.push({ type: 'unitDown', time: state.time, sourceId: spec.sourceId, targetId: target.id });
  if (target.side === 'hero') {
    state.log.deaths.push({ heroId: target.id, time: state.time, cause: spec.cause ?? 'attack' });
  }
  return events;
}
