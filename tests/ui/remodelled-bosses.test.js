import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';
import { DoubleSide, Raycaster, Vector3 } from '../../src/ui/3d/vendor/three-slim.js';

// Bosses of the 2026-12 remodel: shaped eyes, real materials and more form, at the size they had.
const REMODELLED = ['stone-golem', 'spore-king', 'goblin-chief', 'coral-crab', 'abyss-siren', 'abyss-leviathan', 'bog-crocodile', 'sticky-slime', 'plague-matron', 'temple-warden', 'storm-hawk-knight', 'fallen-angel', 'frost-yeti', 'ice-lich', 'frost-wyrm', 'abyss-gargoyle', 'abyss-assassin', 'void-mage', 'lava-colossus', 'flame-shaman', 'magma-dragon'];
const REMODEL_FLOOR = 6500;
const JAW_TEETH_TOP = 2.35; // the underside of the leviathan's upper lip
const MIN_MATERIALS = 3;
const EYE_GLOW_CLEAR = 0.4;
const REMODEL_OLD_TOP = { 'stone-golem': 4.459, 'spore-king': 3.275, 'goblin-chief': 3.566, 'coral-crab': 4.0, 'abyss-siren': 4.5, 'abyss-leviathan': 4.8, 'bog-crocodile': 2.9, 'sticky-slime': 2.8, 'plague-matron': 4.4, 'temple-warden': 4.6, 'storm-hawk-knight': 4.6, 'fallen-angel': 4.32, 'frost-yeti': 3.56, 'ice-lich': 3.935, 'frost-wyrm': 4.642, 'abyss-gargoyle': 4.324, 'abyss-assassin': 3.675, 'void-mage': 4.339, 'lava-colossus': 3.51, 'flame-shaman': 3.78, 'magma-dragon': 4.601 };
const SWINGERS = ['stone-golem', 'spore-king', 'goblin-chief', 'bog-crocodile', 'sticky-slime', 'plague-matron', 'temple-warden', 'storm-hawk-knight', 'fallen-angel', 'frost-yeti', 'ice-lich', 'frost-wyrm', 'abyss-gargoyle', 'abyss-assassin', 'void-mage', 'lava-colossus', 'flame-shaman', 'magma-dragon'];
const SWINGS = [['casts', { casting: true }], ['strikes', { attackAnim: 1 }], ['uses a skill', { castAnim: 1 }], ['is hit', { hitAnim: 1 }], ['rests', {}]];

// The owner asked for cute bosses: big shiny eyes, measured against the whole figure.
const CUTE_EYE_SHARE = 0.09;
const HEAD_TOLERANCE = 0.15;
const SRC_3D = new URL('../../src/ui/3d/', import.meta.url);

let createEnemyModel;
let countTree;
let stepUnit;

beforeAll(async () => {
  stubCanvas();
  ({ createEnemyModel } = await import('../../src/ui/3d/models.js'));
  ({ countTree } = await import('../../src/ui/3d/budget.js'));
  ({ stepUnit } = await import('../../src/ui/3d/unit-step.js'));
});

afterAll(() => { unstubCanvas(); });

const build = (id) => createEnemyModel({ id, kind: 'boss' }, id);

function pointsUnder(node) {
  const points = [];
  node.traverse((n) => {
    const pos = n.isMesh ? n.geometry.attributes.position : null;
    for (let i = 0; i < (pos?.count ?? 0); i += 1) points.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld));
  });
  return points;
}

function meshes(rig) {
  const list = [];
  rig.root.traverse((n) => { if (n.isMesh) list.push(n); });
  return list;
}

function glowSprites(rig) {
  const list = [];
  rig.root.traverse((n) => { if (n.userData.isGlow) list.push(n); });
  return list;
}

function meshTop(rig) {
  rig.root.updateMatrixWorld(true);
  const v = new Vector3();
  let top = -Infinity;
  rig.body.traverse((n) => {
    if (!n.isMesh || rig.orbitals.includes(n)) return;
    const p = n.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 1) top = Math.max(top, v.fromBufferAttribute(p, i).applyMatrix4(n.matrixWorld).y);
  });
  return top;
}

describe('remodelled bosses', () => {
  const ownMeshes = (rig) => meshes(rig).filter((mesh) => {
    for (let n = mesh; n; n = n.parent) if (n.userData.sharedOverlay) return false;
    return true;
  });

  it.each(REMODELLED)('%s: has the detail of a rebuilt body', (id) => {
    expect(countTree(build(id).root, { excludeOverlays: true }).triangles).toBeGreaterThanOrEqual(REMODEL_FLOOR);
  });

  it.each(REMODELLED)('%s: shows at least three materials, one of them with surface detail', (id) => {
    const materials = ownMeshes(build(id)).map((mesh) => mesh.material);
    const looks = new Set(materials.filter((m) => m.roughness !== undefined).map((m) => `${m.roughness}|${m.metalness}|${m.flatShading}`));
    expect(looks.size).toBeGreaterThanOrEqual(MIN_MATERIALS);
    expect(materials.some((m) => m.map && m.bumpMap)).toBe(true);
  });

  it.each(REMODELLED)('%s: has shaped eyes and no glow sprite over them', (id) => {
    const rig = build(id);
    rig.root.updateMatrixWorld(true);
    const at = (node) => new Vector3().setFromMatrixPosition(node.matrixWorld);
    const eyes = [];
    rig.root.traverse((n) => { if (n.userData.eye) eyes.push(at(n)); });
    expect(eyes.length).toBeGreaterThanOrEqual(2);
    glowSprites(rig).forEach((sprite) => eyes.forEach((eye) => expect(at(sprite).distanceTo(eye)).toBeGreaterThan(EYE_GLOW_CLEAR)));
    const sources = [`bosses/${id}.js`, `bosses/${id}-parts.js`].map((file) => readFileSync(new URL(file, SRC_3D), 'utf8'));
    sources.forEach((source) => expect(source).not.toMatch(/import \{[^}]*\beye\b[^}]*\} from '\.\.\/model-kit\.js'/));
  });

  it.each(REMODELLED)('%s: has two big cute eyes', (id) => {
    const rig = build(id);
    rig.root.updateMatrixWorld(true);
    const eyes = [];
    rig.root.traverse((n) => { if (n.userData.cute) eyes.push(n); });
    expect(eyes).toHaveLength(2);
    eyes.forEach((eye) => {
      const heights = pointsUnder(eye).map((p) => p.y);
      expect((Math.max(...heights) - Math.min(...heights)) / rig.headHeight).toBeGreaterThan(CUTE_EYE_SHARE);
    });
  });

  // World-space vertices of the part marked userData.part, children included.
  function pointsOf(rig, part) {
    rig.root.updateMatrixWorld(true);
    let found = null;
    rig.root.traverse((n) => { if (n.userData.part === part) found = n; });
    const points = [];
    found.traverse((n) => {
      const pos = n.geometry?.attributes.position;
      for (let i = 0; i < (pos?.count ?? 0); i += 1) points.push(new Vector3().fromBufferAttribute(pos, i).applyMatrix4(n.matrixWorld));
    });
    return points;
  }

  it('the siren is one connected figure: tail to body, and fin to tail', () => {
    const rig = build('abyss-siren');
    const gap = (a, b) => {
      const [from, to] = [pointsOf(rig, a), pointsOf(rig, b)];
      return Math.min(...from.map((p) => Math.min(...to.map((q) => p.distanceTo(q)))));
    };
    expect(gap('fin', 'tail')).toBeLessThan(0.1);
    expect(gap('armour', 'tail')).toBeLessThan(0.1);
  });

  it('the siren wears her mail over the skin, and her guards stay on the shoulders', () => {
    const rig = build('abyss-siren');
    rig.root.updateMatrixWorld(true);
    const ray = new Raycaster();
    const figure = rig.body.children.find((n) => n.userData.part === 'figure');
    const torso = figure.children.filter((n) => n.isMesh);
    const size = figure.scale.y;
    torso.forEach((n) => { n.material.side = DoubleSide; });
    for (let k = 0; k < 24; k += 1) {
      const angle = (k / 24) * Math.PI * 2;
      for (let y = 1.8; y <= 3.05; y += 0.1) {
        ray.set(new Vector3(Math.sin(angle) * 4, y * size, Math.cos(angle) * 4), new Vector3(-Math.sin(angle), 0, -Math.cos(angle)));
        const [hit] = ray.intersectObjects(torso, false);
        if (hit) expect(hit.object.userData.part, `skin shows at height ${y.toFixed(1)}`).not.toBe('skin');
      }
    }
    expect(figure.children.some((n) => n.userData.part === 'guards')).toBe(true);
  });

  it('the siren holds her bubble in the right hand and keeps it before her face while she casts and strikes', () => {
    const rig = build('abyss-siren');
    const orbs = [];
    rig.rightArm.traverse((n) => { if (n.userData.part === 'orb') orbs.push(n); });
    expect(orbs).toHaveLength(1);
    const frontOf = (casting, attackAnim) => {
      const unit = { id: 'abyss-siren', side: 'enemy', kind: 'boss', rig, basePos: new Vector3(), alive: true, phase: 0, attackAnim, hitAnim: 0, castAnim: 0, spawnAnim: 0, deathProgress: 0, casting };
      return Math.min(...Array.from({ length: 30 }, (_, i) => {
        stepUnit(unit, 0.02, i * 0.02);
        rig.root.updateMatrixWorld(true);
        return rig.body.worldToLocal(new Vector3().setFromMatrixPosition(orbs[0].matrixWorld)).z;
      }));
    };
    expect(frontOf(true, 0)).toBeGreaterThan(0.2);
    expect(frontOf(false, 1)).toBeGreaterThan(0.2);
  });

  it.each([['casts', { casting: true }], ['strikes', { attackAnim: 1 }], ['uses a skill', { castAnim: 1 }]])('the bubble never touches the siren\'s face while she %s', (_name, state) => {
    const rig = build('abyss-siren');
    let [orb, face] = [null, null];
    rig.root.traverse((n) => { if (n.userData.part === 'orb') orb = n; if (n.userData.part === 'face') face = n; });
    const unit = { id: 'abyss-siren', side: 'enemy', kind: 'boss', rig, basePos: new Vector3(), alive: true, phase: 0, attackAnim: 0, hitAnim: 0, castAnim: 0, spawnAnim: 0, deathProgress: 0, casting: false, ...state };
    let nearest = Infinity;
    for (let i = 0; i < 40; i += 1) {
      stepUnit(unit, 0.03, i * 0.03);
      rig.root.updateMatrixWorld(true);
      const centre = new Vector3().setFromMatrixPosition(orb.matrixWorld);
      const radius = Math.max(...pointsUnder(orb).map((q) => q.distanceTo(centre)));
      nearest = Math.min(nearest, ...pointsUnder(face).map((q) => q.distanceTo(centre) - radius));
    }
    expect(nearest).toBeGreaterThan(0.03);
  });

  it('nothing of the crab cuts into its irises', () => {
    const rig = build('coral-crab');
    rig.root.updateMatrixWorld(true);
    const eyes = [];
    rig.root.traverse((n) => { if (n.userData.cute) eyes.push(n); });
    const inEye = (n) => { for (let m = n; m; m = m.parent) if (m.userData.cute || m.userData.sharedOverlay) return true; return false; };
    const others = meshes(rig).filter((n) => n.visible && !inEye(n)); // the ice of a frozen boss is hidden here
    others.forEach((n) => { n.material.side = DoubleSide; });
    eyes.forEach((eye) => {
      const iris = meshes({ root: eye }).find((n) => n.material === eye.userData.irisMaterial);
      const centre = new Vector3().setFromMatrixPosition(eye.matrixWorld);
      const cut = pointsUnder(iris).filter((q) => {
        const out = q.clone().sub(centre).normalize();
        const ray = new Raycaster(q.clone().addScaledVector(out, -0.04), out, 0, 0.1);
        return ray.intersectObjects(others, false).length > 0;
      });
      expect(cut).toHaveLength(0);
    });
  });

  it('the leviathan looks down at the party', () => {
    const rig = build('abyss-leviathan');
    rig.root.updateMatrixWorld(true);
    const eyes = [];
    rig.root.traverse((n) => { if (n.userData.eye) eyes.push(n); });
    expect(eyes).toHaveLength(2);
    eyes.forEach((eye) => {
      let pupil = null;
      eye.traverse((n) => { if (n.userData.part === 'pupil') pupil = n; });
      pupil.geometry.computeBoundingSphere();
      const from = new Vector3().setFromMatrixPosition(eye.matrixWorld);
      const to = pupil.geometry.boundingSphere.center.clone().applyMatrix4(pupil.matrixWorld);
      expect(to.y).toBeLessThan(from.y - 0.05);
      expect(to.z).toBeGreaterThan(from.z + 0.1);
    });
  });

  it('the leviathan jaw only swings open from rest, so its teeth never push up through the snout', () => {
    const rig = build('abyss-leviathan');
    const top = () => Math.max(...pointsOf(rig, 'jaw').map((p) => p.y));
    const rest = top();
    expect(rest).toBeLessThan(JAW_TEETH_TOP);
    const tops = Array.from({ length: 16 }, (_, i) => { rig.idle(i * 0.5); return top(); });
    expect(Math.max(...tops)).toBeLessThanOrEqual(rest + 0.02);
    expect(Math.min(...tops)).toBeLessThan(rest - 0.03);
  });

  it.each(REMODELLED)('%s: the arms stay above the floor while it attacks', (id) => {
    const rig = build(id);
    const unit = {
      id, side: 'enemy', kind: 'boss', rig, basePos: new Vector3(), alive: true, phase: 0, attackAnim: 1, hitAnim: 0, castAnim: 0, spawnAnim: 0, deathProgress: 0, casting: false,
    };
    let worst = 0;
    for (let t = 0; unit.attackAnim > 0; t += 0.02) {
      stepUnit(unit, 0.02, t);
      rig.root.updateMatrixWorld(true);
      [rig.leftArm, rig.rightArm].forEach((arm) => {
        const points = pointsUnder(arm);
        worst = Math.max(worst, points.filter((p) => p.y < -0.1).length / points.length);
      });
    }
    expect(worst).toBeLessThan(0.08);
  });

  it.each(REMODELLED)('%s: the arms stay above the floor while they sway at rest', (id) => {
    const rig = build(id);
    const unit = {
      id, side: 'enemy', kind: 'boss', rig, basePos: new Vector3(), alive: true, phase: 0, attackAnim: 0, hitAnim: 0, castAnim: 0, spawnAnim: 0, deathProgress: 0, casting: false,
    };
    let lowest = Infinity;
    for (let t = 0; t < 8; t += 0.2) {
      stepUnit(unit, 0.02, t);
      rig.body.position.y = 0; // the bob is shared by every boss
      rig.root.updateMatrixWorld(true);
      [rig.leftArm, rig.rightArm].forEach((arm) => { lowest = Math.min(lowest, ...pointsUnder(arm).map((p) => p.y)); });
    }
    expect(lowest).toBeGreaterThan(-0.05);
  });

  it('the crab closes its pincers without crossing them', () => {
    const rig = build('coral-crab');
    const gaps = Array.from({ length: 40 }, (_, i) => {
      rig.idle(i * 0.25);
      rig.root.updateMatrixWorld(true);
      return [rig.leftArm, rig.rightArm].map((arm) => {
        const hand = arm.children.find((n) => n.isGroup);
        const finger = hand.children.find((n) => n.isGroup);
        const tipOf = (node) => pointsUnder(node).map((p) => hand.worldToLocal(p)).reduce((a, b) => (b.z > a.z ? b : a));
        const [upper, lower] = [tipOf(finger), tipOf(hand.children.find((n) => n.isMesh))];
        return upper.y - lower.y;
      });
    }).flat();
    expect(Math.min(...gaps)).toBeGreaterThan(-0.02);
    expect(Math.min(...gaps)).toBeLessThan(0.25); // measured between the middles of two blunt tips
    expect(Math.max(...gaps)).toBeGreaterThan(0.4);
  });

  it.each(REMODELLED)('%s: is no taller than before', (id) => {
    expect(meshTop(build(id))).toBeLessThanOrEqual(REMODEL_OLD_TOP[id] + HEAD_TOLERANCE);
  });

  const fighter = (id, rig, state) => ({ id, side: 'enemy', kind: 'boss', rig, basePos: new Vector3(), alive: true, phase: 0, attackAnim: 0, hitAnim: 0, castAnim: 0, spawnAnim: 0, deathProgress: 0, casting: false, ...state });

  it.each(SWINGERS.flatMap((id) => SWINGS.map(([name, state]) => [id, name, state])))('%s keeps its arms above the floor and out of its eyes while it %s', (id, _name, state) => {
    const rig = build(id);
    const unit = fighter(id, rig, state);
    const eyes = [];
    rig.root.traverse((n) => { if (n.userData.cute) eyes.push(n); });
    let [lowest, nearest] = [Infinity, Infinity];
    for (let i = 0; i < 40; i += 1) {
      stepUnit(unit, 0.03, i * 0.03);
      rig.root.updateMatrixWorld(true);
      const arms = [rig.leftArm, rig.rightArm].flatMap(pointsUnder);
      lowest = Math.min(lowest, ...arms.map((p) => p.y));
      eyes.forEach((eye) => {
        const centre = new Vector3().setFromMatrixPosition(eye.matrixWorld);
        nearest = Math.min(nearest, ...arms.map((p) => p.distanceTo(centre) - eye.userData.radius));
      });
    }
    expect(lowest).toBeGreaterThan(-0.12);
    expect(nearest).toBeGreaterThan(0);
  });

  // Arms swing in the frame of the body, and so do the things that circle it: measured there, whatever way the body tips.
  it.each(SWINGERS.filter((id) => id !== 'abyss-assassin').flatMap((id) => SWINGS.map(([name, state]) => [id, name, state])))('nothing that circles the %s passes through its arms while it %s', (id, _name, state) => {
    const rig = build(id);
    const unit = fighter(id, rig, state);
    const floating = rig.orbitals.filter((o) => o.userData.orbitRadius);
    if (floating.length === 0) return;
    let nearest = Infinity;
    for (let i = 0; i < 40; i += 1) {
      stepUnit(unit, 0.03, i * 0.03);
      rig.root.updateMatrixWorld(true);
      const toBody = rig.body.matrixWorld.clone().invert();
      const arms = [rig.leftArm, rig.rightArm].flatMap(pointsUnder).map((p) => p.applyMatrix4(toBody));
      const { orbitRadius } = floating[0].userData;
      const mesh = floating[0].geometry ?? null;
      const size = mesh ? (mesh.computeBoundingSphere(), mesh.boundingSphere.radius) : 0.25;
      floating.forEach((o) => arms.forEach((p) => { nearest = Math.min(nearest, Math.abs(Math.hypot(p.x, p.z) - orbitRadius) / size + Math.abs(p.y - o.position.y) / (size * o.scale.y)); }));
    }
    expect(nearest).toBeGreaterThanOrEqual(1);
  });

  it('no fin of the frost wyrm stands in one of its paws', async () => {
    const { coilFins, PAW, SHOULDER } = await import('../../src/ui/3d/bosses/frost-wyrm-parts.js');
    expect(coilFins().length).toBeGreaterThanOrEqual(6);
    for (const { from, to } of coilFins()) {
      for (const side of [-1, 1]) {
        const [x, z] = [side * (SHOULDER.x + PAW[0]), SHOULDER.z + PAW[2]];
        [from, to].forEach((p) => expect(Math.hypot(p[0] - x, p[2] - z), `fin at ${p}`).toBeGreaterThan(0.42));
      }
    }
  });

  it('the crocodile rests with its mouth nearly shut, and the jaw only ever opens', () => {
    const rig = build('bog-crocodile');
    let jaw = null;
    rig.root.traverse((n) => { if (n.userData.part === 'jaw') jaw = n; });
    const least = Math.min(...Array.from({ length: 60 }, (_, i) => { rig.idle(i * 0.1); return jaw.rotation.x; }));
    expect(least).toBeGreaterThanOrEqual(0);
    [rig.leftArm, rig.rightArm].forEach((arm) => { arm.rotation.x = -1.5; });
    rig.idle(0);
    expect(jaw.rotation.x).toBeGreaterThan(0.3);
  });

  it('the slime wears its face on its jelly, not in front of it', () => {
    const rig = build('sticky-slime');
    const [face, jelly] = [pointsOf(rig, 'face'), pointsOf(rig, 'jelly')];
    expect(Math.max(...face.map((p) => Math.min(...jelly.map((q) => p.distanceTo(q)))))).toBeLessThan(0.3);
  });

  it.each(SWINGS)('the crocodile keeps its open jaw, feet and tail above the floor while it %s', (_name, state) => {
    const rig = build('bog-crocodile');
    const unit = fighter('bog-crocodile', rig, state);
    let lowest = Infinity;
    for (let i = 0; i < 40; i += 1) {
      stepUnit(unit, 0.03, i * 0.05);
      rig.root.updateMatrixWorld(true);
      lowest = Math.min(lowest, ...pointsUnder(rig.body).map((p) => p.y));
    }
    expect(lowest).toBeGreaterThan(-0.15);
  });

  it('the cracked sacs of the matron show from the battle camera', () => {
    const rig = build('plague-matron');
    rig.root.userData.setPhase(2);
    rig.root.updateMatrixWorld(true);
    const eye = new Vector3(0, 12.2, 21.8);
    const solid = meshes(rig).filter((n) => n.material.opacity === 1 && n.visible);
    const seen = pointsOf(rig, 'sacs').filter((p) => {
      const ray = new Raycaster(eye, p.clone().sub(eye).normalize());
      const [hit] = ray.intersectObjects(solid, false);
      return hit && ['sacs', 'cracks'].includes(hit.object.userData.part);
    });
    expect(seen.length / pointsOf(rig, 'sacs').length).toBeGreaterThan(0.2);
  });

  it('every sac of the matron grows out of her body, and its cracks sit on it', () => {
    const rig = build('plague-matron');
    const near = (from, to) => Math.max(...from.map((p) => Math.min(...to.map((q) => p.distanceTo(q)))));
    const [body, sacs, cracks] = ['torso', 'sacs', 'cracks'].map((part) => pointsOf(rig, part));
    expect(near(sacs, body)).toBeLessThan(0.75);
    expect(near(cracks, sacs)).toBeLessThan(0.2);
  });

  it('the saddle of the knight lies on the back of the hawk, with no air under it', () => {
    const rig = build('storm-hawk-knight');
    const seat = pointsOf(rig, 'knight').filter((p) => Math.abs(p.x) < 0.3 && Math.abs(p.z + 0.52) < 0.3).reduce((a, b) => (b.y < a.y ? b : a));
    const hawk = meshes(rig).find((n) => n.userData.part === 'hawk');
    const [back] = new Raycaster(new Vector3(seat.x, 6, seat.z), new Vector3(0, -1, 0)).intersectObject(hawk, false);
    expect(seat.y).toBeLessThanOrEqual(back.point.y + 0.02);
  });

  // Edges of `from` that pass through a face of `into`, both given as lists of meshes.
  function crossings(from, into) {
    into.forEach((n) => { n.material.side = DoubleSide; });
    let count = 0;
    from.forEach((mesh) => {
      const [points, index] = [pointsUnder(mesh), mesh.geometry.index];
      const total = index ? index.count : points.length;
      for (let i = 0; i < total; i += 3) {
        const [a, b] = [i, i + 1].map((k) => points[index ? index.getX(k) : k]);
        const way = b.clone().sub(a);
        const length = way.length();
        if (length > 1e-5 && new Raycaster(a, way.divideScalar(length), 0, length).intersectObjects(into, false).length) count += 1;
      }
    });
    return count;
  }

  it.each(SWINGS)('the lance stays out of the head of the hawk while the knight %s', (_name, state) => {
    const rig = build('storm-hawk-knight');
    const unit = fighter('storm-hawk-knight', rig, state);
    let head = null;
    rig.root.traverse((n) => { if (n.userData.part === 'head') head = n; });
    for (let i = 0; i < 10; i += 1) {
      stepUnit(unit, 0.1, i * 0.45);
      rig.root.updateMatrixWorld(true);
      expect(crossings(meshes({ root: rig.rightArm }), meshes({ root: head })), `frame ${i}`).toBe(0);
    }
  });

  it.each(['goblin-chief', 'abyss-assassin', 'void-mage', 'flame-shaman'].flatMap((id) => SWINGS.map(([name, state]) => [id, name, state])))('what the %s holds stays out of its hood while it %s', (id, _name, state) => {
    const rig = build(id);
    const unit = fighter(id, rig, state);
    const head = meshes(rig).filter((n) => ['hood', 'face'].includes(n.userData.part));
    const held = meshes(rig).filter((n) => n.userData.part === 'held');
    expect([head.length, held.length > 0]).toEqual([2, true]);
    for (let i = 0; i < 12; i += 1) {
      stepUnit(unit, 0.08, i * 0.3);
      rig.root.updateMatrixWorld(true);
      expect(crossings(held, head), `frame ${i}`).toBe(0);
    }
  });

  it.each(SWINGS)('the orb of the angel stays out of her hair while she %s', (_name, state) => {
    const rig = build('fallen-angel');
    const unit = fighter('fallen-angel', rig, state);
    const [orb, hair] = ['orb', 'hair'].map((part) => meshes(rig).find((n) => n.userData.part === part));
    for (let i = 0; i < 20; i += 1) {
      stepUnit(unit, 0.05, i * 0.05);
      rig.root.updateMatrixWorld(true);
      expect(crossings([orb], [hair]), `frame ${i}`).toBe(0);
    }
  });
});
