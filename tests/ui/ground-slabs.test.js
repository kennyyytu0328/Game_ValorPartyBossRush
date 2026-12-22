import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildSlabs, slabsFor } from '../../src/ui/3d/textures/ground/slabs.js';
import { paintGround, paintGroundBump } from '../../src/ui/3d/textures/ground/index.js';
import { dampBandPoints } from '../../src/ui/3d/textures/ground/meadow.js';
import { clearGeometryCache } from '../../src/ui/3d/props/geometry-cache.js';
import { STREAM_ARC, arcToWorld, canvasToWorld, riverArc, worldToCanvas } from '../../src/ui/3d/stream-arc.js';
import { buildLiquidShape } from '../../src/ui/3d/props/water.js';
import { BOSS_LOOK } from '../../src/ui/3d/appearance.js';
import { sceneRecipe } from '../../src/ui/3d/scene-recipes.js';
import { GROUND_THEMES, createArenaBumpTexture } from '../../src/ui/3d/textures.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const MIN_AREA = 2e-4;
const MAX_GROUND_FILE_LINES = 400;
const GROUND_DIR = resolve('src/ui/3d/textures/ground');
const OTHER_SEED = 77;
const PAINT_SIZE = 256;
const GOLEM_LIQUID = BOSS_LOOK['stone-golem'].liquid;
// A river unlike the meadow's, written out here rather than derived from the code under test.
const OTHER_ARC = Object.freeze({ from: -3, to: -2, radius: 0.4 });
const OTHER_LIQUID = Object.freeze({ ...GOLEM_LIQUID, arc: OTHER_ARC });

const sceneOf = (id, overrides = {}) => ({
  seed: GROUND_THEMES[id].seed,
  slabSeed: GROUND_THEMES[id].slabSeed,
  liquid: BOSS_LOOK[id].liquid,
  recipe: sceneRecipe(id),
  ...overrides,
});

const signedArea = (points) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + (x * ny - nx * y) / 2;
}, 0);

const lineCount = (text) => text.split('\n').length - (text.endsWith('\n') ? 1 : 0);

// A canvas context that records the point of every moveTo, so two painters can be compared stone by stone.
function recordingContext() {
  const moves = [];
  const target = {};
  const ctx = new Proxy(target, {
    get: (_t, key) => {
      if (key === 'canvas') return {};
      if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (key === 'moveTo') return (x, y) => moves.push(`${x.toFixed(4)},${y.toFixed(4)}`);
      return key in target ? target[key] : () => {};
    },
    set: (t, key, value) => { t[key] = value; return true; },
  });
  return { ctx, moves };
}

const paintedMoves = (layout, scene) => {
  const { ctx, moves } = recordingContext();
  paintGround(layout, ctx, PAINT_SIZE, scene);
  return new Set(moves);
};
const bumpMoves = (layout, scene) => {
  const { ctx, moves } = recordingContext();
  paintGroundBump(layout, ctx, PAINT_SIZE, scene);
  return moves;
};

describe.each([['meadow', 'stone-golem'], ['void', 'void-mage'], ['cave', 'spore-king'], ['camp', 'goblin-chief'],
  ['basalt', 'lava-colossus'], ['basalt', 'flame-shaman'], ['basalt', 'magma-dragon'],
  ['void', 'abyss-gargoyle'], ['void', 'abyss-assassin']])('slabsFor(%s)', (layout, id) => {
  const scene = sceneOf(id);

  it('is deterministic', () => {
    expect(slabsFor(layout, scene)).toEqual(slabsFor(layout, scene));
  });

  it('has slabs', () => {
    expect(slabsFor(layout, scene).length).toBeGreaterThan(20);
  });

  it('has no inverted or degenerate slab', () => {
    const areas = slabsFor(layout, scene).map((slab) => signedArea(slab.points));
    const sign = Math.sign(areas[0]);
    for (const area of areas) {
      expect(Math.sign(area)).toBe(sign);
      expect(Math.abs(area)).toBeGreaterThan(MIN_AREA);
    }
  });

  it('gives a scene with another slab seed different stones on the same layout', () => {
    expect(slabsFor(layout, { ...scene, slabSeed: OTHER_SEED })).not.toEqual(slabsFor(layout, scene));
  });

  it('uses the scene seed field called slabSeed, not seed', () => {
    expect(slabsFor(layout, { ...scene, seed: OTHER_SEED })).toEqual(slabsFor(layout, scene));
  });

  it('painter and bump draw the same stones, for each of two scenes', () => {
    const twin = { ...scene, slabSeed: OTHER_SEED };
    for (const [own, other] of [[scene, twin], [twin, scene]]) {
      const painted = paintedMoves(layout, own);
      const bump = bumpMoves(layout, own);
      expect(bump.length).toBeGreaterThan(20);
      expect(bump.every((point) => painted.has(point))).toBe(true);
      expect(bumpMoves(layout, other).every((point) => painted.has(point))).toBe(false);
    }
  });
});

// A context that accepts only real 2D canvas calls and refuses any non-finite number, so a typo or a NaN
// coordinate in a painter fails here (the fake canvas of the other tests swallows everything).
const CANVAS_CALLS = new Set([
  'beginPath', 'closePath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'arc', 'ellipse', 'fill', 'stroke', 'clip',
  'fillRect', 'save', 'restore', 'translate', 'rotate', 'createRadialGradient', 'createLinearGradient',
]);
const CANVAS_FIELDS = new Set(['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'globalAlpha', 'shadowColor', 'shadowBlur']);

function strictContext(log) {
  const gradient = { addColorStop: (at, colour) => log.push(...(Number.isFinite(at) && typeof colour === 'string' ? [] : [`stop ${at} ${colour}`])) };
  return new Proxy({}, {
    get: (_t, key) => (key === 'canvas' ? {} : (...args) => {
      if (!CANVAS_CALLS.has(key)) log.push(`unknown call ${String(key)}`);
      args.forEach((arg) => { if (typeof arg === 'number' && !Number.isFinite(arg)) log.push(`${String(key)} got ${arg}`); });
      return gradient;
    }),
    set: (_t, key, value) => {
      if (!CANVAS_FIELDS.has(key)) log.push(`unknown field ${String(key)}`);
      if (typeof value === 'number' && !Number.isFinite(value)) log.push(`${String(key)} = ${value}`);
      if (typeof value === 'string' && /NaN|undefined/.test(value)) log.push(`${String(key)} = ${value}`);
      return true;
    },
  });
}

describe.each(['stone-golem', 'void-mage', 'spore-king', 'goblin-chief', 'lava-colossus', 'flame-shaman', 'magma-dragon', 'frost-yeti', 'ice-lich', 'frost-wyrm', 'abyss-gargoyle', 'abyss-assassin'])('%s painters use the canvas correctly', (id) => {
  const layout = GROUND_THEMES[id].layout;
  const scene = {
    ...sceneOf(id), props: BOSS_LOOK[id].props,
  };

  it('draws the ground with real canvas calls and finite numbers', () => {
    const log = [];
    paintGround(layout, strictContext(log), 1024, scene);
    expect(log).toEqual([]);
  });

  it('draws the bump map likewise', () => {
    const log = [];
    paintGroundBump(layout, strictContext(log), 512, scene);
    expect(log).toEqual([]);
  });
});

describe('GROUND_THEMES rows do not share stones', () => {
  const rows = Object.entries(GROUND_THEMES);
  const duplicates = (keyOf) => {
    const seen = new Map();
    return rows.flatMap(([id, row]) => {
      const key = keyOf(row);
      const clash = key !== null && seen.has(key) ? [`${id} = ${seen.get(key)}`] : [];
      seen.set(key, id);
      return clash;
    });
  };

  it('no two rows share layout + slabSeed', () => {
    expect(duplicates((row) => (row.slabSeed === undefined ? null : `${row.layout}:${row.slabSeed}`))).toEqual([]);
  });

  it('no two rows share layout + seed', () => {
    expect(duplicates((row) => `${row.layout}:${row.seed}`)).toEqual([]);
  });

  it('every flagstone layout row has a numeric slabSeed', () => {
    for (const [id, row] of rows) {
      expect(Number.isInteger(row.slabSeed), id).toBe(true);
    }
  });
});

describe('basalt floor', () => {
  it('is the tops of six-sided columns, packed side by side', () => {
    const slabs = buildSlabs('basalt', 4404);
    expect(slabs.length).toBeGreaterThan(80);
    expect(slabs.every((slab) => slab.points.length === 6)).toBe(true);
    const middle = (slab) => [0, 1].map((k) => slab.points.reduce((sum, p) => sum + p[k], 0) / 6);
    const inside = slabs.filter((slab) => Math.hypot(...middle(slab).map((n) => n - 0.5)) < 0.22);
    // A packed grid: every column in the middle has six neighbours at about the same distance.
    const all = slabs.map(middle);
    inside.map(middle).forEach(([x, y]) => {
      const near = all.map(([a, b]) => Math.hypot(a - x, b - y)).filter((d) => d > 1e-6).sort((a, b) => a - b).slice(0, 6);
      expect(near[5] / near[0]).toBeLessThan(1.35);
    });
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

  it('keys by scene id: one object per scene, shared again on a repeat call', () => {
    const golem = createArenaBumpTexture('stone-golem');
    expect(createArenaBumpTexture('stone-golem')).toBe(golem);
    expect(createArenaBumpTexture('void-mage')).not.toBe(golem);
  });

  it('two scenes on one layout with different slab seeds get different bump textures', () => {
    // Add a twin of the void row: same layout, other stones.
    GROUND_THEMES['void-twin'] = { seed: 1313, slabSeed: 4313, layout: 'void' };
    try {
      const own = createArenaBumpTexture('void-mage');
      const twin = createArenaBumpTexture('void-twin');
      expect(twin).not.toBe(own);
      expect(createArenaBumpTexture('void-twin')).toBe(twin);
    } finally {
      delete GROUND_THEMES['void-twin'];
    }
  });

  it('gives each scene on the void layout its own bump', () => {
    const bumps = ['void-mage', 'abyss-gargoyle', 'abyss-assassin'].map((id) => createArenaBumpTexture(id));
    expect(new Set(bumps).size).toBe(3);
  });
});

describe('liquid pebbles are seeded by their scene', () => {
  beforeAll(stubCanvas);
  afterAll(unstubCanvas);

  const TURN = 1;
  // The same bend turned round the centre: with one shared seed every pebble would turn with it, so the
  // sorted heights of all vertices (a turn round the vertical axis keeps them) would match exactly.
  const TURNED = Object.freeze({
    ...GOLEM_LIQUID,
    arc: Object.freeze({ ...STREAM_ARC, from: STREAM_ARC.from + TURN, to: STREAM_ARC.to + TURN }),
  });

  const pebbleHeights = (liquid) => {
    clearGeometryCache();
    const { group } = buildLiquidShape(liquid, sceneRecipe('stone-golem'));
    const pos = group.children[group.children.length - 1].geometry.attributes.position;
    return Array.from({ length: pos.count }, (_, i) => pos.getY(i).toFixed(4)).sort();
  };

  it('two rivers on different arcs do not scatter the same pebbles', () => {
    expect(pebbleHeights(TURNED)).not.toEqual(pebbleHeights(GOLEM_LIQUID));
  });

  it('the same record gives the same pebbles twice', () => {
    expect(pebbleHeights(GOLEM_LIQUID)).toEqual(pebbleHeights(GOLEM_LIQUID));
  });
});

describe('canvas and world units', () => {
  // The ground disc has radius 14.5, so the canvas side is 29 world units.
  it('converts a radius fraction to world units', () => {
    expect(canvasToWorld(0.43)).toBeCloseTo(12.47, 9);
    expect(canvasToWorld(0.5)).toBeCloseTo(14.5, 9);
  });

  it('converts a world point to canvas fractions', () => {
    expect(worldToCanvas(0, 0)).toEqual([0.5, 0.5]);
    expect(worldToCanvas(7.25, -14.5)).toEqual([0.75, 0]);
    const [x, z] = worldToCanvas(9.0, -7.4);
    expect(x).toBeCloseTo(0.81034483, 7);
    expect(z).toBeCloseTo(0.24482759, 7);
  });

  it('converts an arc keeping its angles', () => {
    expect(arcToWorld(STREAM_ARC)).toEqual({ from: -1.45, to: -0.12, radius: 12.47 });
  });
});

describe('the river lives in its scene liquid record', () => {
  it('the meadow record carries the meadow arc', () => {
    expect(riverArc(GOLEM_LIQUID)).toEqual({ from: -1.45, to: -0.12, radius: 0.43 });
  });

  it('a river liquid without an arc throws a missing appearance error', () => {
    const bare = { kind: 'water', shape: 'river' };
    expect(() => riverArc(bare)).toThrow(/^missing appearance: /);
    expect(() => slabsFor('meadow', { slabSeed: 1, liquid: bare })).toThrow(/^missing appearance: /);
    expect(() => slabsFor('meadow', { slabSeed: 1, liquid: null })).toThrow(/^missing appearance: /);
    stubCanvas();
    try {
      expect(() => buildLiquidShape(bare, sceneRecipe('stone-golem'))).toThrow(/^missing appearance: /);
    } finally {
      unstubCanvas();
    }
  });

  it('a scene with another arc skips other flagstones', () => {
    const meadow = slabsFor('meadow', sceneOf('stone-golem'));
    const moved = slabsFor('meadow', sceneOf('stone-golem', { liquid: OTHER_LIQUID }));
    expect(moved).not.toEqual(meadow);
    expect(moved.length).toBeGreaterThan(meadow.length);
    const inOldBank = (slab) => slab.radius > 0.35 && Math.atan2(Math.sin(slab.mid), Math.cos(slab.mid)) > -1.4
      && Math.atan2(Math.sin(slab.mid), Math.cos(slab.mid)) < -0.2;
    expect(moved.filter(inOldBank).length).toBeGreaterThan(meadow.filter(inOldBank).length);
  });

  it('a scene with another arc gets a different painted bank', () => {
    const zero = () => 0;
    const size = 1000;
    const bank = dampBandPoints(size, zero, STREAM_ARC);
    const moved = dampBandPoints(size, zero, OTHER_ARC);
    expect(moved).not.toEqual(bank);
    // First point: angle = from - 0.12, radius = arc radius (sin 0 = 0), canvas centre 0.5.
    expect(bank[0][0]).toBeCloseTo(size * (0.5 + Math.cos(-1.57) * 0.43), 6);
    expect(bank[0][1]).toBeCloseTo(size * (0.5 + Math.sin(-1.57) * 0.43), 6);
    expect(moved[0][0]).toBeCloseTo(size * (0.5 + Math.cos(-3.12) * 0.4), 6);
    expect(moved[0][1]).toBeCloseTo(size * (0.5 + Math.sin(-3.12) * 0.4), 6);
  });

  it('the water mesh starts and ends on the arc of its own record', () => {
    stubCanvas();
    try {
      const radius = 0.4 * 29;
      const { group } = buildLiquidShape(OTHER_LIQUID, sceneRecipe('stone-golem'));
      const pos = group.children.find((mesh) => mesh.material.map).geometry.attributes.position;
      const centre = (i) => [(pos.getX(i) + pos.getX(i + 1)) / 2, (pos.getZ(i) + pos.getZ(i + 1)) / 2];
      const last = pos.count - 2;
      expect(centre(0)[0]).toBeCloseTo(Math.cos(-3) * radius, 5);
      expect(centre(0)[1]).toBeCloseTo(Math.sin(-3) * radius, 5);
      expect(centre(last)[0]).toBeCloseTo(Math.cos(-2) * radius, 5);
      expect(centre(last)[1]).toBeCloseTo(Math.sin(-2) * radius, 5);
    } finally {
      unstubCanvas();
    }
  });

  it('the meadow water mesh sits on the meadow arc in world units', () => {
    stubCanvas();
    try {
      const { group } = buildLiquidShape(GOLEM_LIQUID, sceneRecipe('stone-golem'));
      const pos = group.children.find((mesh) => mesh.material.map).geometry.attributes.position;
      expect((pos.getX(0) + pos.getX(1)) / 2).toBeCloseTo(Math.cos(-1.45) * 12.47, 5);
      expect((pos.getZ(0) + pos.getZ(1)) / 2).toBeCloseTo(Math.sin(-1.45) * 12.47, 5);
    } finally {
      unstubCanvas();
    }
  });
});

describe('ground painter files stay small', () => {
  it.each(readdirSync(GROUND_DIR))('%s is at most 400 lines', (name) => {
    expect(lineCount(readFileSync(join(GROUND_DIR, name), 'utf8'))).toBeLessThanOrEqual(MAX_GROUND_FILE_LINES);
  });
});
