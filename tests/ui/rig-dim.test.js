import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

const CH4_BOSSES = ['void-mage', 'abyss-gargoyle'];
const CH1_BOSS = 'spore-king';

let createEnemyModel;
let dimLockedRig;
let consts;

beforeAll(async () => {
  stubCanvas();
  ({ createEnemyModel } = await import('../../src/ui/3d/models.js'));
  ({ dimLockedRig, ...consts } = await import('../../src/ui/3d/rig-dim.js'));
});

afterAll(() => { unstubCanvas(); });

function snapshot(rig) {
  const out = [];
  rig.root.traverse((n) => {
    if (n.material) out.push({ r: n.material.color.r, g: n.material.color.g, b: n.material.color.b, e: n.material.emissiveIntensity });
  });
  return out;
}

function build(id) {
  return createEnemyModel({ id, kind: 'boss' }, id);
}

describe('dimLockedRig', () => {
  it.each([...CH4_BOSSES, CH1_BOSS])('%s: dims colour and kills glow, leaving a second rig untouched', (id) => {
    const locked = build(id);
    const open = build(id);
    const before = snapshot(locked);
    const untouched = snapshot(open);
    dimLockedRig(locked);
    const after = snapshot(locked);

    expect(after).toHaveLength(before.length);
    expect(after.length).toBeGreaterThan(0);
    after.forEach((a, i) => {
      expect(a.r).toBeCloseTo(before[i].r * consts.LOCKED_DIM_FACTOR, 6);
      expect(a.g).toBeCloseTo(before[i].g * consts.LOCKED_DIM_FACTOR, 6);
      expect(a.b).toBeCloseTo(before[i].b * consts.LOCKED_DIM_FACTOR, 6);
      if (before[i].e !== undefined) expect(a.e).toBe(consts.LOCKED_EMISSIVE_INTENSITY);
    });
    expect(snapshot(open)).toEqual(untouched);
  });

  it('leaves a glow sprite invisible', async () => {
    const { Group } = await import('../../src/ui/3d/vendor/three-slim.js');
    const { glowSprite } = await import('../../src/ui/3d/model-kit.js');
    const root = new Group();
    const sprite = glowSprite(0xffaa00, 0.5);
    root.add(sprite);
    dimLockedRig({ root });
    expect(sprite.visible).toBe(false);
  });

  it('dims a material shared by several meshes only once', () => {
    const rig = build('void-mage');
    const seen = new Map();
    rig.root.traverse((n) => { if (n.material) seen.set(n.material, n.material.color.r); });
    dimLockedRig(rig);
    for (const [m, r] of seen) expect(m.color.r).toBeCloseTo(r * consts.LOCKED_DIM_FACTOR, 6);
  });
});
