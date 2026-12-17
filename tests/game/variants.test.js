import { describe, it, expect, afterEach } from 'vitest';
import { HEROES, HERO_BY_ID, VARIANT_HERO_IDS, heroDefFor } from '../../src/data/heroes.js';
import { validateHero, validateSkill } from '../../src/data/validate.js';
import { createNewSave, sanitizeSave } from '../../src/save/schema.js';
import * as party from '../../src/game/party.js';
import { createBattle } from '../../src/engine/state.js';
import { resolveSkill } from '../../src/engine/skills.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { setLang } from '../../src/i18n/index.js';

const IDS = [
  'shield-knight', 'dawn-priest', 'gale-ranger', 'void-walker', 'tide-warden',
  'winter-berserker', 'forest-guardian', 'moon-mystic', 'ember-gunner',
];
const starters = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];

const withHero = (save, id, patch) => ({ ...save, heroes: { ...save.heroes, [id]: { ...save.heroes[id], ...patch } } });
const knightSave = (featureOn) => {
  const base = createNewSave(0);
  const chosen = withHero(base, 'shield-knight', { useVariant: true });
  return { ...chosen, features: { ...chosen.features, skillVariants: featureOn } };
};

afterEach(() => setLang('zh-Hant'));

describe('variant data', () => {
  it('lists exactly the nine variant heroes in roster order', () => {
    expect(VARIANT_HERO_IDS).toEqual(HEROES.map((h) => h.id).filter((id) => IDS.includes(id)));
    expect([...VARIANT_HERO_IDS].sort()).toEqual([...IDS].sort());
    expect(HEROES.filter((h) => h.variant).map((h) => h.id).sort()).toEqual([...IDS].sort());
  });
  it('every variant passes the quick-skill checks and has an id', () => {
    for (const id of VARIANT_HERO_IDS) {
      const { variant } = HERO_BY_ID[id];
      expect(validateSkill(variant, 0), id).toEqual([]);
      expect(typeof variant.id).toBe('string');
    }
  });
  it('validateHero reports a bad variant', () => {
    const bad = Object.defineProperties({}, Object.getOwnPropertyDescriptors(HERO_BY_ID['void-walker']));
    bad.variant = { ...HERO_BY_ID['void-walker'].variant, cooldown: 13 };
    expect(validateHero(bad).length).toBeGreaterThan(0);
  });
});

describe('heroDefFor', () => {
  it('caches the variant def with the variant first and the base ultimate second', () => {
    const def = heroDefFor('void-walker', true);
    expect(heroDefFor('void-walker', true)).toBe(def);
    expect(def.skills[0]).toBe(HERO_BY_ID['void-walker'].variant);
    expect(def.skills[1]).toBe(HERO_BY_ID['void-walker'].skills[1]);
    expect(def.variantActive).toBe(true);
  });
  it('falls back to the base def', () => {
    expect(heroDefFor('void-walker', false)).toBe(HERO_BY_ID['void-walker']);
    expect(heroDefFor('flame-swordsman', true)).toBe(HERO_BY_ID['flame-swordsman']);
    expect(heroDefFor('nope', true)).toBeUndefined();
  });
  it('keeps following the language after it is cached', () => {
    setLang('en');
    const def = heroDefFor('void-walker', true);
    expect(def.name).toBe('Void Walker');
    expect(def.skills[0].name).toBe('Void Snap');
    setLang('zh-Hant');
    expect(def.name).toBe(HERO_BY_ID['void-walker'].name);
    expect(def.skills[0].name).toBe('虛空閃擊');
  });
});

describe('save field', () => {
  it('a new save has useVariant false everywhere', () => {
    for (const record of Object.values(createNewSave(0).heroes)) expect(record.useVariant).toBe(false);
  });
  it('keeps true only on variant heroes and only as a boolean', () => {
    const raw = createNewSave(0);
    raw.heroes['void-walker'] = { ...raw.heroes['void-walker'], useVariant: true };
    raw.heroes['moon-mystic'] = { ...raw.heroes['moon-mystic'], useVariant: 'yes' };
    raw.heroes['flame-swordsman'] = { ...raw.heroes['flame-swordsman'], useVariant: true };
    const { save } = sanitizeSave(raw, 0);
    expect(save.heroes['void-walker'].useVariant).toBe(true);
    expect(save.heroes['moon-mystic'].useVariant).toBe(false);
    expect(save.heroes['flame-swordsman'].useVariant).toBe(false);
  });
  it('an old save without the field loads', () => {
    const raw = createNewSave(0);
    for (const id of Object.keys(raw.heroes)) delete raw.heroes[id].useVariant;
    delete raw.features.skillVariants;
    const result = sanitizeSave(raw, 0);
    expect(result.ok).toBe(true);
    expect(result.save.heroes['shield-knight'].useVariant).toBe(false);
    expect(result.save.features.skillVariants).toBe(false);
  });
});

describe('chooseVariant', () => {
  const unlocked = withHero(createNewSave(0), 'void-walker', { unlocked: true });
  it('stores the choice on a new save', () => {
    const before = JSON.stringify(unlocked);
    const result = party.chooseVariant(unlocked, 'void-walker', true);
    expect(result.ok).toBe(true);
    expect(result.save.heroes['void-walker'].useVariant).toBe(true);
    expect(JSON.stringify(unlocked)).toBe(before);
  });
  it('refuses a hero without a variant, an unknown id and a locked hero', () => {
    expect(party.chooseVariant(unlocked, 'flame-swordsman', true)).toEqual({ ok: false, reason: 'noVariant' });
    expect(party.chooseVariant(unlocked, 'nope', true)).toEqual({ ok: false, reason: 'unknown' });
    expect(party.chooseVariant(createNewSave(0), 'void-walker', true)).toEqual({ ok: false, reason: 'locked' });
  });
});

describe('battle with a chosen variant', () => {
  const base = { bossId: 'goblin-chief', partyIds: starters, inspireStacks: 0, seed: 1 };
  const knight = (cfg) => cfg.heroes.find((h) => h.def.id === 'shield-knight');
  const bossDef = { info: { required: ['cleanse'] } };

  it('ignores the choice while the feature is locked', () => {
    const save = knightSave(false);
    expect(knight(party.buildBattleConfig({ save, ...base })).def).toBe(HERO_BY_ID['shield-knight']);
    expect(party.partyCoverage(starters, bossDef, save).missingRequired).toEqual(['cleanse']);
    expect(party.usesVariant(save, 'shield-knight')).toBe(false);
  });
  it('uses the variant once unlocked, for the battle and the coverage', () => {
    const save = knightSave(true);
    const cfg = party.buildBattleConfig({ save, ...base });
    expect(knight(cfg).def).toBe(heroDefFor('shield-knight', true));
    expect(party.partyCoverage(starters, bossDef, save).missingRequired).toEqual([]);
    expect(party.partyCoverage(starters, bossDef).missingRequired).toEqual(['cleanse']);
    const state = createBattle({ ...cfg, boss: BOSS_BY_ID['goblin-chief'] });
    expect(state.heroes.find((h) => h.id === 'shield-knight').skillVariant).toBe(true);
    expect(state.heroes.find((h) => h.id === 'flame-swordsman').skillVariant).toBe(false);
  });
  it('shares the quick-skill upgrade level', () => {
    const def = heroDefFor('void-walker', true);
    const base1 = resolveSkill(def.skills[0], 1);
    const lv3 = resolveSkill(def.skills[0], 3);
    expect(lv3.effects[0].power).toBeCloseTo(base1.effects[0].power * 1.3);
    expect(lv3.cooldown).toBe(def.skills[0].cooldown - 1);
    const minimum = HERO_BY_ID['moon-mystic'].variant;
    expect(resolveSkill(minimum, 3).cooldown).toBeGreaterThanOrEqual(7);
  });
});
