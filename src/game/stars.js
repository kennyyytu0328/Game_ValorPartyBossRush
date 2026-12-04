function star3Met(result, star3) {
  if (star3.type === 'allAbilityUsesCountered') {
    return result.log.abilityUses
      .filter((use) => use.abilityId === star3.abilityId)
      .every((use) => use.outcome === star3.outcome);
  }
  if (star3.type === 'minHeroHpRatioAtLeast') return result.log.minHeroHpRatio >= star3.threshold;
  if (star3.type === 'noStatusExpired') return (result.log.statusExpiries?.[star3.kind] ?? 0) === 0;
  return false;
}

export function evaluateStars(result, bossDef) {
  if (result.outcome !== 'win') return [false, false, false];
  return [true, result.heroesDowned === 0, star3Met(result, bossDef.star3)];
}
