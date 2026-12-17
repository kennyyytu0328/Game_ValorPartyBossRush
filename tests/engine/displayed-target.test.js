import { describe, it, expect } from 'vitest';
import { createBattle } from '../../src/engine/state.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { getBossTarget, displayedBossTarget, resolveAbilityTargets } from '../../src/engine/targeting.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';

const PARTY = ['shield-knight', 'shadow-blade', 'dawn-priest', 'aurora-oracle', 'star-mage'];

function battleOn(bossId) {
  const config = buildBattleConfig({ save: createNewSave(1000), bossId, partyIds: PARTY, inspireStacks: 0, seed: 7 });
  return createBattle(config);
}

function startCast(state, abilityId, targetIds) {
  state.boss.cast = { abilityId, remaining: 2, total: 3, targetIds };
}

describe('displayedBossTarget', () => {
  it('shows the targeted back-row hero during the 4-2 ambush, not the tank', () => {
    const state = battleOn('abyss-assassin');
    const back = state.heroes.find((h) => h.row === 'back');
    startCast(state, 'shadow-ambush', [back.id]);
    expect(getBossTarget(state).id).not.toBe(back.id);
    expect(displayedBossTarget(state).id).toBe(back.id);
  });
  it('shows the caged hero during the 4-3 cage cast', () => {
    const state = battleOn('void-mage');
    const cageAbility = BOSS_BY_ID['void-mage'].abilities.find((a) => a.target === 'topAtkNonCleanser');
    const victim = state.heroes[1];
    startCast(state, cageAbility.id, [victim.id]);
    expect(displayedBossTarget(state).id).toBe(victim.id);
  });
  it('is exactly getBossTarget with no cast', () => {
    const state = battleOn('abyss-assassin');
    expect(displayedBossTarget(state)).toBe(getBossTarget(state));
  });
  it('is exactly getBossTarget for a currentTarget cast (chapter 1 boss)', () => {
    const state = battleOn('stone-golem');
    startCast(state, 'earth-smash', [state.heroes[2].id]);
    expect(displayedBossTarget(state)).toBe(getBossTarget(state));
  });
  it('is exactly getBossTarget for an allHeroes cast', () => {
    const state = battleOn('abyss-assassin');
    state.boss.def = { ...state.boss.def, abilities: [{ id: 'wide', target: 'allHeroes' }] };
    startCast(state, 'wide', state.heroes.map((h) => h.id));
    expect(displayedBossTarget(state)).toBe(getBossTarget(state));
  });
  it('falls back to getBossTarget when the cast target is no longer alive', () => {
    const state = battleOn('abyss-assassin');
    const back = state.heroes.find((h) => h.row === 'back');
    startCast(state, 'shadow-ambush', [back.id]);
    back.alive = false;
    expect(displayedBossTarget(state)).toBe(getBossTarget(state));
  });
});

describe('sticky goo and the cleanse variant (7-2)', () => {
  const GOO_PARTY = ['shield-knight', 'shadow-blade', 'star-mage', 'thunder-valkyrie', 'frost-queen'];
  const KNIGHT = 'shield-knight';
  const variantSave = (useVariant) => {
    const save = createNewSave(1000);
    save.features = { ...save.features, skillVariants: true };
    save.heroes[KNIGHT] = { ...save.heroes[KNIGHT], useVariant };
    return save;
  };
  // the knight is given the highest attack of the party, so only the cleanse decides who the goo seals
  const gooTargets = (useVariant) => {
    const config = buildBattleConfig({ save: variantSave(useVariant), bossId: 'sticky-slime', partyIds: GOO_PARTY, inspireStacks: 0, seed: 3 });
    const heroes = config.heroes.map((h) => (h.def.id === KNIGHT ? { ...h, atk: 99999 } : h));
    return resolveAbilityTargets(createBattle({ ...config, heroes }), 'topAtkNonCleanser').map((u) => u.id);
  };
  it('the knight with purifying-bulwark counts as a cleanser, so someone else is sealed', () => {
    const ids = gooTargets(true);
    expect(ids).toHaveLength(1);
    expect(ids[0]).not.toBe(KNIGHT);
  });
  it('the base knight can be sealed', () => {
    expect(gooTargets(false)).toEqual([KNIGHT]);
  });
});
