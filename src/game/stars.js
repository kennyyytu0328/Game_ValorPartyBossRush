// star3.outcome 可接受的招式結果;mitigatedOrHealed 讓補血接住也算
const ACCEPTED_OUTCOMES = { mitigatedOrHealed: ['mitigated', 'healed'] };

function star3Met(result, star3) {
  if (star3.type === 'allAbilityUsesCountered') {
    const accepted = ACCEPTED_OUTCOMES[star3.outcome] ?? [star3.outcome];
    return result.log.abilityUses
      .filter((use) => use.abilityId === star3.abilityId)
      .every((use) => accepted.includes(use.outcome));
  }
  if (star3.type === 'minHeroHpRatioAtLeast') return result.log.minHeroHpRatio >= star3.threshold;
  if (star3.type === 'noStatusExpired') return (result.log.statusExpiries?.[star3.kind] ?? 0) === 0;
  return false;
}

export function evaluateStars(result, bossDef) {
  if (result.outcome !== 'win') return [false, false, false];
  return [true, result.heroesDowned === 0, star3Met(result, bossDef.star3)];
}
