import { describe, expect, it } from 'vitest';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import {
  COMBOS, COMBO_BY_ID, COMBO_PREP_SECONDS, activeCombosForParty, combosForHero,
} from '../../src/data/combos.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { createBattle } from '../../src/engine/state.js';
import { canCastCombo } from '../../src/engine/skills.js';
import { step } from '../../src/engine/step.js';
import { comboControlForPlayer, hydrateState, serializeState } from '../../src/net/protocol.js';
import { SOUNDS } from '../../src/ui/audio/sounds.js';

function makeBattle(heroIds, skillLevels = [1, 1]) {
  return createBattle({
    seed: 42,
    boss: BOSS_BY_ID['stone-golem'],
    heroes: heroIds.map((id) => {
      const def = HERO_BY_ID[id];
      return { def, maxHp: def.base.hp, atk: def.base.atk, skillLevels };
    }),
  });
}

describe('combos data & helpers', () => {
  it('every combo references two valid heroes and a defined sound', () => {
    expect(COMBOS.length).toBeGreaterThanOrEqual(5);
    for (const c of COMBOS) {
      expect(c.heroes).toHaveLength(2);
      for (const id of c.heroes) expect(HERO_BY_ID[id]).toBeTruthy();
      expect(SOUNDS[c.fx.sound]).toBeTruthy();
    }
  });

  it('finds active combos for a party and combos for a hero', () => {
    const active = activeCombosForParty(['shield-knight', 'flame-swordsman', 'star-mage', 'dawn-priest', 'gale-ranger']);
    expect(active.map((c) => c.id)).toEqual(['flame-meteor']);
    expect(combosForHero('star-mage').map((c) => c.id)).toEqual(['flame-meteor', 'frost-meteor']);
  });
});

describe('combo engine execution', () => {
  it('casts a combo, puts both ultimates on cooldown, and credits damage to both heroes', () => {
    const s0 = makeBattle(['flame-swordsman', 'star-mage', 'shield-knight']);
    expect(canCastCombo(s0, 'flame-meteor')).toBe(true);

    const { state: s1, events } = step(s0, 0.1, [{ type: 'combo', comboId: 'flame-meteor' }]);
    expect(events.some((e) => e.type === 'comboUsed' && e.comboId === 'flame-meteor')).toBe(true);
    expect(s1.heroes[0].cooldowns[1]).toBeGreaterThan(20);
    expect(s1.heroes[1].cooldowns[1]).toBeGreaterThan(20);
    expect(s1.log.heroStats['flame-swordsman'].damage).toBeGreaterThan(0);
    expect(s1.log.heroStats['star-mage'].damage).toBeGreaterThan(0);
    expect(canCastCombo(s1, 'flame-meteor')).toBe(false);
  });

  it('rejects combo if either hero ultimate is cooling or hero is dead', () => {
    const s0 = makeBattle(['shadow-blade', 'storm-duelist']);
    s0.heroes[0].cooldowns[1] = 5;
    expect(canCastCombo(s0, 'shadow-thunder-slash')).toBe(false);
    const { events } = step(s0, 0.1, [{ type: 'combo', comboId: 'shadow-thunder-slash' }]);
    expect(events.some((e) => e.type === 'comboUsed')).toBe(false);

    const sDead = makeBattle(['shadow-blade', 'storm-duelist']);
    sDead.heroes[1].alive = false;
    expect(canCastCombo(sDead, 'shadow-thunder-slash')).toBe(false);
  });

  it('handles co-op comboPrep, expiry, cancel, and auto-cancel on solo ultimate', () => {
    const s0 = makeBattle(['flame-swordsman', 'star-mage']);
    const { state: s1, events: ev1 } = step(s0, 0.1, [
      { type: 'comboPrep', comboId: 'flame-meteor', heroId: 'flame-swordsman', playerId: 'p1' },
    ]);
    expect(ev1.some((e) => e.type === 'comboReady' && e.comboId === 'flame-meteor')).toBe(true);
    expect(s1.comboPrep).toMatchObject({ comboId: 'flame-meteor', playerId: 'p1' });

    // Serializes & hydrates cleanly across co-op network snapshots
    const hydrated = hydrateState(serializeState(s1));
    expect(hydrated.comboPrep).toMatchObject({ comboId: 'flame-meteor', playerId: 'p1' });

    // Solo ultimate by partner clears comboPrep
    const { state: sSolo } = step(s1, 0.1, [{ type: 'cast', heroId: 'star-mage', skillIndex: 1 }]);
    expect(sSolo.comboPrep).toBeNull();

    // Explicit cancel clears comboPrep
    const { state: sCancel } = step(s1, 0.1, [{ type: 'comboCancel', comboId: 'flame-meteor' }]);
    expect(sCancel.comboPrep).toBeNull();

    // Expiry clears comboPrep after COMBO_PREP_SECONDS
    const { state: sExp } = step(s1, COMBO_PREP_SECONDS + 0.5, []);
    expect(sExp.comboPrep).toBeNull();
  });

  it('distinguishes single-owner/AI vs two-human-owner combos in co-op', () => {
    const combo = COMBO_BY_ID['flame-meteor'];
    const twoHumans = { 'flame-swordsman': 'p1', 'star-mage': 'p2' };
    expect(comboControlForPlayer(combo, twoHumans, 'p1', true)).toEqual({
      controllableHeroes: ['flame-swordsman'],
      needsPartner: true,
    });
    expect(comboControlForPlayer(combo, twoHumans, 'p3', false)).toEqual({
      controllableHeroes: [],
      needsPartner: true,
    });

    const withAi = { 'flame-swordsman': 'p1', 'star-mage': null };
    expect(comboControlForPlayer(combo, withAi, 'p1', true)).toEqual({
      controllableHeroes: ['flame-swordsman', 'star-mage'],
      needsPartner: false,
    });
  });
});
