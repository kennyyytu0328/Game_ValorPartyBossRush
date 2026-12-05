import { describe, it, expect } from 'vitest';
import { BOSSES } from '../../src/data/bosses.js';
import { HEROES } from '../../src/data/heroes.js';
import { CHAPTER_BY_ID, playableChapters } from '../../src/data/chapters.js';
import { HUB_SCENE, chapterScene } from '../../src/ui/3d/palette.js';
import {
  BOSS_LOOK, MINION_LOOK, CHAPTER_LOOK, PROP_KEEP_OUT, bossLook, minionLook, chapterLook,
} from '../../src/ui/3d/appearance.js';
import { SCENE_RECIPES, ROLE_NAMES } from '../../src/ui/3d/scene-recipes.js';
import { ENEMY_BUILDERS } from '../../src/ui/3d/models.js';
import { HERO_STYLE } from '../../src/ui/3d/hero-styles.js';
import { ENV_PRESETS, PROP_BUILDERS } from '../../src/ui/3d/environments.js';
import {
  GROUND_THEMES, GROUND_PAINTERS, SURFACE_KINDS, LIQUID_KINDS, createArenaGroundTexture, createLiquidTexture, liquidPalette,
} from '../../src/ui/3d/textures.js';
import { buildSlabs } from '../../src/ui/3d/textures/ground-painters.js';
import { mixHex } from '../../src/ui/3d/palette.js';
import { PROJ_STYLE } from '../../src/ui/3d/battle-scene.js';
import { BOSS_THEME } from '../../src/ui/3d/showcase.js';
import { CHAPTER_TRACKS } from '../../src/ui/audio/bgm.js';

const TRACK_STEPS = 8;
const MINION_IDS = [...new Set(BOSSES.flatMap((b) => Object.keys(b.minions ?? {})))];

describe('boss appearance tables', () => {
  it.each(BOSSES.map((b) => b.id))('%s has a complete appearance record', (id) => {
    expect(BOSS_LOOK[id]).toBeDefined();
    expect(ENV_PRESETS[id] ?? SCENE_RECIPES[id]).toBeDefined();
    expect(GROUND_THEMES[id]).toBeDefined();
    expect(BOSS_THEME[id]).toBeDefined();
    expect(typeof ENEMY_BUILDERS[BOSS_LOOK[id].model]).toBe('function');
  });

  it('every BOSS_LOOK prop kind is a key of PROP_BUILDERS', () => {
    const kinds = Object.values(BOSS_LOOK).flatMap((look) => look.props.map((p) => p.kind));
    expect(kinds.length).toBeGreaterThan(0);
    for (const kind of kinds) expect(typeof PROP_BUILDERS[kind]).toBe('function');
  });

  it.each(Object.keys(BOSS_LOOK))('%s has at least one arena prop', (id) => {
    expect(BOSS_LOOK[id].props.length).toBeGreaterThan(0);
  });

  it.each(MINION_IDS)('minion %s has a look and a builder', (id) => {
    expect(MINION_LOOK[id]).toBeDefined();
    expect(typeof ENEMY_BUILDERS[MINION_LOOK[id].model]).toBe('function');
  });
});

describe('chapter appearance tables', () => {
  it.each(playableChapters().map((c) => c.id))('chapter %s is fully described', (id) => {
    expect(CHAPTER_LOOK[id]).toBeDefined();
    expect(CHAPTER_TRACKS[id].bass).toHaveLength(TRACK_STEPS);
    expect(CHAPTER_TRACKS[id].arp).toHaveLength(TRACK_STEPS);
    expect(CHAPTER_BY_ID[id]).toBeDefined();
    expect(chapterScene(id)).not.toBe(HUB_SCENE);
    expect(GROUND_THEMES[CHAPTER_LOOK[id].map.groundKey]).toBeDefined();
  });
});

describe('map surface textures', () => {
  const maps = Object.entries(CHAPTER_LOOK).map(([id, look]) => [id, look.map]);

  it.each(maps)('chapter %s uses surface kinds that are actually drawn', (_id, map) => {
    expect(SURFACE_KINDS).toContain(map.rockTexture);
    if (map.crownTexture !== 'rock') expect(SURFACE_KINDS).toContain(map.crownTexture);
  });
});

describe('arena prop placement', () => {
  const FRONT_Z = 4.5;
  const FRONT_MIN_X = 6.5;
  const spotsOf = (id) => BOSS_LOOK[id].props.flatMap((p) => (p.spots ?? []).map((spot) => [p.kind, spot]));

  it.each(Object.keys(BOSS_LOOK))('%s keeps props out of the stand area and the camera line', (id) => {
    for (const [kind, [x, z]] of spotsOf(id)) {
      expect(Math.hypot(x, z), `${kind} at ${x},${z}`).toBeGreaterThanOrEqual(PROP_KEEP_OUT);
      if (z > FRONT_Z) expect(Math.abs(x), `${kind} at ${x},${z}`).toBeGreaterThanOrEqual(FRONT_MIN_X);
    }
  });

  it.each(['stone-golem', 'void-mage'])('%s uses at least four distinct prop kinds', (id) => {
    expect(new Set(BOSS_LOOK[id].props.map((p) => p.kind)).size).toBeGreaterThanOrEqual(4);
  });

  it.each(['stone-golem', 'void-mage'])('%s has a shaped liquid with a position', (id) => {
    const { shape, at } = BOSS_LOOK[id].liquid;
    expect(['pond', 'river']).toContain(shape);
    expect(at).toHaveLength(2);
  });
});

describe('boss arena textures', () => {
  it.each(Object.keys(BOSS_LOOK))('%s liquid and prop textures are kinds that are actually drawn', (id) => {
    expect(LIQUID_KINDS).toContain(BOSS_LOOK[id].liquid.kind);
    for (const prop of BOSS_LOOK[id].props) {
      if (prop.texture !== undefined) expect(SURFACE_KINDS).toContain(prop.texture);
    }
  });
});

describe('ground painters', () => {
  it.each(Object.keys(GROUND_THEMES))('%s names a painter that exists', (id) => {
    expect(Object.keys(GROUND_PAINTERS)).toContain(GROUND_THEMES[id].layout);
  });

  it('the two samples use their own layouts', () => {
    expect(GROUND_THEMES['stone-golem'].layout).toBe('meadow');
    expect(GROUND_THEMES['void-mage'].layout).toBe('void');
  });
});

describe('hero projectile styles', () => {
  const rangedHeroes = HEROES.filter((h) => HERO_STYLE[h.id].ranged).map((h) => h.id);

  it('there are ranged heroes to check', () => {
    expect(rangedHeroes.length).toBeGreaterThan(0);
  });
  it.each(rangedHeroes)('ranged hero %s has an explicit projectile style', (id) => {
    expect(PROJ_STYLE[id]).toBeDefined();
  });
});

describe('hero styles', () => {
  it.each(HEROES.map((h) => h.id))('%s has a style', (id) => {
    expect(HERO_STYLE[id]).toBeDefined();
  });
});

describe('lookup helpers', () => {
  it('return records for known ids', () => {
    expect(bossLook('spore-king')).toBe(BOSS_LOOK['spore-king']);
    expect(minionLook('goblin')).toBe(MINION_LOOK.goblin);
    expect(chapterLook(1)).toBe(CHAPTER_LOOK[1]);
  });

  it('throw on a missing record instead of falling back', () => {
    expect(() => bossLook('nope')).toThrow('missing appearance: boss nope');
    expect(() => minionLook('nope')).toThrow('missing appearance: minion nope');
    expect(() => chapterLook(99)).toThrow('missing appearance: chapter 99');
  });
});

// Scenes with a recipe take every colour from it: their appearance rows name roles, never hex values.
const RECIPE_SCENES = Object.keys(SCENE_RECIPES).filter((id) => id in BOSS_LOOK);
const COLOUR_KEYS = ['color', 'cap', 'glow', 'tint', 'accent'];

function numericColourPaths(node, path = []) {
  if (node === null || typeof node !== 'object') return [];
  return Object.entries(node).flatMap(([key, value]) => {
    const here = [...path, key];
    if (COLOUR_KEYS.includes(key) && typeof value === 'number') return [here.join('.')];
    return numericColourPaths(value, here);
  });
}

describe('recipe scenes take every colour from their recipe', () => {
  it('covers both samples', () => {
    expect(RECIPE_SCENES.sort()).toEqual(['stone-golem', 'void-mage']);
  });

  it.each(RECIPE_SCENES)('%s BOSS_LOOK row holds no numeric colour', (id) => {
    expect(numericColourPaths(BOSS_LOOK[id])).toEqual([]);
  });

  it.each(RECIPE_SCENES)('%s prop colours name a recipe role', (id) => {
    for (const prop of BOSS_LOOK[id].props) {
      if (prop.color !== undefined) expect(ROLE_NAMES, `${prop.kind}.color`).toContain(prop.color);
    }
  });

  it.each(RECIPE_SCENES)('%s GROUND_THEMES row is exactly { seed, layout }', (id) => {
    expect(Object.keys(GROUND_THEMES[id]).sort()).toEqual(['layout', 'seed']);
  });

  it('the star liquid kind is gone', () => {
    expect(LIQUID_KINDS).not.toContain('star');
  });

  it.each(RECIPE_SCENES)('%s liquid palette is built from liquidColor', (id) => {
    const recipe = SCENE_RECIPES[id];
    const palette = liquidPalette(recipe);
    expect(palette.mid).toBe(`#${recipe.liquidColor.toString(16).padStart(6, '0')}`);
    expect(palette.base).not.toBe(palette.mid);
    expect(palette.hi).not.toBe(palette.mid);
    expect(palette.sparkle).toBe(recipe.tone === 'dark');
  });

  it('a different liquidColor gives a different palette', () => {
    const other = { ...SCENE_RECIPES['stone-golem'], liquidColor: mixHex(SCENE_RECIPES['stone-golem'].liquidColor, 0xff0000, 0.5) };
    expect(liquidPalette(other)).not.toEqual(liquidPalette(SCENE_RECIPES['stone-golem']));
  });
});

describe('missing appearance data throws instead of falling back', () => {
  it('an unknown ground theme', () => {
    expect(() => createArenaGroundTexture('nope')).toThrow('missing appearance: ground theme nope');
  });

  it('an unknown liquid kind', () => {
    expect(() => createLiquidTexture('nope')).toThrow('missing appearance: liquid kind nope');
  });

  it('an unknown slab layout', () => {
    expect(() => buildSlabs('nope')).toThrow('missing appearance: ground layout nope');
  });
});
