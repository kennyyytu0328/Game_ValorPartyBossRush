import { describe, it, expect } from 'vitest';
import { createBattle } from '../../src/engine/state.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { getBossTarget, displayedBossTarget } from '../../src/engine/targeting.js';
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
