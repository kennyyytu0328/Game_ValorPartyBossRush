// Which boss abilities are aimed at one hero, so the red ground circle should follow that hero.
const SINGLE_TARGET_KINDS = new Set(['currentTarget', 'lowestHpBack', 'topAtkNonCleanser']);

// The unit id the telegraph circle should follow, or null for a wide (all-heroes / self) cast.
export function telegraphFollowId(ability, cast) {
  return SINGLE_TARGET_KINDS.has(ability?.target) ? (cast?.targetIds?.[0] ?? null) : null;
}
