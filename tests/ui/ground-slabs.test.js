import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildSlabs } from '../../src/ui/3d/textures/ground/slabs.js';
import { STREAM_ARC, arcToWorld } from '../../src/ui/3d/stream-arc.js';
import { buildLiquidShape } from '../../src/ui/3d/props/water.js';
import { BOSS_LOOK } from '../../src/ui/3d/appearance.js';
import { sceneRecipe } from '../../src/ui/3d/scene-recipes.js';
import { GROUND_THEMES, createArenaBumpTexture } from '../../src/ui/3d/textures.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const MIN_AREA = 2e-4;
const MAX_GROUND_FILE_LINES = 400;
const GROUND_DIR = resolve('src/ui/3d/textures/ground');
const SRC_3D = resolve('src/ui/3d');
const OTHER_SEED = 77;

const signedArea = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + (x * ny - nx * y) / 2;
}, 0);

const sourceOf = (...parts) => readFileSync(join(...parts), 'utf8');
const lineCount = (text) => text.split('\n').length - (text.endsWith('\n') ? 1 : 0);

describe.each([['meadow', 'stone-golem'], ['void', 'void-mage']])('buildSlabs(%s)', (layout, id) => {
  const seed = GROUND_THEMES[id].slabSeed;

  it('is deterministic', () => {
    expect(buildSlabs(layout, seed)).toEqual(buildSlabs(layout, seed));
  });

  it('has slabs', () => {
    expect(buildSlabs(layout, seed).length).toBeGreaterThan(20);
  });

  it('has no inverted or degenerate slab', () => {
    const areas = buildSlabs(layout, seed).map((slab) => signedArea(slab.points));
    const sign = Math.sign(areas[0]);
    for (const area of areas) {
      expect(Math.sign(area)).toBe(sign);
      expect(Math.abs(area)).toBeGreaterThan(MIN_AREA);
    }
  });

  it('gives a scene with another seed different stones on the same layout', () => {
    expect(buildSlabs(layout, OTHER_SEED)).not.toEqual(buildSlabs(layout, seed));
  });
});

describe('unknown ground layout', () => {
  it('buildSlabs throws with the layout name', () => {
    expect(() => buildSlabs('nope', 1)).toThrow('unknown ground layout: nope');
  });
});

describe('the bump texture is cached per scene', () => {
  beforeAll(stubCanvas);
  afterAll(unstubCanvas);

  it('keys by scene id, not by layout', () => {
    GROUND_THEMES['twin-meadow'] = { seed: 5, slabSeed: OTHER_SEED, layout: 'meadow' };
    try {
      const golem = createArenaBumpTexture('stone-golem');
      expect(createArenaBumpTexture('stone-golem')).toBe(golem);
      expect(createArenaBumpTexture('twin-meadow')).not.toBe(golem);
      expect(createArenaBumpTexture('void-mage')).not.toBe(golem);
    } finally {
      delete GROUND_THEMES['twin-meadow'];
    }
  });

  it('keeps one shared bump for the legacy classic scenes', () => {
    expect(createArenaBumpTexture('spore-king')).toBe(createArenaBumpTexture('goblin-chief'));
    expect(createArenaBumpTexture('spore-king')).toBe(createArenaBumpTexture());
  });
});

describe('one stream arc', () => {
  const IMPORTS_ARC = /import\s*\{[^}]*\bSTREAM_ARC\b[^}]*\}\s*from\s*'(?:\.\.\/)+stream-arc\.js'/;

  it.each([
    ['textures/ground/meadow.js'],
    ['textures/ground/slabs.js'],
    ['props/water.js'],
  ])('%s imports the shared arc and does not define its own', (file) => {
    const text = sourceOf(SRC_3D, file);
    expect(text).toMatch(IMPORTS_ARC);
    expect(text).not.toMatch(/const\s+STREAM_ARC\b/);
  });

  it('the water mesh starts and ends on the converted arc', () => {
    stubCanvas();
    try {
      const { group } = buildLiquidShape(BOSS_LOOK['stone-golem'].liquid, sceneRecipe('stone-golem'));
      const water = group.children.find((mesh) => mesh.material.map);
      const pos = water.geometry.attributes.position;
      const world = arcToWorld(STREAM_ARC);
      const centre = (i) => [(pos.getX(i) + pos.getX(i + 1)) / 2, (pos.getZ(i) + pos.getZ(i + 1)) / 2];
      const last = pos.count - 2;
      const at = (angle) => [Math.cos(angle) * world.radius, Math.sin(angle) * world.radius];
      expect(centre(0)[0]).toBeCloseTo(at(world.from)[0], 5);
      expect(centre(0)[1]).toBeCloseTo(at(world.from)[1], 5);
      expect(centre(last)[0]).toBeCloseTo(at(world.to)[0], 5);
      expect(centre(last)[1]).toBeCloseTo(at(world.to)[1], 5);
    } finally {
      unstubCanvas();
    }
  });
});

describe('ground painter files stay small', () => {
  it.each(readdirSync(GROUND_DIR))('%s is at most 400 lines', (name) => {
    expect(lineCount(sourceOf(GROUND_DIR, name))).toBeLessThanOrEqual(MAX_GROUND_FILE_LINES);
  });
});
