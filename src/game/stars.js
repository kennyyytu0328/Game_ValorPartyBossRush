// star3.outcome 可接受的招式結果;mitigatedOrHealed 讓補血接住也算
const ACCEPTED_OUTCOMES = { mitigatedOrHealed: ['mitigated', 'healed'] };

export const acceptedOutcomes = (star3) => ACCEPTED_OUTCOMES[star3.outcome] ?? [star3.outcome];

// 第三顆星算的招式:abilityId,加上 alsoAbilityIds(例如 6-3 的最終巨浪)
export const star3AbilityIds = (star3) => [star3.abilityId, ...(star3.alsoAbilityIds ?? [])];

// 第三顆星指定招式的每一次結算紀錄,ok 表示這次算接住;第三顆星不是招式類型時回傳 null
export function star3Uses(result, bossDef) {
  const { star3 } = bossDef;
  if (star3.type !== 'allAbilityUsesCountered') return null;
  const accepted = acceptedOutcomes(star3);
  const ids = star3AbilityIds(star3);
  return (result.log?.abilityUses ?? [])
    .filter((use) => ids.includes(use.abilityId))
    .map((use) => ({ ...use, ok: accepted.includes(use.outcome) }));
}

function star3Met(result, bossDef) {
  const { star3 } = bossDef;
  if (star3.type === 'allAbilityUsesCountered') return star3Uses(result, bossDef).every((use) => use.ok);
  if (star3.type === 'minHeroHpRatioAtLeast') return result.log.minHeroHpRatio >= star3.threshold;
  if (star3.type === 'noStatusExpired') return (result.log.statusExpiries?.[star3.kind] ?? 0) === 0;
  if (star3.type === 'noStatusSpread') return (result.log.statusSpreads?.[star3.kind] ?? 0) === 0;
  return false;
}

export function evaluateStars(result, bossDef) {
  if (result.outcome !== 'win') return [false, false, false];
  return [true, result.heroesDowned === 0, star3Met(result, bossDef)];
}
