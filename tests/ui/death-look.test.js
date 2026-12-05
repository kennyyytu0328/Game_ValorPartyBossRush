import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

let createEnemyModel;
let applyDeathLook;
let restoreDeathLook;

beforeAll(async () => {
  stubCanvas();
  ({ createEnemyModel } = await import('../../src/ui/3d/models.js'));
  ({ applyDeathLook, restoreDeathLook } = await import('../../src/ui/3d/model-parts.js'));
});

afterAll(() => { unstubCanvas(); });

function flagged(rig) {
  const nodes = [];
  rig.root.traverse((n) => { if (n.userData.hideOnDeath) nodes.push(n); });
  return nodes;
}

function bodyMeshes(rig) {
  const meshes = [];
  rig.body.traverse((n) => { if (n.isMesh && !n.userData.hideOnDeath && !rig.orbitals.includes(n)) meshes.push(n); });
  return meshes;
}

describe('death look', () => {
  it('void-mage flags its ring, glows and star, and has orbitals to hide', () => {
    const rig = createEnemyModel({ id: 'void-mage', kind: 'boss' }, 'void-mage');
    expect(flagged(rig).length).toBeGreaterThanOrEqual(5);
    expect(rig.orbitals.length).toBe(3);
  });

  it('applyDeathLook hides orbitals and flagged nodes, keeps the body visible, restore brings them back', () => {
    const rig = createEnemyModel({ id: 'void-mage', kind: 'boss' }, 'void-mage');
    const hidden = flagged(rig);
    applyDeathLook(rig);
    for (const n of [...hidden, ...rig.orbitals]) expect(n.visible).toBe(false);
    const body = bodyMeshes(rig);
    expect(body.length).toBeGreaterThan(10);
    for (const m of body) expect(m.visible).toBe(true);
    restoreDeathLook(rig);
    for (const n of [...hidden, ...rig.orbitals]) expect(n.visible).toBe(true);
  });

  it('hides only orbitals that float around the unit, not ones that spin in place', () => {
    const floating = { visible: true, userData: { orbitRadius: 2 } };
    const inPlace = { visible: true, userData: {} };
    const rig = { orbitals: [floating, inPlace], root: { traverse() {} } };
    applyDeathLook(rig);
    expect(floating.visible).toBe(false);
    expect(inPlace.visible).toBe(true);
    restoreDeathLook(rig);
    expect(floating.visible).toBe(true);
    expect(inPlace.visible).toBe(true);
  });

  it('stone-golem keeps its chest crystal after applyDeathLook', () => {
    const rig = createEnemyModel({ id: 'stone-golem', kind: 'boss' }, 'stone-golem');
    expect(rig.orbitals.length).toBeGreaterThan(0);
    applyDeathLook(rig);
    for (const o of rig.orbitals) expect(o.visible).toBe(true);
  });
});
