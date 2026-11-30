import { describe, it, expect } from 'vitest';
import { orderParty, buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';

const rosterOrder = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];

describe('orderParty', () => {
  it('starters picked in roster order come out front row first', () => {
    expect(orderParty(rosterOrder)).toEqual(['shield-knight', 'flame-swordsman', 'shadow-blade', 'star-mage', 'gale-ranger']);
  });
  it('puts shield-knight before forest-guardian whatever the tap order', () => {
    const a = orderParty(['forest-guardian', 'shield-knight', 'star-mage', 'dawn-priest', 'gale-ranger']);
    expect(a.slice(0, 2)).toEqual(['shield-knight', 'forest-guardian']);
  });
  it('returns a new array and keeps unknown ids last in relative order', () => {
    const input = ['nobody', 'star-mage', 'ghost', 'shield-knight'];
    const out = orderParty(input);
    expect(out).not.toBe(input);
    expect(input).toEqual(['nobody', 'star-mage', 'ghost', 'shield-knight']);
    expect(out).toEqual(['shield-knight', 'star-mage', 'nobody', 'ghost']);
  });
});

describe('buildBattleConfig order', () => {
  it('builds heroes in party order', () => {
    const base = createNewSave(0);
    const ids = ['forest-guardian', 'shield-knight', 'star-mage', 'dawn-priest', 'gale-ranger'];
    const heroes = { ...base.heroes };
    for (const id of ids) heroes[id] = { unlocked: true, skillLevels: [1, 1] };
    const config = buildBattleConfig({ save: { ...base, heroes }, bossId: 'stone-golem', partyIds: ids, inspireStacks: 0, seed: 1 });
    expect(config.heroes.map((h) => h.def.id)).toEqual(['shield-knight', 'forest-guardian', 'star-mage', 'gale-ranger', 'dawn-priest']);
  });
});
