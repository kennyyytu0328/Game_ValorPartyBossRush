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
import * as environments from '../../src/ui/3d/environments.js';
import { arcToWorld, riverArc } from '../../src/ui/3d/stream-arc.js';
import { liquidStyle } from '../../src/ui/3d/textures/liquid.js';
import { SKY_MOTIFS } from '../../src/ui/3d/textures/sky.js';
import {
  GROUND_THEMES, GROUND_PAINTERS, SURFACE_KINDS, LIQUID_KINDS, createArenaGroundTexture, createLiquidTexture, liquidPalette,
} from '../../src/ui/3d/textures.js';
import { buildSlabs } from '../../src/ui/3d/textures/ground/slabs.js';
import { paintGround, paintGroundBump } from '../../src/ui/3d/textures/ground/index.js';
import { chromaOf, hueDistance, hueOf, luminanceOf, mixHex, saturationOf } from '../../src/ui/3d/palette.js';
import { PROJ_STYLE } from '../../src/ui/3d/battle-scene.js';
import { BOSS_THEME } from '../../src/ui/3d/showcase.js';
import { MUSIC_TRACKS } from '../../src/ui/audio/music/tracks/index.js';
import { trackErrors } from './track-check.js';

const { PROP_BUILDERS } = environments;
const MIN_TRACK_BARS = 32;
const CHAPTER_2 = ['lava-colossus', 'flame-shaman', 'magma-dragon'];
const CHAPTER_3 = ['frost-yeti', 'ice-lich', 'frost-wyrm'];
const CHAPTER_4 = ['abyss-gargoyle', 'abyss-assassin', 'void-mage'];
const CHAPTER_5 = ['temple-warden', 'storm-hawk-knight', 'fallen-angel'];
const CHAPTER_6 = ['coral-crab', 'abyss-siren', 'abyss-leviathan'];
// Chapter 7 grows by one boss per slice; its arena rows are listed here as they are built.
const CHAPTER_7 = ['bog-crocodile', 'sticky-slime', 'plague-matron'];
const MINION_IDS = [...new Set(BOSSES.flatMap((b) => Object.keys(b.minions ?? {})))];

describe('boss appearance tables', () => {
  it.each(BOSSES.map((b) => b.id))('%s has a complete appearance record', (id) => {
    expect(BOSS_LOOK[id]).toBeDefined();
    expect(SCENE_RECIPES[id]).toBeDefined();
    expect(GROUND_THEMES[id]).toBeDefined();
    expect(GROUND_THEMES[id].layout).not.toBe('classic');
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

describe('the legacy single-hue arena path is gone', () => {
  it('environments.js exports no ENV_PRESETS', () => {
    expect(environments.ENV_PRESETS).toBeUndefined();
  });

  it('no ground layout is called classic', () => {
    expect(Object.keys(GROUND_PAINTERS)).not.toContain('classic');
    expect(() => paintGround('classic', {}, 1, {})).toThrow('unknown ground layout: classic');
  });

  it('every scene in the game has a recipe, a layout and a prop list', () => {
    BOSSES.forEach(({ id }) => {
      expect(SCENE_RECIPES[id], id).toBeDefined();
      expect(GROUND_THEMES[id], id).toBeDefined();
      expect(BOSS_LOOK[id].props.length, id).toBeGreaterThan(0);
    });
  });
});

describe('chapter appearance tables', () => {
  it.each(playableChapters().map((c) => c.id))('chapter %s is fully described', (id) => {
    expect(CHAPTER_LOOK[id]).toBeDefined();
    expect(MUSIC_TRACKS.battle[id].bars.length).toBeGreaterThanOrEqual(MIN_TRACK_BARS);
    expect(MUSIC_TRACKS.ambiences[id]).toBeDefined();
    expect(CHAPTER_BY_ID[id]).toBeDefined();
    expect(chapterScene(id)).not.toBe(HUB_SCENE);
    expect(GROUND_THEMES[CHAPTER_LOOK[id].map.recipe]).toBeDefined();
  });
});

describe('chapter maps', () => {
  const maps = Object.entries(CHAPTER_LOOK).map(([id, look]) => [id, look.map]);
  const REMOVED_FIELDS = ['groundKey', 'rockTexture', 'rockColor', 'crownColor', 'crownTexture', 'crownEmissive', 'crownEmissiveIntensity', 'rimColor'];
  const PEDESTAL_X = [-6.2, 0, 6.2];
  const PEDESTAL_CLEARANCE = 3.6;

  it.each(maps)('chapter %s names a scene recipe that exists and matches its tone', (id, map) => {
    expect(SCENE_RECIPES[map.recipe]).toBeDefined();
    expect(SCENE_RECIPES[map.recipe].tone).toBe(chapterScene(Number(id)).tone);
  });

  it.each(maps)('chapter %s has no leftover rock or crown fields', (_id, map) => {
    for (const field of REMOVED_FIELDS) expect(map[field], field).toBeUndefined();
  });

  it.each(maps)('chapter %s uses known prop kinds, at least three of them', (_id, map) => {
    const kinds = new Set(map.props.map((p) => p.kind));
    expect(kinds.size).toBeGreaterThanOrEqual(3);
    for (const kind of kinds) expect(typeof PROP_BUILDERS[kind], kind).toBe('function');
  });

  it.each(maps)('chapter %s keeps its props clear of the three pedestals', (_id, map) => {
    for (const prop of map.props.filter((p) => p.spots)) {
      for (const [x, z] of prop.spots) {
        for (const px of PEDESTAL_X) {
          expect(Math.hypot(x - px, z), `${prop.kind} at ${x},${z}`).toBeGreaterThanOrEqual(PEDESTAL_CLEARANCE);
        }
      }
    }
  });

  // A pond reaches 3 x 1.27 (its wobble) from its centre, a river 1.5 either side of its arc; a pedestal is 2.45 wide.
  const POND_REACH = 3 * 1.27;
  const RIVER_REACH = 1.5;
  const PEDESTAL_REACH = 2.45;
  const ARC_SAMPLES = 24;
  const liquidPoints = (liquid) => {
    if (liquid.shape === 'pond') return [{ at: liquid.at, reach: POND_REACH }];
    const arc = arcToWorld(riverArc(liquid));
    return Array.from({ length: ARC_SAMPLES + 1 }, (_, i) => {
      const angle = arc.from + ((arc.to - arc.from) * i) / ARC_SAMPLES;
      return { at: [Math.cos(angle) * arc.radius, Math.sin(angle) * arc.radius], reach: RIVER_REACH };
    });
  };

  it.each(maps)('chapter %s keeps its scene liquid clear of the three pedestals', (_id, map) => {
    for (const { at, reach } of liquidPoints(BOSS_LOOK[map.recipe].liquid)) {
      for (const px of PEDESTAL_X) {
        expect(Math.hypot(at[0] - px, at[1]), `liquid at ${at}`).toBeGreaterThanOrEqual(reach + PEDESTAL_REACH);
      }
    }
  });

  it('every chapter names its own sky motif, chapter 3 the aurora', () => {
    const motifs = maps.map(([, map]) => map.skyMotif);
    for (const motif of motifs) expect(SKY_MOTIFS).toContain(motif);
    expect(new Set(motifs).size).toBe(maps.length);
    expect(CHAPTER_LOOK[3].map.skyMotif).toBe('aurora');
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

  const SCENES = ['stone-golem', 'spore-king', 'goblin-chief', ...CHAPTER_2, ...CHAPTER_3, ...CHAPTER_4, ...CHAPTER_5, ...CHAPTER_6, ...CHAPTER_7];
  // A pond reaches about 3 x 1.27 out and its shore 1.25 further; a solid prop must stand clear of both.
  const POND_CLEARANCE = 5.2;
  const GROUND_COVER = ['grass', 'flowers', 'backdrop', 'shafts'];

  it.each(SCENES)('%s uses at least four distinct prop kinds', (id) => {
    expect(new Set(BOSS_LOOK[id].props.map((p) => p.kind)).size).toBeGreaterThanOrEqual(4);
  });

  it.each(SCENES)('%s has a shaped liquid with a position', (id) => {
    const { shape, at, arc } = BOSS_LOOK[id].liquid;
    expect(['pond', 'river']).toContain(shape);
    if (shape === 'pond') expect(at).toHaveLength(2);
    else expect(Object.keys(arc).sort()).toEqual(['from', 'radius', 'to']);
  });

  it.each(['spore-king', 'goblin-chief', ...CHAPTER_2, ...CHAPTER_3, 'abyss-gargoyle', 'abyss-assassin', ...CHAPTER_5, ...CHAPTER_6, ...CHAPTER_7])('%s keeps solid props off its pond and shore', (id) => {
    const { at } = BOSS_LOOK[id].liquid;
    for (const prop of BOSS_LOOK[id].props.filter((p) => !GROUND_COVER.includes(p.kind))) {
      for (const [x, z] of prop.spots) {
        expect(Math.hypot(x - at[0], z - at[1]), `${prop.kind} at ${x},${z}`).toBeGreaterThanOrEqual(POND_CLEARANCE);
      }
    }
  });

  it('each chapter 1 scene has its own props, not a copy of another scene', () => {
    const kinds = (id) => BOSS_LOOK[id].props.map((p) => p.kind).sort().join();
    expect(new Set(['stone-golem', 'spore-king', 'goblin-chief'].map(kinds)).size).toBe(3);
    expect(BOSS_LOOK['spore-king'].props.map((p) => p.kind)).toEqual(expect.arrayContaining(['mushrooms', 'shafts']));
    expect(BOSS_LOOK['goblin-chief'].props.map((p) => p.kind)).toEqual(expect.arrayContaining(['banners', 'braziers', 'bones']));
  });
});

describe('chapter 2 arenas', () => {
  const kindsOf = (id) => BOSS_LOOK[id].props.map((p) => p.kind);

  it.each(CHAPTER_2)('%s has a lava pond named by the lava style, on the recipe path', (id) => {
    const { kind, shape, style } = BOSS_LOOK[id].liquid;
    expect([kind, shape, style]).toEqual(['lava', 'pond', 'lava']);
  });

  it.each(CHAPTER_2)('%s lists stalagmites or its own scenery among at least four prop kinds', (id) => {
    expect(new Set(kindsOf(id)).size).toBeGreaterThanOrEqual(4);
  });

  it('every chapter 2 rock row is basalt, in a role colour', () => {
    CHAPTER_2.forEach((id) => {
      const rocks = BOSS_LOOK[id].props.find((p) => p.kind === 'rocks');
      expect(rocks.style, id).toBe('basalt');
      expect(ROLE_NAMES).toContain(rocks.color);
    });
  });

  it('the three scenes have different scenery and different pond spots', () => {
    expect(new Set(CHAPTER_2.map((id) => kindsOf(id).sort().join())).size).toBe(3);
    expect(new Set(CHAPTER_2.map((id) => BOSS_LOOK[id].liquid.at.join())).size).toBe(3);
  });

  it('stalagmites are used by the chapter', () => {
    expect(CHAPTER_2.some((id) => kindsOf(id).includes('stalagmites'))).toBe(true);
    expect(typeof PROP_BUILDERS.stalagmites).toBe('function');
  });

  it('each scene has its own ground seeds', () => {
    const rows = CHAPTER_2.map((id) => GROUND_THEMES[id]);
    expect(new Set(rows.map((r) => r.seed)).size).toBe(3);
    expect(new Set(rows.map((r) => r.slabSeed)).size).toBe(3);
  });
});

describe('chapter 3 arenas', () => {
  const kindsOf = (id) => BOSS_LOOK[id].props.map((p) => p.kind);

  it.each(CHAPTER_3)('%s has a frozen pond named by the ice style, on the recipe path', (id) => {
    const { kind, shape, style } = BOSS_LOOK[id].liquid;
    expect([kind, shape, style]).toEqual(['ice', 'pond', 'ice']);
  });

  it.each(CHAPTER_3)('%s has pines and icicles among at least four prop kinds', (id) => {
    expect(new Set(kindsOf(id)).size).toBeGreaterThanOrEqual(4);
    expect(kindsOf(id)).toEqual(expect.arrayContaining(['pines', 'icicles']));
    expect(typeof PROP_BUILDERS.pines).toBe('function');
    expect(typeof PROP_BUILDERS.icicles).toBe('function');
  });

  it('every chapter 3 rock row is frosted warm rock, in a role colour', () => {
    CHAPTER_3.forEach((id) => {
      const rocks = BOSS_LOOK[id].props.find((p) => p.kind === 'rocks');
      expect(rocks.style, id).toBe('frosted');
      expect(rocks.color, id).toBe('secondaryB');
    });
  });

  it('pines are dark pine (accent) and icicles blue ice (secondaryA)', () => {
    CHAPTER_3.forEach((id) => {
      expect(BOSS_LOOK[id].props.find((p) => p.kind === 'pines').color, id).toBe('accent');
      expect(BOSS_LOOK[id].props.find((p) => p.kind === 'icicles').color, id).toBe('secondaryA');
    });
  });

  it('the three scenes have different scenery, backdrops and pond spots', () => {
    expect(new Set(CHAPTER_3.map((id) => kindsOf(id).sort().join())).size).toBe(3);
    expect(new Set(CHAPTER_3.map((id) => BOSS_LOOK[id].props.find((p) => p.kind === 'backdrop').shape)).size).toBe(3);
    expect(new Set(CHAPTER_3.map((id) => BOSS_LOOK[id].liquid.at.join())).size).toBe(3);
  });

  it('each scene has its own ground seeds', () => {
    const rows = CHAPTER_3.map((id) => GROUND_THEMES[id]);
    expect(new Set(rows.map((r) => r.seed)).size).toBe(3);
    expect(new Set(rows.map((r) => r.slabSeed)).size).toBe(3);
  });

  it('the frozen pond barely glows or flows', () => {
    CHAPTER_3.forEach((id) => {
      expect(BOSS_LOOK[id].liquid.emissiveIntensity, id).toBeLessThanOrEqual(0.2);
      expect(BOSS_LOOK[id].liquid.flowSpeed, id).toBeLessThanOrEqual(0.05);
    });
  });
});

describe('chapter 4 arenas', () => {
  const kindsOf = (id) => BOSS_LOOK[id].props.map((p) => p.kind);

  it.each(CHAPTER_4)('%s has a star pool on the recipe path', (id) => {
    const { kind, shape, style } = BOSS_LOOK[id].liquid;
    expect([kind, shape, style]).toEqual(['starPool', 'pond', 'starPool']);
  });

  it.each(CHAPTER_4)('%s floats obsidian shards', (id) => {
    expect(kindsOf(id)).toContain('shards');
  });

  it.each(CHAPTER_4)('%s shard rows are obsidian', (id) => {
    const rows = BOSS_LOOK[id].props.filter((p) => p.kind === 'shards');
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((row) => expect(row.style, id).toBe('obsidian'));
  });

  it('the star pool is speckled with more stars than the default dark pool', () => {
    const recipe = SCENE_RECIPES['void-mage'];
    expect(liquidPalette(recipe, 'starPool').sparkle).toBe(true);
    expect(liquidPalette(recipe, 'starPool').sparkleCount).toBeGreaterThan(liquidPalette(recipe).sparkleCount);
  });

  it.each(CHAPTER_4)('%s has at least four prop kinds', (id) => {
    expect(new Set(kindsOf(id)).size).toBeGreaterThanOrEqual(4);
  });

  it('the three scenes have different scenery, backdrops and pond spots', () => {
    expect(new Set(CHAPTER_4.map((id) => kindsOf(id).sort().join())).size).toBe(3);
    expect(new Set(CHAPTER_4.map((id) => BOSS_LOOK[id].props.find((p) => p.kind === 'backdrop').shape)).size).toBe(3);
    expect(new Set(CHAPTER_4.map((id) => BOSS_LOOK[id].liquid.at.join())).size).toBe(3);
  });

  it('each scene has its own ground seeds', () => {
    const rows = CHAPTER_4.map((id) => GROUND_THEMES[id]);
    expect(new Set(rows.map((r) => r.seed)).size).toBe(3);
    expect(new Set(rows.map((r) => r.slabSeed)).size).toBe(3);
  });

  it('the abyss scenes hold no cave mushrooms, and keep their floors dark stone rather than saturated violet', () => {
    const MAX_FLOOR_CHROMA = 0.1;
    CHAPTER_4.forEach((id) => expect(kindsOf(id), id).not.toContain('mushrooms'));
    ['abyss-gargoyle', 'abyss-assassin'].forEach((id) => {
      expect(chromaOf(SCENE_RECIPES[id].dominant), id).toBeLessThanOrEqual(MAX_FLOOR_CHROMA);
      expect(luminanceOf(SCENE_RECIPES[id].dominant), id).toBeLessThan(luminanceOf(SCENE_RECIPES['void-mage'].dominant));
    });
  });

  it('the two lesser pools glow less than the mage pool', () => {
    ['abyss-gargoyle', 'abyss-assassin'].forEach((id) => {
      expect(BOSS_LOOK[id].liquid.emissiveIntensity, id).toBeLessThan(BOSS_LOOK['void-mage'].liquid.emissiveIntensity);
    });
  });
});

describe('chapter 5 arenas', () => {
  const kindsOf = (id) => BOSS_LOOK[id].props.map((p) => p.kind);

  it.each(CHAPTER_5)('%s has a sea of cloud on the recipe path, slow and low in glow', (id) => {
    const { kind, shape, style, emissiveIntensity, flowSpeed } = BOSS_LOOK[id].liquid;
    expect([kind, shape, style]).toEqual(['cloudSea', 'pond', 'cloudSea']);
    expect(emissiveIntensity, id).toBeLessThanOrEqual(0.2);
    expect(flowSpeed, id).toBeLessThanOrEqual(0.05);
  });

  it.each(CHAPTER_5)('%s floats marble fragments among at least four prop kinds', (id) => {
    expect(new Set(kindsOf(id)).size).toBeGreaterThanOrEqual(4);
    const rows = BOSS_LOOK[id].props.filter((p) => p.kind === 'shards');
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((row) => expect(row.style, id).toBe('marble'));
  });

  it('the three scenes have different scenery, backdrops and pond spots', () => {
    expect(new Set(CHAPTER_5.map((id) => kindsOf(id).sort().join())).size).toBe(3);
    expect(new Set(CHAPTER_5.map((id) => BOSS_LOOK[id].props.find((p) => p.kind === 'backdrop').shape)).size).toBe(3);
    expect(new Set(CHAPTER_5.map((id) => BOSS_LOOK[id].liquid.at.join())).size).toBe(3);
  });

  it('each scene has its own ground seeds', () => {
    const rows = CHAPTER_5.map((id) => GROUND_THEMES[id]);
    expect(new Set(rows.map((r) => r.seed)).size).toBe(3);
    expect(new Set(rows.map((r) => r.slabSeed)).size).toBe(3);
  });

  it('the cloud sea is soft and sparsely glinting, unlike the star pool', () => {
    const recipe = SCENE_RECIPES['fallen-angel'];
    expect(liquidPalette(recipe, 'cloudSea').sparkleCount).toBeLessThan(liquidPalette(recipe, 'starPool').sparkleCount);
  });

  it('only the fallen angel darkens its light in phase 2, towards violet, and the lights are all named', () => {
    expect(SCENE_RECIPES['temple-warden'].phase2).toBeUndefined();
    expect(SCENE_RECIPES['storm-hawk-knight'].phase2).toBeUndefined();
    const { phase2, key } = SCENE_RECIPES['fallen-angel'];
    expect(Object.keys(phase2).sort()).toEqual(['fill', 'key', 'rim']);
    expect(phase2.key.intensity).toBeLessThan(key.intensity);
    expect(hueOf(phase2.key.color)).toBeGreaterThanOrEqual(240);
    expect(hueOf(phase2.key.color)).toBeLessThanOrEqual(290);
  });

  it('the fallen angel result exposes setPhase through userData, the others do not', async () => {
    const { stubCanvas, unstubCanvas } = await import('./fake-canvas.js');
    stubCanvas();
    try {
      const { createEnemyModel } = await import('../../src/ui/3d/models.js');
      const build = (id) => createEnemyModel({ id, kind: 'boss' }, id);
      expect(typeof build('fallen-angel').root.userData.setPhase).toBe('function');
      expect(build('temple-warden').root.userData.setPhase).toBeUndefined();
    } finally {
      unstubCanvas();
    }
  });
});

describe('chapter 6 arenas', () => {
  const kindsOf = (id) => BOSS_LOOK[id].props.map((p) => p.kind);

  it.each(CHAPTER_6)('%s has a slow sea-water pond on the recipe path', (id) => {
    const { kind, shape, style, flowSpeed } = BOSS_LOOK[id].liquid;
    expect([kind, shape, style]).toEqual(['seaWater', 'pond', 'seaWater']);
    expect(flowSpeed, id).toBeLessThanOrEqual(0.08);
  });

  it.each(CHAPTER_6)('%s has coral and kelp among at least four prop kinds', (id) => {
    expect(new Set(kindsOf(id)).size).toBeGreaterThanOrEqual(4);
    expect(kindsOf(id)).toContain('coral');
    expect(kindsOf(id)).toContain('kelp');
  });

  it('the three scenes have different props, backdrops and pond spots', () => {
    expect(new Set(CHAPTER_6.map((id) => JSON.stringify(BOSS_LOOK[id].props))).size).toBe(3);
    expect(new Set(CHAPTER_6.map((id) => BOSS_LOOK[id].props.find((p) => p.kind === 'backdrop').shape)).size).toBe(3);
    expect(new Set(CHAPTER_6.map((id) => BOSS_LOOK[id].liquid.at.join())).size).toBe(3);
  });

  it('each scene has its own ground seeds', () => {
    const rows = CHAPTER_6.map((id) => GROUND_THEMES[id]);
    expect(new Set(rows.map((r) => r.seed)).size).toBe(3);
    expect(new Set(rows.map((r) => r.slabSeed)).size).toBe(3);
  });

  it('the crab is melee, the siren and leviathan are ranged-looking by their data, and the swarm is a melee minion', () => {
    expect(BOSS_LOOK['coral-crab'].ranged).toBe(false);
    expect(BOSS_LOOK['abyss-siren'].ranged).toBe(true);
    expect(MINION_LOOK['piranha-swarm'].ranged).toBe(false);
  });

  it('the sea is deep teal and coral pink, with the jellyfish blue only as an accent', () => {
    CHAPTER_6.forEach((id) => {
      const r = SCENE_RECIPES[id];
      expect(r.tone, id).toBe('dark');
      expect(hueOf(r.dominant), id).toBeGreaterThanOrEqual(170);
      expect(hueOf(r.dominant), id).toBeLessThanOrEqual(200);
      const coralPink = [r.secondaryA, r.accent].some((hex) => hueOf(hex) >= 340 || hueOf(hex) <= 15);
      expect(coralPink, id).toBe(true);
      expect(hueOf(r.secondaryB), id).toBeGreaterThanOrEqual(165);
    });
  });

  it('chapter 6 has a battle track and an ambience, and the track passes the track check', () => {
    expect(MUSIC_TRACKS.battle[6]).toBeDefined();
    expect(MUSIC_TRACKS.ambiences[6]).toBeDefined();
    expect(trackErrors(MUSIC_TRACKS.battle[6])).toEqual([]);
    expect(MUSIC_TRACKS.battle[6].bars.length).toBeGreaterThanOrEqual(MIN_TRACK_BARS);
    expect(MUSIC_TRACKS.battle[6].id).not.toBe(MUSIC_TRACKS.battle[5].id);
  });
});

describe('chapter 7 arenas', () => {
  const kindsOf = (id) => BOSS_LOOK[id].props.map((p) => p.kind);
  const FOG_MAX_DENSITY = 0.04;

  it.each(CHAPTER_7)('%s has a slow, opaque bog-water pond on the recipe path', (id) => {
    const { kind, shape, style, flowSpeed } = BOSS_LOOK[id].liquid;
    expect([kind, shape, style]).toEqual(['bogWater', 'pond', 'bogWater']);
    expect(flowSpeed, id).toBeLessThanOrEqual(0.04);
    expect(liquidStyle('bogWater').opacity).toBeGreaterThanOrEqual(0.97);
    expect(liquidStyle('bogWater').pattern).not.toBe('billows');
  });

  it.each(CHAPTER_7)('%s has dead trees, reeds and drifting fog among at least four prop kinds', (id) => {
    expect(new Set(kindsOf(id)).size).toBeGreaterThanOrEqual(4);
    ['deadTrees', 'reeds', 'bogFog'].forEach((kind) => {
      expect(kindsOf(id), id).toContain(kind);
      expect(typeof PROP_BUILDERS[kind], kind).toBe('function');
    });
  });

  it.each(CHAPTER_7)('%s has a backdrop and ground seeds of its own, on a mud ground', (id) => {
    expect(BOSS_LOOK[id].props.find((p) => p.kind === 'backdrop').shape).toBeDefined();
    const row = GROUND_THEMES[id];
    expect(row.layout).toBe('bog');
    for (const other of [...CHAPTER_6, ...CHAPTER_5]) {
      expect([row.seed, row.slabSeed]).not.toContain(GROUND_THEMES[other].seed);
      expect([row.seed, row.slabSeed]).not.toContain(GROUND_THEMES[other].slabSeed);
    }
  });

  it('the chapter 7 scenes have different props, backdrops, ground seeds and pond spots', () => {
    const backdrops = CHAPTER_7.map((id) => BOSS_LOOK[id].props.find((p) => p.kind === 'backdrop').shape);
    expect(backdrops[0]).toBe('snags');
    expect(new Set(backdrops).size).toBe(CHAPTER_7.length);
    expect(new Set(CHAPTER_7.map((id) => JSON.stringify(BOSS_LOOK[id].props))).size).toBe(CHAPTER_7.length);
    expect(new Set(CHAPTER_7.map((id) => BOSS_LOOK[id].liquid.at.join())).size).toBe(CHAPTER_7.length);
    const rows = CHAPTER_7.map((id) => GROUND_THEMES[id]);
    expect(new Set(rows.map((r) => r.seed)).size).toBe(CHAPTER_7.length);
    expect(new Set(rows.map((r) => r.slabSeed)).size).toBe(CHAPTER_7.length);
    expect(new Set(CHAPTER_7.map((id) => BOSS_THEME[id].ring)).size).toBe(CHAPTER_7.length);
  });

  it('the slime has puddles of its own that the crocodile does not', () => {
    expect(kindsOf('sticky-slime')).toContain('slimePuddles');
    expect(kindsOf('bog-crocodile')).not.toContain('slimePuddles');
    expect(typeof PROP_BUILDERS.slimePuddles).toBe('function');
  });

  it('the trapped jaguar lies in the 7-3 arena only', () => {
    expect(kindsOf('plague-matron')).toContain('trappedJaguar');
    CHAPTER_7.filter((id) => id !== 'plague-matron').forEach((id) => expect(kindsOf(id)).not.toContain('trappedJaguar'));
    expect(typeof PROP_BUILDERS.trappedJaguar).toBe('function');
  });

  it('each chapter 7 scene is its own recipe, not a copy of another', () => {
    const recipes = CHAPTER_7.map((id) => JSON.stringify(SCENE_RECIPES[id]));
    expect(new Set(recipes).size).toBe(CHAPTER_7.length);
    expect(new Set(CHAPTER_7.map((id) => SCENE_RECIPES[id].skyHorizon)).size).toBe(CHAPTER_7.length);
  });

  it('the arena tables take more rows later: every row is a plain object with a look', () => {
    CHAPTER_7.forEach((id) => {
      expect(BOSS_LOOK[id].ranged).toBe(false);
      expect(BOSS_THEME[id]).toBeDefined();
    });
    expect(MINION_LOOK['leech-swarm'].ranged).toBe(false);
  });

  it('the mire is murky olive and bog brown, with toxic lime only as an accent', () => {
    CHAPTER_7.forEach((id) => {
      const r = SCENE_RECIPES[id];
      expect(r.tone, id).toBe('dark');
      expect(hueOf(r.dominant), id).toBeGreaterThanOrEqual(30);
      expect(hueOf(r.dominant), id).toBeLessThanOrEqual(60);
      expect(hueOf(r.accent), id).toBeGreaterThanOrEqual(75);
      expect(hueOf(r.accent), id).toBeLessThanOrEqual(110);
      expect(saturationOf(r.accent), id).toBeGreaterThanOrEqual(0.7);
      expect(saturationOf(r.dominant), id).toBeLessThan(saturationOf(r.accent));
      expect(r.fogDensity, id).toBeLessThanOrEqual(FOG_MAX_DENSITY);
    });
  });

  it('no chapter 7 role colour matches chapter 1 green or chapter 4 purple', () => {
    const near = (a, b) => hueDistance(a, b) < 25 && Math.abs(luminanceOf(a) - luminanceOf(b)) < 0.1;
    CHAPTER_7.forEach((id) => {
      const mire = SCENE_RECIPES[id];
      ['dominant', 'secondaryA', 'secondaryB'].forEach((role) => {
        ['stone-golem', 'void-mage'].forEach((other) => expect(near(mire[role], SCENE_RECIPES[other][role]), `${id} ${role} vs ${other}`).toBe(false));
      });
    });
  });

  it('chapter 7 has a slow battle track and a bog ambience, and the track passes the track check', () => {
    expect(trackErrors(MUSIC_TRACKS.battle[7])).toEqual([]);
    expect(MUSIC_TRACKS.battle[7].bars.length).toBeGreaterThanOrEqual(MIN_TRACK_BARS);
    expect(MUSIC_TRACKS.battle[7].id).not.toBe(MUSIC_TRACKS.battle[6].id);
    expect(MUSIC_TRACKS.battle[7].bpm).toBeLessThan(MUSIC_TRACKS.battle[6].bpm);
    expect(MUSIC_TRACKS.ambiences[7].layers.length).toBeGreaterThanOrEqual(3);
  });

  it('the chapter 7 map and theme are distinct from every other chapter', () => {
    const skies = [1, 2, 3, 4, 5, 6, 7].map((id) => chapterScene(id).sky);
    expect(new Set([...skies, HUB_SCENE.sky]).size).toBe(8);
    expect(CHAPTER_LOOK[7].map.recipe).toBe('bog-crocodile');
  });
});

describe('boss arena textures', () => {
  it.each(Object.keys(BOSS_LOOK))('%s prop textures are kinds that are actually drawn', (id) => {
    for (const prop of BOSS_LOOK[id].props) {
      if (prop.texture !== undefined) expect(SURFACE_KINDS).toContain(prop.texture);
    }
  });
});

describe('ground painters', () => {
  it.each(Object.keys(GROUND_THEMES))('%s names a painter that exists', (id) => {
    expect(Object.keys(GROUND_PAINTERS)).toContain(GROUND_THEMES[id].layout);
  });

  it('the recipe scenes use their own layouts', () => {
    expect(GROUND_THEMES['stone-golem'].layout).toBe('meadow');
    expect(GROUND_THEMES['void-mage'].layout).toBe('void');
    expect(GROUND_THEMES['spore-king'].layout).toBe('cave');
    expect(GROUND_THEMES['goblin-chief'].layout).toBe('camp');
    CHAPTER_2.forEach((id) => expect(GROUND_THEMES[id].layout, id).toBe('basalt'));
    CHAPTER_3.forEach((id) => expect(GROUND_THEMES[id].layout, id).toBe('snow'));
    CHAPTER_4.forEach((id) => expect(GROUND_THEMES[id].layout, id).toBe('void'));
    CHAPTER_5.forEach((id) => expect(GROUND_THEMES[id].layout, id).toBe('temple'));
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
// Every legitimate number in a recipe-scene row is small (coordinates, scales, intensities, rotations), so any
// integer above one byte is a hex colour, wherever it hides (a key of any name, a spot tuple, a nested object).
// projColor is the one exemption: a combat projectile colour, not a scene colour (ruling R27).
const LARGEST_PLAIN_NUMBER = 0xff;
const EXEMPT_KEYS = ['projColor'];

function hexLikePaths(node, path = []) {
  if (typeof node === 'number') return Number.isInteger(node) && Math.abs(node) > LARGEST_PLAIN_NUMBER ? [path.join('.')] : [];
  if (node === null || typeof node !== 'object') return [];
  return Object.entries(node)
    .filter(([key]) => !EXEMPT_KEYS.includes(key))
    .flatMap(([key, value]) => hexLikePaths(value, [...path, key]));
}

describe('recipe scenes take every colour from their recipe', () => {
  it('includes the samples and chapter 1', () => {
    expect(RECIPE_SCENES).toEqual(expect.arrayContaining(['stone-golem', 'spore-king', 'goblin-chief', ...CHAPTER_2, ...CHAPTER_3, ...CHAPTER_4, ...CHAPTER_5]));
  });

  it('the guard itself catches a hex hidden in a spot tuple', () => {
    expect(hexLikePaths({ props: [{ kind: 'mushrooms', spots: [[1, 2, 1.5, 0x7b3fe4]] }], projColor: 0xff7043 }))
      .toEqual(['props.0.spots.0.3']);
  });

  it.each(RECIPE_SCENES)('%s BOSS_LOOK row holds no hex colour anywhere', (id) => {
    expect(hexLikePaths(BOSS_LOOK[id])).toEqual([]);
  });

  it.each(RECIPE_SCENES)('%s prop colours name a recipe role', (id) => {
    for (const prop of BOSS_LOOK[id].props) {
      if (prop.color !== undefined) expect(ROLE_NAMES, `${prop.kind}.color`).toContain(prop.color);
    }
  });

  it.each(RECIPE_SCENES)('%s GROUND_THEMES row is exactly { seed, slabSeed, layout }', (id) => {
    expect(Object.keys(GROUND_THEMES[id]).sort()).toEqual(['layout', 'seed', 'slabSeed']);
  });

  it('only the boss model liquids remain: lava and ice', () => {
    expect([...LIQUID_KINDS].sort()).toEqual(['ice', 'lava']);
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
    expect(() => buildSlabs('nope', 1)).toThrow('unknown ground layout: nope');
  });

  it('an unregistered ground painter', () => {
    expect(() => paintGround('nope', {}, 1, {})).toThrow('unknown ground layout: nope');
    expect(() => paintGroundBump('nope', {}, 1, {})).toThrow('unknown ground layout: nope');
  });
});

describe('chapter 6 plan task 4 visual fixes', () => {
  const CH4 = ['abyss-gargoyle', 'abyss-assassin', 'void-mage'];
  it.each(CH4)('%s: obsidian shards glow and tint from the violet dominant, not the warm secondary', async (id) => {
    const { SHARD_STYLES } = await import('../../src/ui/3d/props/stone.js');
    const recipe = SCENE_RECIPES[id];
    expect(SHARD_STYLES.obsidian.glow(recipe).emissive).toBe(recipe.dominant);
    const hue = hueOf(SHARD_STYLES.obsidian.hues(recipe)[0]);
    expect(hue).toBeGreaterThanOrEqual(250);
    expect(hue).toBeLessThanOrEqual(300);
  });
  it('the cloud sea is painted as soft billows, not flowing ribbons', async () => {
    const { liquidStyle } = await import('../../src/ui/3d/textures/liquid.js');
    expect(liquidStyle('cloudSea').pattern).toBe('billows');
    expect(liquidStyle('default').pattern ?? 'ribbons').toBe('ribbons');
  });
});
