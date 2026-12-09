import { afterEach, beforeEach } from 'vitest';
import { availableCombos, isComboUnlocked, DEFENSE_EFFECT_TYPES } from '../../src/data/combos.js';
import { prepCombo } from '../../src/engine/skills.js';
import { FIXTURE_COMBO, FIXTURE_COMBO_ID, installFixtureCombo } from '../combo-fixture.js';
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

describe('chapter 4 combos', () => {
  const NEW_IDS = ['sun-moon', 'thorn-breaker', 'star-shadow'];
  const SEAL = { kind: 'seal', value: 0, remaining: 8, cleansable: true };
  const DOT = { kind: 'dot', value: 0.1, remaining: 9, cleansable: true, sourceAtk: 100 };
  const HURT_HP = 100;
  const CAST_TIME = 3;
  const bossHp = (s) => s.enemies[0].hp;

  it('adds three new combos with valid heroes, and each is found for a party holding its pair', () => {
    expect(COMBOS).toHaveLength(8);
    expect(COMBOS.map((c) => c.id)).toEqual(expect.arrayContaining(NEW_IDS));
    for (const id of NEW_IDS) {
      const combo = COMBO_BY_ID[id];
      for (const heroId of combo.heroes) expect(HERO_BY_ID[heroId]).toBeTruthy();
      expect(SOUNDS[combo.fx.sound]).toBeTruthy();
      expect(activeCombosForParty(['shield-knight', ...combo.heroes]).map((c) => c.id)).toContain(id);
    }
  });

  it('sun-moon heals a damaged ally, removes a cleansable dot and damages the boss', () => {
    const s0 = makeBattle(['moon-mystic', 'dawn-priest', 'shield-knight']);
    const knight = s0.heroes[2];
    knight.hp = HURT_HP;
    knight.statuses.push({ ...DOT });
    const { state } = step(s0, 0.1, [{ type: 'combo', comboId: 'sun-moon' }]);
    expect(state.heroes[2].hp).toBeGreaterThan(HURT_HP);
    expect(state.heroes[2].statuses.some((st) => st.kind === 'dot')).toBe(false);
    expect(bossHp(state)).toBeLessThan(bossHp(s0));
  });

  it('thorn-breaker cleanses allies, mitigates and hits harder during a boss cast', () => {
    const party = ['curse-breaker', 'forest-guardian'];
    const calm = makeBattle(party);
    calm.heroes[1].statuses.push({ ...DOT });
    const casting = makeBattle(party);
    casting.boss.cast = { abilityId: 'x', remaining: CAST_TIME, total: CAST_TIME, targetIds: [] };
    const act = [{ type: 'combo', comboId: 'thorn-breaker' }];
    const { state: a } = step(calm, 0.1, act);
    const { state: b } = step(casting, 0.1, act);
    expect(a.heroes[1].statuses.some((st) => st.kind === 'dot')).toBe(false);
    expect(a.heroes[1].statuses.some((st) => st.kind === 'mitigate')).toBe(true);
    expect(bossHp(b)).toBeLessThan(bossHp(a));
  });

  it('star-shadow hurts more during a boss cast and buffs the party', () => {
    const party = ['void-walker', 'starlight-bard'];
    const calm = makeBattle(party);
    const casting = makeBattle(party);
    casting.boss.cast = { abilityId: 'x', remaining: CAST_TIME, total: CAST_TIME, targetIds: [] };
    const act = [{ type: 'combo', comboId: 'star-shadow' }];
    const { state: a } = step(calm, 0.1, act);
    const { state: b } = step(casting, 0.1, act);
    expect(bossHp(a)).toBeLessThan(bossHp(calm));
    expect(bossHp(b)).toBeLessThan(bossHp(a));
    for (const kind of ['atkUp', 'haste']) {
      expect(a.heroes.every((h) => h.statuses.some((st) => st.kind === kind))).toBe(true);
    }
  });

  it('a sealed partner blocks each new combo', () => {
    for (const id of NEW_IDS) {
      for (const index of [0, 1]) {
        const s = makeBattle(COMBO_BY_ID[id].heroes);
        expect(canCastCombo(s, id)).toBe(true);
        s.heroes[index].statuses.push({ ...SEAL });
        expect(canCastCombo(s, id)).toBe(false);
      }
    }
  });
});

describe('需解鎖的守護連攜', () => {
  let remove;
  beforeEach(() => { remove = installFixtureCombo(); });
  afterEach(() => remove());
  const party = ['shield-knight', 'dawn-priest', 'star-mage'];
  const battleWith = (unlockedCombos) => {
    const base = makeBattle(party);
    return createBattle({
      seed: 42, boss: BOSS_BY_ID['stone-golem'], unlockedCombos,
      heroes: base.heroes.map((h) => ({ def: h.def, maxHp: h.maxHp, atk: h.atk, skillLevels: [1, 1] })),
    });
  };

  it('isComboUnlocked 與 availableCombos', () => {
    expect(DEFENSE_EFFECT_TYPES).toEqual(['heal', 'shield', 'status', 'cleanse']);
    expect(isComboUnlocked(COMBO_BY_ID['flame-meteor'], [])).toBe(true);
    expect(isComboUnlocked(FIXTURE_COMBO, [])).toBe(false);
    expect(isComboUnlocked(FIXTURE_COMBO, [FIXTURE_COMBO_ID])).toBe(true);
    expect(availableCombos(party, []).map((c) => c.id)).not.toContain(FIXTURE_COMBO_ID);
    expect(availableCombos(party, [FIXTURE_COMBO_ID]).map((c) => c.id)).toContain(FIXTURE_COMBO_ID);
    expect(availableCombos(['flame-swordsman', 'star-mage'], []).map((c) => c.id)).toEqual(['flame-meteor']);
  });
  it('createBattle 存一份新的 unlockedCombos,預設空陣列', () => {
    const list = [FIXTURE_COMBO_ID];
    const state = battleWith(list);
    expect(state.unlockedCombos).toEqual(list);
    expect(state.unlockedCombos).not.toBe(list);
    expect(makeBattle(party).unlockedCombos).toEqual([]);
  });
  it('鎖住時不能準備也不能施放,不耗大招冷卻', () => {
    const state = battleWith([]);
    expect(canCastCombo(state, FIXTURE_COMBO_ID)).toBe(false);
    expect(prepCombo(structuredClone(state), { comboId: FIXTURE_COMBO_ID, heroId: 'shield-knight', playerId: 'p' })).toEqual([]);
    const { state: after, events } = step(state, 0.1, [{ type: 'combo', comboId: FIXTURE_COMBO_ID }]);
    expect(events.some((e) => e.type === 'comboUsed' || e.type === 'comboPrep')).toBe(false);
    expect(after.heroes.map((h) => h.cooldowns[1])).toEqual([0, 0, 0]);
  });
  it('解鎖後可以施放', () => {
    const { events } = step(battleWith([FIXTURE_COMBO_ID]), 0.1, [{ type: 'combo', comboId: FIXTURE_COMBO_ID }]);
    expect(events.some((e) => e.type === 'comboUsed' && e.comboId === FIXTURE_COMBO_ID)).toBe(true);
  });
  it('原本的連攜在 unlockedCombos 為空時照常可用', () => {
    const s0 = makeBattle(['flame-swordsman', 'star-mage']);
    expect(canCastCombo(s0, 'flame-meteor')).toBe(true);
  });
  it('快照來回保留 unlockedCombos', () => {
    const back = hydrateState(serializeState(battleWith([FIXTURE_COMBO_ID])));
    expect(back.unlockedCombos).toEqual([FIXTURE_COMBO_ID]);
    expect(canCastCombo(back, FIXTURE_COMBO_ID)).toBe(true);
  });
});
