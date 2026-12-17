import { describe, expect, it } from 'vitest';
import { heroDefFor } from '../../src/data/heroes.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';

const IDS = ['shield-knight', 'flame-swordsman'];

function saveWith(useVariant) {
  const save = createNewSave(0);
  save.features = { ...save.features, skillVariants: true };
  for (const id of IDS) save.heroes[id] = { ...save.heroes[id], unlocked: true, useVariant: id === 'shield-knight' && useVariant };
  return save;
}
const defs = (config) => config.heroes.map((h) => h.def);
const build = (save, extra) => buildBattleConfig({ save, bossId: 'goblin-chief', partyIds: IDS, inspireStacks: 0, seed: 1, ...extra });

describe('buildBattleConfig variantHeroIds (co-op room list)', () => {
  it('a listed hero uses its variant even when the save says otherwise', () => {
    expect(defs(build(saveWith(false), { variantHeroIds: ['shield-knight'] }))).toContain(heroDefFor('shield-knight', true));
  });
  it('an empty list means base defs even when the save chose a variant', () => {
    expect(defs(build(saveWith(true), { variantHeroIds: [] }))).not.toContain(heroDefFor('shield-knight', true));
  });
  it('a hero without a variant stays base even if listed', () => {
    expect(defs(build(saveWith(false), { variantHeroIds: ['flame-swordsman'] }))).toContain(heroDefFor('flame-swordsman', false));
  });
  it('omitted: the save decides', () => {
    expect(defs(build(saveWith(true)))).toContain(heroDefFor('shield-knight', true));
    expect(defs(build(saveWith(false)))).not.toContain(heroDefFor('shield-knight', true));
  });
});
