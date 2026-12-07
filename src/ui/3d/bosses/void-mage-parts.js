// Void Mage parts: hem wisps, the rune ring, sleeves with claw hands, the staff and the orbiting orbs.
import { ConeGeometry, Group, OctahedronGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { addDetail, addPart, hideOnDeath } from '../model-parts.js';
import { glowSprite, membrane, tube } from '../model-kit.js';
import { mergedMesh } from '../merge.js';
import { seededRand } from '../textures/core.js';

export const HOVER = 1.05;
// The whole mage is drawn at full size and shrunk by this factor so it clears the top bar on a wide screen.
export const MODEL_SCALE = 0.87;
// Orbit radius of the orbs and the rig's reach, scaled with the model (2.0 at full size). The orbs themselves are not
// scaled. The tap hitbox is a fixed BOSS_HITBOX in constants.js, not derived from this.
export const RADIUS = 2.0 * MODEL_SCALE;
// The orbs circle outside the robe, sleeves and rune ring (the battle loop sets their height between about 1.4 and 1.9).
const ORB_ORBIT = 2.5;
export const LILAC = 0xf0abfc;
export const GOLD = 0xf2b640;
export const GOLD_GLOW = 0x8a5a10;
export const HALO = { eye: 0.55, staff: 1.1, palm: 0.7 };
const FULL_TURN = Math.PI * 2;
const ORB_COUNT = 3;
// The battle loop owns the orbs' y (it bobs them around this height each frame); this is only their start.
const ORB_HEIGHT = 1.65;
const ORB_SIZE = 0.32;
const ORB_HALO = 0.95;
const ORCHID = 0xc026d3;
const BONE = 0xe9d5ff;
const HAND_SCALE = 1.8;
const SLEEVE_SHOULDER = [1.05, 3.05, 0.1];
const STAFF_X = -1.5;
const STAFF_Z = 0.72;
const STAFF_BASE = 1.0;
const STAFF_TOP = 4.45;
const CAGE_BARS = 4;
const CAGE_RADIUS = 0.3;
const CAGE_BOTTOM = 4.4;
const CAGE_TOP = 5.18;
const STAR_Y = 4.79;
const RING_RADIUS = 2.3;
const RING_Y = 3.1;
const RING_TILT = 0.24;
const RING_DASHES = 14;
const RING_DASH_ARC = 0.32;
const TABLETS = 6;
const TABLET_DEPTH = 0.07;
const WISPS = 7;
const WISP_SEED = 71;

export function goldMesh(parts) {
  return mergedMesh(parts, { roughness: 0.3, metalness: 0.6, flat: false, emissive: GOLD_GLOW, emissiveIntensity: 0.4 });
}

// ---- hem wisps and the orbiting ring -----------------------------------------------------------------

function wispGroup(indices, seed, hemRadius) {
  const rand = seededRand(seed);
  const parts = [];
  for (const i of indices) {
    const theta = (i / WISPS) * FULL_TURN + rand() * 0.4;
    const reach = 0.8 + rand() * 0.1;
    const length = 0.6 + rand() * 0.2;
    const points = [0, 1, 2, 3, 4].map((k) => {
      const a = theta + 0.4 * k;
      const r = hemRadius * (reach + 0.06 * k);
      return [Math.sin(a) * r, HOVER + 0.15 - (length * k) / 4, Math.cos(a) * r];
    });
    parts.push({ geo: tube(points, 0.09, { tubular: 12, radial: 5, endScale: 0.12 }), gradient: [0x0d0420, 0x4a1a8a] });
  }
  return mergedMesh(parts, { roughness: 0.85, metalness: 0, flat: false, emissive: 0x4c1d95, emissiveIntensity: 0.45 });
}

export function buildWisps(inner, hemRadius) {
  const groups = [wispGroup([0, 2, 4, 6], WISP_SEED, hemRadius), wispGroup([1, 3, 5], WISP_SEED + 1, hemRadius)];
  for (const g of groups) {
    g.position.y = HOVER;
    g.geometry.translate(0, -HOVER, 0);
    inner.add(g);
  }
  return groups;
}

export function buildRing(inner) {
  const tilt = hideOnDeath(new Group());
  tilt.position.set(0, RING_Y, 0);
  tilt.rotation.x = RING_TILT;
  const ring = new Group();
  tilt.add(ring);
  const dashes = [];
  for (let i = 0; i < RING_DASHES; i += 1) {
    dashes.push({ geo: new TorusGeometry(RING_RADIUS, 0.035, 5, 8, RING_DASH_ARC), rx: Math.PI / 2, ry: -(i / RING_DASHES) * FULL_TURN, color: GOLD });
  }
  ring.add(goldMesh(dashes));
  const face = membrane([[-0.17, -0.25], [0.17, -0.25], [0.21, 0.1], [0, 0.32], [-0.21, 0.1]], TABLET_DEPTH);
  const glyph = membrane([[-0.09, -0.14], [0.09, -0.14], [0.12, 0.08], [0, 0.18], [-0.12, 0.08]], 0.02);
  const place = (geo, lift, color) => Array.from({ length: TABLETS }, (_, i) => {
    const a = (i / TABLETS) * FULL_TURN;
    const r = RING_RADIUS + lift - TABLET_DEPTH / 2;
    return { geo, x: Math.cos(a) * r, z: Math.sin(a) * r, ry: Math.PI / 2 - a, color };
  });
  ring.add(mergedMesh(place(face, 0, 0x2a1450), { roughness: 0.5, metalness: 0.3, emissive: 0x3b0764, emissiveIntensity: 0.4 }));
  ring.add(mergedMesh(place(glyph, TABLET_DEPTH, LILAC), { roughness: 0.3, metalness: 0, emissive: LILAC, emissiveIntensity: 1.6 }));
  inner.add(tilt);
  return ring;
}

// ---- sleeves, hands, staff ----------------------------------------------------------------------------

function handParts(spread, curl) {
  const parts = [{ geo: new SphereGeometry(0.14, 7, 6), sy: 0.8, color: BONE }];
  for (let i = 0; i < 4; i += 1) {
    const x = (i - 1.5) * spread;
    parts.push({ geo: new ConeGeometry(0.032, 0.3, 4), x, y: 0.02 - curl * 0.2, z: 0.17, rx: Math.PI / 2 - curl, color: BONE });
  }
  parts.push({ geo: new ConeGeometry(0.035, 0.24, 4), x: -0.12, z: 0.1, rx: Math.PI / 2, rz: 0.7, color: BONE });
  return parts;
}

function scaledAt(p, [px, py, pz]) {
  const k = HAND_SCALE;
  return { ...p, x: px + (p.x ?? 0) * k, y: py + (p.y ?? 0) * k, z: pz + (p.z ?? 0) * k, sx: k, sy: k * (p.sy ?? 1), sz: k };
}

function sleeve(arm, side, m, flash, path, hand) {
  const [px, py, pz] = path[path.length - 1];
  addPart(arm, tube(path, 0.26, { tubular: 14, radial: 8, endScale: 1.75 }), m.robe, 0, 0, 0, 0, 0, 0, flash);
  const cuff = { geo: new TorusGeometry(0.45, 0.05, 5, 12), x: px, y: py, z: pz + 0.02, rx: 0.5, ry: 0, color: GOLD };
  const mesh = mergedMesh([cuff, ...handParts(...hand).map((p) => scaledAt(p, [px, py, pz + 0.12]))], {
    roughness: 0.5, metalness: 0.2, flat: true,
  });
  arm.add(mesh);
  arm.position.set(side * SLEEVE_SHOULDER[0], SLEEVE_SHOULDER[1], SLEEVE_SHOULDER[2]);
  return [px, py, pz];
}

function addStaff(arm, m) {
  const lx = STAFF_X - arm.position.x;
  const ly = -arm.position.y;
  const lz = STAFF_Z - arm.position.z;
  addPart(arm, tube([[lx, ly + STAFF_BASE, lz], [lx, ly + (STAFF_BASE + STAFF_TOP) / 2, lz], [lx, ly + STAFF_TOP, lz]], 0.075, { tubular: 12, radial: 6 }), m.wood, 0, 0, 0, 0, 0, 0);
  const gold = [0.0, 1.3, 2.5].map((dy) => ({ geo: new TorusGeometry(0.1, 0.03, 5, 10), x: lx, y: ly + STAFF_BASE + 0.2 + dy, z: lz, rx: Math.PI / 2, color: GOLD }));
  const bars = Array.from({ length: CAGE_BARS }, (_, i) => {
    const a = (i / CAGE_BARS) * FULL_TURN;
    const at = (r, y) => [Math.cos(a) * r + lx, ly + y, Math.sin(a) * r + lz];
    return { geo: tube([at(0.06, CAGE_BOTTOM), at(CAGE_RADIUS, STAR_Y - 0.05), at(0.06, CAGE_TOP)], 0.028, { tubular: 14, radial: 4 }), color: GOLD };
  });
  arm.add(goldMesh([...gold, ...bars]));
  const star = hideOnDeath(addDetail(arm, new OctahedronGeometry(0.2, 0), m.star, lx, ly + STAR_Y, lz));
  star.scale.set(0.8, 1.3, 0.8);
  const halo = hideOnDeath(glowSprite(LILAC, HALO.staff));
  halo.position.set(lx, ly + STAR_Y, lz);
  arm.add(halo);
  return { star, halo };
}

export function buildArms(body, m, flash) {
  const rightArm = new Group();
  sleeve(rightArm, -1, m, flash, [[0, 0, 0], [-0.12, -0.55, 0.28], [-0.4, -0.95, 0.62]], [0.05, 0.6]);
  const staff = addStaff(rightArm, m);
  const leftArm = new Group();
  const [hx, hy, hz] = sleeve(leftArm, 1, m, flash, [[0, 0, 0], [0.18, -0.5, 0.32], [0.38, -0.9, 0.72]], [0.06, -0.25]);
  const palm = hideOnDeath(glowSprite(LILAC, HALO.palm));
  palm.position.set(hx, hy + 0.12, hz + 0.3);
  leftArm.add(palm);
  body.add(rightArm);
  body.add(leftArm);
  return { leftArm, rightArm, staff, palm };
}

export function addOrbs(body, m, orbitals) {
  for (let i = 0; i < ORB_COUNT; i += 1) {
    const a = (i / ORB_COUNT) * FULL_TURN;
    const orb = addPart(body, new SphereGeometry(ORB_SIZE, 10, 8), m.orb, Math.cos(a) * ORB_ORBIT, ORB_HEIGHT, Math.sin(a) * ORB_ORBIT);
    orb.userData.orbitAngle = a;
    orb.userData.orbitRadius = ORB_ORBIT;
    const halo = glowSprite(ORCHID, ORB_HALO);
    orb.add(halo);
    orbitals.push(orb);
  }
}
