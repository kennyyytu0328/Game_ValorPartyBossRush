import { DEFAULT_FORMATION_ID, FORMATION_BY_ID } from '../data/formations.js';

export const NEUTRAL = 1;

export function newSegment(formationId, from) {
  return {
    formationId, from, damageBonus: 0, damageLost: 0, damageBlocked: 0, healingBonus: 0, healingLost: 0, attacksLost: 0,
  };
}

// 目前陣形的倍率;缺的欄位為 1
export function formationMods(state) {
  const mods = (FORMATION_BY_ID[state.formationId] ?? FORMATION_BY_ID[DEFAULT_FORMATION_ID]).mods ?? {};
  return {
    damageDealt: mods.damageDealt ?? NEUTRAL,
    damageTaken: mods.damageTaken ?? NEUTRAL,
    healingTaken: mods.healingTaken ?? NEUTRAL,
    attackSpeed: mods.attackSpeed ?? NEUTRAL,
  };
}

// 把數字記進最後一段帳(就地修改 step 的工作副本)
export function recordFormation(work, field, amount) {
  const segments = work.log?.formation;
  if (!segments?.length || amount === 0) return;
  segments[segments.length - 1][field] += amount;
}

// 兩個結果的差額記入 gainField(變多)或 lossField(變少)
export function recordDelta(work, withFormation, without, gainField, lossField) {
  const diff = withFormation - without;
  if (diff > 0) recordFormation(work, gainField, diff);
  else if (diff < 0) recordFormation(work, lossField, -diff);
}

// 魔王變身(階段 2 以後)才能換陣形,且整場只能換一次
export function canSwitchFormation(state) {
  return Boolean(state.boss.def.phases) && state.boss.phase >= 2 && !state.formationSwitched;
}

// 套用 setFormation 指令;不合規則就忽略。選目前的陣形也算用掉換陣機會,但帳不分段。
export function applySetFormation(work, formationId) {
  if (!FORMATION_BY_ID[formationId] || !canSwitchFormation(work)) return [];
  work.formationSwitched = true;
  if (formationId !== work.formationId) {
    work.formationId = formationId;
    work.log.formation = [...work.log.formation, newSegment(formationId, work.time)];
  }
  return [{ type: 'formationChanged', time: work.time, formationId }];
}
