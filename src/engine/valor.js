import { acceptedOutcomes, star3AbilityIds } from '../game/stars.js';
import { BOSS_ID, TIMER_EPSILON } from './constants.js';
import { applyDamage } from './damage.js';
import { findUnit } from './targeting.js';

export const VALOR_MAX = 80;
export const VALOR_GAINS = {
  countered: 15, interrupted: 20, combo: 15, star3Bonus: 10,
};
export const VALOR_DAMAGE_RATIO = 0.2;
export const VALOR_PREP_SECONDS = 6;

export function createValorState(valor) {
  if (!valor?.enabled) return null;
  return {
    gauge: 0, max: valor.max ?? VALOR_MAX, used: false, needsConfirm: Boolean(valor.needsConfirm), prep: null, fullAt: null,
  };
}

export function canStrike(state) {
  const { valor } = state;
  if (!valor || valor.used || valor.gauge < valor.max) return false;
  return Boolean(findUnit(state, BOSS_ID)?.alive);
}

function abilityGain(use, star3) {
  if (use.outcome === 'hit') return 0;
  let gain = use.outcome === 'interrupted' ? VALOR_GAINS.interrupted : VALOR_GAINS.countered;
  if (star3 && star3AbilityIds(star3).includes(use.abilityId) && acceptedOutcomes(star3).includes(use.outcome)) {
    gain += VALOR_GAINS.star3Bonus;
  }
  return gain;
}

// Fills the gauge from this tick's new answers (log entries past `before`)
export function gainValor(work, before) {
  const { valor, log } = work;
  if (!valor || valor.gauge >= valor.max) return [];
  const star3 = work.boss.def.star3 ?? null;
  let gain = 0;
  for (const use of log.abilityUses.slice(before.abilityUses)) gain += abilityGain(use, star3);
  gain += VALOR_GAINS.combo * log.comboUses.slice(before.comboUses).length;
  gain += VALOR_GAINS.countered * ((log.plagueAnswers ?? 0) - (before.plagueAnswers ?? 0));
  if (gain <= 0) return [];
  valor.gauge = Math.min(valor.max, valor.gauge + gain);
  if (valor.gauge < valor.max) return [];
  valor.fullAt = work.time;
  log.valorFullAt = work.time;
  return [{ type: 'valorReady', time: work.time }];
}

export function prepValor(work, { playerId }) {
  if (!canStrike(work) || !work.valor.needsConfirm || !playerId) return [];
  work.valor.prep = { playerId, remaining: VALOR_PREP_SECONDS };
  return [{ type: 'valorPrep', time: work.time, playerId }];
}

export function cancelValor(work) {
  if (work.valor) work.valor.prep = null;
  return [];
}

export function tickValorPrep(work, dt) {
  const prep = work.valor?.prep;
  if (!prep) return;
  const remaining = prep.remaining - dt;
  work.valor.prep = remaining <= TIMER_EPSILON ? null : { ...prep, remaining };
}

function confirmed(valor, playerId) {
  if (!valor.needsConfirm) return true;
  return Boolean(valor.prep) && Boolean(playerId) && playerId !== valor.prep.playerId;
}

export function strikeValor(work, { playerId } = {}) {
  if (!canStrike(work) || !confirmed(work.valor, playerId)) return [];
  const boss = findUnit(work, BOSS_ID);
  const amount = Math.round(boss.maxHp * VALOR_DAMAGE_RATIO);
  const shieldBefore = work.boss.shield?.hp ?? 0;
  const damageEvents = applyDamage(work, {
    targetId: BOSS_ID, amount, damageType: 'physical', cause: 'valor',
  });
  const shieldAfter = work.boss.shield?.hp ?? 0;
  work.valor.used = true;
  work.valor.prep = null;
  work.log.valorStrike = { time: work.time, damage: amount, shieldAbsorbed: shieldBefore - shieldAfter };
  // the damage events carry the cause so the UI floats one number (the valor one), not two
  const tagged = damageEvents.map((e) => (e.type === 'damage' ? { ...e, cause: 'valor' } : e));
  return [{ type: 'valorStrike', time: work.time, amount }, ...tagged];
}
