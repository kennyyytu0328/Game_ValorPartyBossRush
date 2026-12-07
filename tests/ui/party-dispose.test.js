import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';
import { HEROES } from '../../src/data/heroes.js';

const loops = [];
vi.mock('../../src/ui/3d/showcase/common.js', async (importOriginal) => ({
  ...(await importOriginal()),
  initRenderer: () => ({ domElement: { style: {}, addEventListener() {}, removeEventListener() {} }, render() {} }),
  startLoop: (_container, _renderer, _camera, _onFrame, scene) => {
    loops.push(scene);
    return () => {};
  },
}));

const { createPartyShowcase } = await import('../../src/ui/3d/showcase/party.js');

function resourcesOf(root) {
  const found = new Set();
  root.traverse((node) => {
    if (node.geometry) found.add(node.geometry);
    [node.material].flat().filter(Boolean).forEach((m) => found.add(m));
  });
  return [...found];
}

describe('party showcase rig disposal', () => {
  beforeAll(() => {
    stubCanvas();
    vi.stubGlobal('addEventListener', () => {});
    vi.stubGlobal('removeEventListener', () => {});
  });
  afterAll(unstubCanvas);

  it('disposes the geometries and materials of a rig that setParty removes', () => {
    const [first, second] = HEROES.map((h) => h.id);
    const showcase = createPartyShowcase({ container: {}, bossId: 'stone-golem' });
    const scene = loops.at(-1);
    showcase.setParty([first]);
    const squad = scene.children.find((c) => c.children.some((k) => k.isGroup || k.isObject3D) && resourcesOf(c).length > 0 && c.children.length === 1);
    const oldRig = squad.children[0];
    const disposed = new Set();
    const watched = resourcesOf(oldRig);
    watched.forEach((r) => r.addEventListener('dispose', () => disposed.add(r)));
    showcase.setParty([second]);
    expect(watched.length).toBeGreaterThan(0);
    expect(disposed.size).toBe(watched.length);
    showcase.dispose();
  });
});
