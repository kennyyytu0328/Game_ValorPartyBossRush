import { describe, it, expect } from 'vitest';
import {
  hueOf, hueDistance, saturationOf, luminanceOf, mixHex, stoneTint, crystalHues, isNeutral, chromaOf, NEUTRAL_CHROMA,
} from '../../src/ui/3d/palette.js';
import { SCENE_RECIPES, ROLE_NAMES, sceneRecipe, roleColour } from '../../src/ui/3d/scene-recipes.js';
import { SKY_MOTIFS } from '../../src/ui/3d/textures/sky.js';

const TONES = ['bright', 'mid', 'dark'];
const FIELDS = [
  'tone', 'dominant', 'secondaryA', 'secondaryB', 'accent', 'skyTop', 'skyHorizon',
  'key', 'fill', 'rim', 'fogDensity', 'particleColor', 'liquidColor', 'ringColor',
];
const DARK_SKY_MAX_CHANNEL = 0x60;
const BRIGHT_HORIZON_MIN = 0.35;
const MID_HORIZON_MIN = 0.12;
const WARM_MAX_HUE = 70;
const WARM_MIN_HUE = 320;
const COOL_MIN_HUE = 160;
const COOL_MAX_HUE = 280;
const channels = (hex) => [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
const NEUTRAL_LUMINANCE_GAP = 0.15;
const DOMINANT_SECONDARY_HUE_GAP = 60;
const DOMINANT_ACCENT_HUE_GAP = 40;
const KEY_FILL_HUE_GAP = 40;
const NEUTRALS = [0x808080, 0xf4f6f8, 0x3a4250, 0xeef4f8, 0xe8f0f8, 0xf0f4fa];
const COLOURED = [0x4a5a70, 0x2f4a3a, 0x1f3a2a, 0x9cc8e8];
const SNOW = 0xeef4f8;
const ICE = 0x9cc8e8;
// A neutral colour has no usable hue, so it is never warm or cool.
const isWarm = (hex) => !isNeutral(hex) && (hueOf(hex) <= WARM_MAX_HUE || hueOf(hex) >= WARM_MIN_HUE);
const isCool = (hex) => !isNeutral(hex) && hueOf(hex) >= COOL_MIN_HUE && hueOf(hex) <= COOL_MAX_HUE;
// Two colours are "apart" by hue, unless either is neutral: then by luminance.
const apart = (a, b, minHue) => (isNeutral(a) || isNeutral(b)
  ? Math.abs(luminanceOf(a) - luminanceOf(b)) >= NEUTRAL_LUMINANCE_GAP
  : hueDistance(a, b) >= minHue);

describe('colour maths', () => {
  it('hueOf, hueDistance and luminanceOf give exact values on the primaries', () => {
    expect(hueOf(0xff0000)).toBe(0);
    expect(hueOf(0x00ff00)).toBe(120);
    expect(hueDistance(0xff0000, 0x0000ff)).toBe(120);
    expect(luminanceOf(0xffffff)).toBe(1);
    expect(luminanceOf(0x000000)).toBe(0);
  });

  it('hueDistance wraps around the circle and never exceeds 180', () => {
    expect(hueDistance(0xff0000, 0xff0001)).toBeLessThan(1);
    expect(hueDistance(0xff0000, 0x00ffff)).toBe(180);
  });

  it('saturationOf is 0 for greys and 1 for pure colours', () => {
    expect(saturationOf(0x808080)).toBe(0);
    expect(saturationOf(0xff0000)).toBe(1);
  });
});

describe('neutral colours', () => {
  it('chromaOf is exact on the extremes', () => {
    expect(chromaOf(0x000000)).toBe(0);
    expect(chromaOf(0xffffff)).toBe(0);
    expect(chromaOf(0xff0000)).toBeGreaterThan(0.25);
  });

  it('greys, near-whites, slate and snow are neutral; basalt, pine and ice are not', () => {
    expect(NEUTRAL_CHROMA).toBe(0.03);
    NEUTRALS.forEach((hex) => expect(isNeutral(hex), hex.toString(16)).toBe(true));
    COLOURED.forEach((hex) => expect(isNeutral(hex), hex.toString(16)).toBe(false));
  });

  it('a neutral colour is neither warm nor cool, whatever its tiny channel difference gives', () => {
    NEUTRALS.forEach((hex) => {
      expect(isWarm(hex)).toBe(false);
      expect(isCool(hex)).toBe(false);
    });
  });

  it('apart judges a neutral by luminance and never by hue', () => {
    // Same luminance, hue of the tiny tint about 150 degrees apart: not apart.
    expect(apart(0x808080, 0x7e8082, DOMINANT_SECONDARY_HUE_GAP)).toBe(false);
    expect(apart(0x3a4250, 0xf4f6f8, DOMINANT_SECONDARY_HUE_GAP)).toBe(true);
    expect(apart(0xff0000, 0xff0102, DOMINANT_SECONDARY_HUE_GAP)).toBe(false);
  });

  it('snow against blue ice passes through the luminance branch, not the hue one', () => {
    expect(hueDistance(SNOW, ICE)).toBeLessThan(DOMINANT_SECONDARY_HUE_GAP);
    expect(apart(SNOW, ICE, DOMINANT_SECONDARY_HUE_GAP)).toBe(true);
    expect(apart(SNOW, 0xe0e8f0, DOMINANT_SECONDARY_HUE_GAP)).toBe(false);
  });
});

describe('scene recipes', () => {
  it('holds every chapter and the hub', () => {
    expect(Object.keys(SCENE_RECIPES).sort()).toEqual([
      'abyss-assassin', 'abyss-gargoyle', 'abyss-leviathan', 'abyss-siren', 'bog-crocodile', 'coral-crab', 'fallen-angel', 'flame-shaman', 'frost-wyrm', 'frost-yeti',
      'goblin-chief', 'hub', 'ice-lich', 'lava-colossus', 'magma-dragon', 'plague-matron', 'spore-king', 'sticky-slime', 'stone-golem', 'storm-hawk-knight', 'temple-warden', 'void-mage',
    ]);
    expect(SCENE_RECIPES['stone-golem'].tone).toBe('bright');
    expect(SCENE_RECIPES['void-mage'].tone).toBe('dark');
    expect(SCENE_RECIPES.hub.tone).toBe('dark');
  });

  it('sceneRecipe returns the record and throws on a missing id', () => {
    expect(sceneRecipe('stone-golem')).toBe(SCENE_RECIPES['stone-golem']);
    expect(() => sceneRecipe('nope')).toThrow('missing appearance: scene nope');
  });

  it('records are frozen all the way down', () => {
    expect(Object.isFrozen(SCENE_RECIPES)).toBe(true);
    Object.values(SCENE_RECIPES).forEach((r) => {
      expect(Object.isFrozen(r)).toBe(true);
      ['key', 'fill', 'rim'].forEach((k) => expect(Object.isFrozen(r[k])).toBe(true));
    });
  });

  describe.each(Object.keys(SCENE_RECIPES))('%s', (id) => {
    const r = SCENE_RECIPES[id];
    const roles = [r.dominant, r.secondaryA, r.secondaryB, r.accent];

    it('has every field and a known tone', () => {
      FIELDS.forEach((f) => expect(r[f], f).toBeDefined());
      expect(TONES).toContain(r.tone);
      expect(r.key.color).toBeDefined();
      expect(r.key.intensity).toBeGreaterThan(0);
      expect(r.fill.sky).toBeDefined();
      expect(r.fill.ground).toBeDefined();
      expect(r.fill.intensity).toBeGreaterThan(0);
      expect(r.rim.color).toBeDefined();
      expect(r.rim.intensity).toBeGreaterThan(0);
    });

    it('names a known sky motif when it has one', () => {
      if (r.skyMotif !== undefined) expect(SKY_MOTIFS).toContain(r.skyMotif);
    });

    it('spreads the four role colours around the hue wheel', () => {
      expect(apart(r.dominant, r.secondaryA, DOMINANT_SECONDARY_HUE_GAP)).toBe(true);
      expect(apart(r.dominant, r.accent, DOMINANT_ACCENT_HUE_GAP)).toBe(true);
      expect(saturationOf(r.accent)).toBeGreaterThanOrEqual(0.5);
    });

    it('mixes at least one warm and one cool role colour', () => {
      expect(roles.some(isWarm)).toBe(true);
      expect(roles.some(isCool)).toBe(true);
    });

    it('splits warm and cool light between key and fill', () => {
      expect(hueDistance(r.key.color, r.fill.sky)).toBeGreaterThanOrEqual(KEY_FILL_HUE_GAP);
    });

    it('follows its tone in the sky', () => {
      if (r.tone === 'bright') expect(luminanceOf(r.skyHorizon)).toBeGreaterThanOrEqual(BRIGHT_HORIZON_MIN);
      if (r.tone === 'dark') channels(r.skyTop).forEach((c) => expect(c).toBeLessThanOrEqual(DARK_SKY_MAX_CHANNEL));
      if (r.tone === 'mid') {
        expect(luminanceOf(r.skyHorizon)).toBeGreaterThanOrEqual(MID_HORIZON_MIN);
        expect(luminanceOf(r.skyHorizon)).toBeLessThanOrEqual(BRIGHT_HORIZON_MIN);
      }
    });

    it('is lighter at the horizon than at the top', () => {
      expect(luminanceOf(r.skyHorizon)).toBeGreaterThan(luminanceOf(r.skyTop));
    });
  });
});

describe('role colours and shared tints', () => {
  const recipe = SCENE_RECIPES['stone-golem'];

  it('roleColour reads the four roles and throws on anything else', () => {
    expect(ROLE_NAMES).toEqual(['dominant', 'secondaryA', 'secondaryB', 'accent']);
    ROLE_NAMES.forEach((role) => expect(roleColour(recipe, role)).toBe(recipe[role]));
    expect(() => roleColour(recipe, 0xff0000)).toThrow('missing appearance: colour role');
    expect(() => roleColour(recipe, 'skyTop')).toThrow('missing appearance: colour role skyTop');
    expect(() => roleColour(recipe, undefined)).toThrow('missing appearance: colour role');
  });

  it('stoneTint follows the tone and crystalHues has three recipe-derived hues', () => {
    expect(stoneTint(recipe)).toBe(mixHex(recipe.secondaryA, 0xffffff, 0.12));
    expect(stoneTint(SCENE_RECIPES['void-mage'])).toBe(mixHex(SCENE_RECIPES['void-mage'].dominant, 0xffffff, 0.62));
    expect(crystalHues(recipe)).toHaveLength(3);
  });
});

describe('chapter 1 recipes', () => {
  const CHAPTER_1 = ['stone-golem', 'spore-king', 'goblin-chief'];
  const DOMINANT_MAX_GAP = 30;
  const SECONDARY_MIN_GAP = 25;
  const STEEP_KEY_MIN_ELEVATION = 70;
  const pairs = CHAPTER_1.flatMap((a, i) => CHAPTER_1.slice(i + 1).map((b) => [a, b]));

  it('names tones bright, mid and bright (1-2 is a cave with daylight from above)', () => {
    expect(CHAPTER_1.map((id) => SCENE_RECIPES[id].tone)).toEqual(['bright', 'mid', 'bright']);
  });

  it.each(pairs)('%s and %s share the chapter dominant hue within 30 degrees', (a, b) => {
    const [x, y] = [SCENE_RECIPES[a].dominant, SCENE_RECIPES[b].dominant];
    if (isNeutral(x) || isNeutral(y)) expect(apart(x, y, DOMINANT_MAX_GAP + 1)).toBe(false);
    else expect(hueDistance(x, y)).toBeLessThanOrEqual(DOMINANT_MAX_GAP);
  });

  it.each(pairs)('%s and %s differ by 25 degrees in secondaryA or secondaryB', (a, b) => {
    const [x, y] = [SCENE_RECIPES[a], SCENE_RECIPES[b]];
    expect(apart(x.secondaryA, y.secondaryA, SECONDARY_MIN_GAP) || apart(x.secondaryB, y.secondaryB, SECONDARY_MIN_GAP)).toBe(true);
  });

  it('the cave key light is cool and steep, the others keep the default angle', () => {
    const { key } = SCENE_RECIPES['spore-king'];
    expect(isCool(key.color)).toBe(true);
    const [x, y, z] = key.position;
    expect((Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI).toBeGreaterThanOrEqual(STEEP_KEY_MIN_ELEVATION);
    expect(Object.isFrozen(key.position)).toBe(true);
    expect(SCENE_RECIPES['stone-golem'].key.position).toBeUndefined();
    expect(SCENE_RECIPES['goblin-chief'].key.position).toBeUndefined();
  });

  it('the camp lights its fire amber (warm) and the cave glows teal (cool)', () => {
    expect(isWarm(SCENE_RECIPES['goblin-chief'].secondaryB)).toBe(true);
    expect(isCool(SCENE_RECIPES['spore-king'].secondaryB)).toBe(true);
  });
});

describe('chapter 2 recipes', () => {
  const CHAPTER_2 = ['lava-colossus', 'flame-shaman', 'magma-dragon'];
  const DOMINANT_MAX_GAP = 30;
  const SECONDARY_MIN_GAP = 25;
  const pairs = CHAPTER_2.flatMap((a, i) => CHAPTER_2.slice(i + 1).map((b) => [a, b]));

  it('are all dark', () => {
    expect(CHAPTER_2.map((id) => SCENE_RECIPES[id].tone)).toEqual(['dark', 'dark', 'dark']);
  });

  it.each(pairs)('%s and %s share the chapter dominant hue within 30 degrees', (a, b) => {
    const [x, y] = [SCENE_RECIPES[a].dominant, SCENE_RECIPES[b].dominant];
    if (isNeutral(x) || isNeutral(y)) expect(apart(x, y, DOMINANT_MAX_GAP + 1)).toBe(false);
    else expect(hueDistance(x, y)).toBeLessThanOrEqual(DOMINANT_MAX_GAP);
  });

  it.each(pairs)('%s and %s differ by 25 degrees in secondaryA or secondaryB', (a, b) => {
    const [x, y] = [SCENE_RECIPES[a], SCENE_RECIPES[b]];
    expect(apart(x.secondaryA, y.secondaryA, SECONDARY_MIN_GAP) || apart(x.secondaryB, y.secondaryB, SECONDARY_MIN_GAP)).toBe(true);
  });

  it('every scene has a neutral blue-grey basalt dominant and lava as its warm secondaryB', () => {
    const BLUE_MIN_HUE = 180;
    const BLUE_MAX_HUE = 260;
    CHAPTER_2.forEach((id) => {
      const { dominant } = SCENE_RECIPES[id];
      expect(isNeutral(dominant), id).toBe(true);
      expect(hueOf(dominant), id).toBeGreaterThanOrEqual(BLUE_MIN_HUE);
      expect(hueOf(dominant), id).toBeLessThanOrEqual(BLUE_MAX_HUE);
      expect(isWarm(SCENE_RECIPES[id].secondaryB), id).toBe(true);
    });
  });

  it('fogs each scene a dark, neutral cool grey, never red (the fog tints the whole floor)', () => {
    CHAPTER_2.forEach((id) => {
      const { skyHorizon, fogDensity } = SCENE_RECIPES[id];
      const [red, , blue] = [(skyHorizon >> 16) & 0xff, 0, skyHorizon & 0xff];
      expect(blue, id).toBeGreaterThanOrEqual(red);
      expect(isNeutral(skyHorizon), id).toBe(true);
      expect(fogDensity, id).toBeLessThanOrEqual(0.025);
    });
  });

  it('lights the lava warm: a warm key light and a warm liquid', () => {
    CHAPTER_2.forEach((id) => {
      expect(isWarm(SCENE_RECIPES[id].key.color), id).toBe(true);
      expect(isWarm(SCENE_RECIPES[id].liquidColor), id).toBe(true);
    });
  });
});

describe('chapter 3 recipes', () => {
  const CHAPTER_3 = ['frost-yeti', 'ice-lich', 'frost-wyrm'];
  const DOMINANT_MAX_GAP = 30;
  const SECONDARY_MIN_GAP = 25;
  const SNOW_MIN_LUMINANCE = 0.8;
  const pairs = CHAPTER_3.flatMap((a, i) => CHAPTER_3.slice(i + 1).map((b) => [a, b]));

  it('are all bright', () => {
    expect(CHAPTER_3.map((id) => SCENE_RECIPES[id].tone)).toEqual(['bright', 'bright', 'bright']);
  });

  it.each(pairs)('%s and %s share the chapter dominant within 30 degrees (snow is neutral: by luminance)', (a, b) => {
    const [x, y] = [SCENE_RECIPES[a].dominant, SCENE_RECIPES[b].dominant];
    if (isNeutral(x) || isNeutral(y)) expect(apart(x, y, DOMINANT_MAX_GAP + 1)).toBe(false);
    else expect(hueDistance(x, y)).toBeLessThanOrEqual(DOMINANT_MAX_GAP);
  });

  it.each(pairs)('%s and %s differ by 25 degrees in secondaryA or secondaryB', (a, b) => {
    const [x, y] = [SCENE_RECIPES[a], SCENE_RECIPES[b]];
    expect(apart(x.secondaryA, y.secondaryA, SECONDARY_MIN_GAP) || apart(x.secondaryB, y.secondaryB, SECONDARY_MIN_GAP)).toBe(true);
  });

  it('every scene is a snow field: a neutral, near-white dominant', () => {
    CHAPTER_3.forEach((id) => {
      expect(isNeutral(SCENE_RECIPES[id].dominant), id).toBe(true);
      expect(luminanceOf(SCENE_RECIPES[id].dominant), id).toBeGreaterThanOrEqual(SNOW_MIN_LUMINANCE);
    });
  });

  it('blue ice is the cool secondary, warm rock the warm one, dark pine the accent', () => {
    CHAPTER_3.forEach((id) => {
      const r = SCENE_RECIPES[id];
      expect(isCool(r.secondaryA), id).toBe(true);
      expect(isWarm(r.secondaryB), id).toBe(true);
      expect(luminanceOf(r.accent), id).toBeLessThan(luminanceOf(r.secondaryA));
      expect(isNeutral(r.accent), id).toBe(false);
    });
  });

  it('the ring that marks the arena stays dark enough to read on snow', () => {
    CHAPTER_3.forEach((id) => expect(luminanceOf(SCENE_RECIPES[id].ringColor), id).toBeLessThan(0.35));
  });

  it('paint no sky motif (battles paint no sky; the aurora belongs to the map)', () => {
    CHAPTER_3.forEach((id) => expect(SCENE_RECIPES[id].skyMotif, id).toBeUndefined());
  });
});

describe('chapter 4 recipes', () => {
  const CHAPTER_4 = ['abyss-gargoyle', 'abyss-assassin', 'void-mage'];
  const DOMINANT_MAX_GAP = 30;
  const SECONDARY_MIN_GAP = 25;
  const FOG_MAX_DENSITY = 0.035;
  const HORIZON_MAX_CHANNEL = 0x70;
  const pairs = CHAPTER_4.flatMap((a, i) => CHAPTER_4.slice(i + 1).map((b) => [a, b]));

  it('are all dark', () => {
    expect(CHAPTER_4.map((id) => SCENE_RECIPES[id].tone)).toEqual(['dark', 'dark', 'dark']);
  });

  it.each(pairs)('%s and %s share the chapter dominant within 30 degrees (neutral: by luminance)', (a, b) => {
    const [x, y] = [SCENE_RECIPES[a].dominant, SCENE_RECIPES[b].dominant];
    if (isNeutral(x) || isNeutral(y)) expect(apart(x, y, DOMINANT_MAX_GAP + 1)).toBe(false);
    else expect(hueDistance(x, y)).toBeLessThanOrEqual(DOMINANT_MAX_GAP);
  });

  it.each(pairs)('%s and %s differ by 25 degrees in secondaryA or secondaryB', (a, b) => {
    const [x, y] = [SCENE_RECIPES[a], SCENE_RECIPES[b]];
    expect(apart(x.secondaryA, y.secondaryA, SECONDARY_MIN_GAP) || apart(x.secondaryB, y.secondaryB, SECONDARY_MIN_GAP)).toBe(true);
  });

  it('keeps the fog dark and thin so the horizon does not tint the floor', () => {
    CHAPTER_4.forEach((id) => {
      const { skyHorizon, fogDensity } = SCENE_RECIPES[id];
      channels(skyHorizon).forEach((c) => expect(c, id).toBeLessThanOrEqual(HORIZON_MAX_CHANNEL));
      expect(fogDensity, id).toBeLessThanOrEqual(FOG_MAX_DENSITY);
    });
  });

  it('paint no sky motif (battles paint no sky)', () => {
    ['abyss-gargoyle', 'abyss-assassin'].forEach((id) => expect(SCENE_RECIPES[id].skyMotif, id).toBeUndefined());
  });
});
