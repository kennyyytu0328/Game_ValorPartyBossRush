// Spore King (stage 1-2): a swollen mushroom lord. A lathed cap with a drooping rim, gills and cream
// spots sits on a bulbous stalk that carries the face; root tendrils for feet, small mushrooms growing on
// the body, tendril-fingered arms and four spore pods that circle it. The cap sways in `idle(t)`.
import { ConeGeometry, CylinderGeometry, DodecahedronGeometry, Group, SphereGeometry, BoxGeometry } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import { eye, glowSprite, jitter, lathe, tube } from '../model-kit.js';
import { mergedMesh } from '../merge.js';
import { createSkinTexture } from '../textures.js';

const HEAD_HEIGHT = 3.35;
const RADIUS = 1.9;
const FULL_TURN = Math.PI * 2;

const CAP_TOP = '#ff5a8a';
const CAP_BOTTOM = '#8a1f6a';
const STEM_TOP = '#fff1d0';
const STEM_BOTTOM = '#d8b888';
const CAP_GLOW = 0x7a1f5a;
const DISH = 0x5a1a4a;
const GILL = 0xd68ab0;
const SPOT = 0xfff6c8;
const ROOT = 0x8a6a42;
const ARM = 0xefdcb2;
const NOSE = 0xd9b98a;
const BROW = 0x6a4a2a;
const MOUTH = 0x3a0a2a;
const FANG = 0xfff1d8;
const MINI_CAP = 0xff7aa0;
const SPORE = 0xa8f040;
const SPORE_GLOW = 0x7ad03a;
const EYE_GREEN = 0x6aff3a;

// [radius, y] profiles, bottom to top.
const STALK = [[0.5, 0.22], [0.85, 0.35], [1.05, 0.6], [1.13, 0.95], [1.12, 1.3], [1.03, 1.65], [0.9, 1.95], [0.78, 2.2], [0.7, 2.32]];
const DISH_PROFILE = [[0.7, 2.32], [1.05, 2.24], [1.4, 2.12], [1.7, 2.0], [2.0, 1.9]];
const CAP_PROFILE = [[2.0, 1.9], [2.14, 2.05], [2.1, 2.35], [1.92, 2.65], [1.6, 2.78], [1.2, 2.9], [0.8, 2.97], [0.4, 3.01], [0, 3.02]];
const CAP_PIVOT_Y = 2.2;
const CAP_TILT = -0.14;
const SEG = { stalk: 22, cap: 30, dish: 30 };
const SEED = { stalk: 5, cap: 7, dish: 9, roots: 3 };

const SPOT_COUNT = 12;
const SPOT_FIRST = 1.3;
const SPOT_RANGE = 5.4;
const SPOT_STEP = 0.37;
const GOLDEN_ANGLE = 2.399;
const GILLS = 36;
const GILL_START = 0.9;
const ROOTS = 7;
const FACE = { eyeX: 0.42, eyeY: 1.2, eyeRadius: 0.21, browY: 1.5, mouthY: 0.72, noseY: 1.0 };
// The orbit is wide enough that, seen from the battle camera, a pod passes over the roots and not over the face.
const POD = { count: 4, orbit: 2.7, radius: 0.24, halo: 0.9 };
const IDLE = { swayX: 1.1, swayXAmp: 0.025, swayZ: 0.8, swayZAmp: 0.035, pulse: 2.2, pulseAmp: 0.1, halo: 0.75 };

const lerp = (a, b, u) => a + (b - a) * u;

// Point on a [radius, y] profile where its `axis` (0 = radius, 1 = y) equals `value`.
function sampleProfile(profile, axis, value) {
  for (let i = 1; i < profile.length; i += 1) {
    const [a, b] = [profile[i - 1], profile[i]];
    if (value <= b[axis]) return [lerp(a[0], b[0], (value - a[axis]) / (b[axis] - a[axis])), lerp(a[1], b[1], (value - a[axis]) / (b[axis] - a[axis]))];
  }
  return profile[profile.length - 1];
}

// Point at fractional index `f` along a profile plus the surface tilt (radians off vertical, outward).
function along(profile, f) {
  const i = Math.min(Math.floor(f), profile.length - 2);
  const [a, b] = [profile[i], profile[i + 1]];
  const u = f - i;
  return { r: lerp(a[0], b[0], u), y: lerp(a[1], b[1], u), tilt: Math.atan2(b[1] - a[1], a[0] - b[0]) };
}

function materials() {
  const capTex = createSkinTexture({ top: CAP_TOP, bottom: CAP_BOTTOM, pattern: 'none', seed: 12 });
  const stemTex = createSkinTexture({ top: STEM_TOP, bottom: STEM_BOTTOM, pattern: 'none', seed: 14 });
  const soft = { roughness: 0.7, metalness: 0, flat: false };
  return {
    stalk: mat(0xffffff, { ...soft, map: stemTex }),
    cap: mat(0xffffff, { ...soft, roughness: 0.5, map: capTex, emissive: CAP_GLOW, emissiveIntensity: 0.25 }),
    dish: mat(DISH, { ...soft, roughness: 0.9 }),
    arm: mat(ARM, soft),
    brow: mat(BROW, soft),
    mouth: mat(MOUTH, { roughness: 1, metalness: 0, flat: false }),
    spore: mat(SPORE, { roughness: 0.3, emissive: SPORE_GLOW, emissiveIntensity: 1.2 }),
  };
}

// ---- stalk, face -----------------------------------------------------------------------------------

function stalkSurfaceZ(x, y) {
  const [r] = sampleProfile(STALK, 1, y);
  return Math.sqrt(Math.max(0, r * r - x * x));
}

function addFace(body, m) {
  const halos = [];
  for (const side of [-1, 1]) {
    const x = side * FACE.eyeX;
    eye(body, { x, y: FACE.eyeY, z: stalkSurfaceZ(x, FACE.eyeY) - 0.04, radius: FACE.eyeRadius, iris: EYE_GREEN, glow: 1.2 });
    const halo = glowSprite(EYE_GREEN, IDLE.halo);
    halo.position.set(x, FACE.eyeY, stalkSurfaceZ(x, FACE.eyeY) + 0.2);
    body.add(halo);
    halos.push(halo);
    const brow = jitter(new BoxGeometry(0.62, 0.16, 0.32, 3, 2, 2), 0.03, SEED.stalk + side);
    addDetail(body, brow, m.brow, side * 0.46, FACE.browY, stalkSurfaceZ(side * 0.46, FACE.browY) + 0.02, 0.2, 0, side * 0.42);
  }
  const mouth = addDetail(body, new SphereGeometry(1, 14, 8), m.mouth, 0, FACE.mouthY, stalkSurfaceZ(0, FACE.mouthY) - 0.1);
  mouth.scale.set(0.52, 0.22, 0.2);
  const tooth = (x, y, down) => ({
    geo: new ConeGeometry(0.07, 0.2, 5), x, y, z: stalkSurfaceZ(x, y) + 0.06, rz: down ? Math.PI : 0, color: FANG,
  });
  const nose = { geo: new SphereGeometry(0.13, 8, 6), x: 0, y: FACE.noseY, z: stalkSurfaceZ(0, FACE.noseY) + 0.06, color: NOSE };
  const teeth = [-0.38, -0.14, 0.14, 0.38].map((x) => tooth(x, FACE.mouthY + 0.1, true)).concat([-0.26, 0.26].map((x) => tooth(x, FACE.mouthY - 0.1, false)));
  body.add(mergedMesh([nose, ...teeth], { flat: false, roughness: 0.7 }));
  return halos;
}

// ---- cap -------------------------------------------------------------------------------------------

function spotParts() {
  return Array.from({ length: SPOT_COUNT }, (_, i) => {
    const { r, y, tilt } = along(CAP_PROFILE, SPOT_FIRST + ((i * SPOT_STEP) % 1) * SPOT_RANGE);
    const heading = i * GOLDEN_ANGLE;
    const size = 0.17 + ((i * 5) % 4) * 0.045;
    return {
      geo: new SphereGeometry(1, 8, 6), x: r * Math.sin(heading), y: y - CAP_PIVOT_Y, z: r * Math.cos(heading),
      rx: tilt, ry: heading, sx: size, sy: size * 0.32, sz: size, color: SPOT,
    };
  });
}

function gillParts() {
  return Array.from({ length: GILLS }, (_, i) => {
    const heading = (i / GILLS) * FULL_TURN;
    const end = i % 2 === 0 ? 1.95 : 1.6;
    const mid = (GILL_START + end) / 2;
    const [, dishY] = sampleProfile(DISH_PROFILE, 0, mid);
    return {
      geo: new BoxGeometry(0.035, 0.22, end - GILL_START), x: mid * Math.sin(heading), y: dishY - 0.08 - CAP_PIVOT_Y, z: mid * Math.cos(heading),
      rx: 0.27, ry: heading, color: GILL,
    };
  });
}

function miniParts(spots) {
  return spots.flatMap(([x, y, z, size]) => [
    { geo: new CylinderGeometry(0.25, 0.3, 1, 6), x, y: y + size * 0.25, z, sx: size * 0.5, sy: size * 0.5, sz: size * 0.5, color: STEM_TOP },
    { geo: new SphereGeometry(1, 9, 5, 0, FULL_TURN, 0, Math.PI / 2), x, y: y + size * 0.5, z, sx: size * 0.5, sy: size * 0.38, sz: size * 0.5, color: MINI_CAP },
  ]);
}

function buildCap(body, m, flash) {
  const cap = new Group();
  cap.position.y = CAP_PIVOT_Y;
  cap.rotation.x = CAP_TILT;
  const shell = jitter(lathe(CAP_PROFILE, SEG.cap), 0.025, SEED.cap);
  addPart(cap, shell, m.cap, 0, -CAP_PIVOT_Y, 0, 0, 0, 0, flash);
  addDetail(cap, jitter(lathe(DISH_PROFILE, SEG.dish), 0.02, SEED.dish), m.dish, 0, -CAP_PIVOT_Y, 0);
  cap.add(mergedMesh(gillParts(), { roughness: 0.8 }));
  cap.add(mergedMesh(spotParts(), { flat: false, roughness: 0.6 }));
  const crown = [[0.3, 0.1], [-0.35, -0.2], [0.05, 0.45]].map(([x, z], i) => [x, along(CAP_PROFILE, 7.4).y - CAP_PIVOT_Y - 0.03, z, 0.3 - i * 0.04]);
  cap.add(mergedMesh(miniParts(crown), { flat: false, roughness: 0.7 }));
  body.add(cap);
  return cap;
}

// ---- roots, small mushrooms, arms, pods ------------------------------------------------------------

function buildRoots(body) {
  const parts = Array.from({ length: ROOTS }, (_, i) => {
    const a = (i / ROOTS) * FULL_TURN + 0.2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const points = [[0.7 * s, 0.7, 0.7 * c], [1.15 * s, 0.32, 1.15 * c], [1.55 * s, 0.14, 1.55 * c], [1.95 * s, 0.07, 1.95 * c]];
    return { geo: tube(points, 0.2, { tubular: 12, radial: 6, endScale: 0.25 }), x: 0, y: 0, z: 0, color: ROOT };
  });
  body.add(mergedMesh(parts, { cast: true, flat: false, roughness: 0.9 }));
}

function buildBodyMinis(body) {
  const spots = [[-0.95, 0.4, 0.85, 0.5], [0.98, 0.35, 0.7, 0.42], [0.25, 0.3, 1.25, 0.34], [-1.05, 1.05, -0.35, 0.4], [1.08, 1.2, -0.3, 0.46], [0, 1.5, -1.0, 0.4]];
  body.add(mergedMesh(miniParts(spots), { flat: false, roughness: 0.7 }));
}

function buildArm(body, m, flash, side) {
  const arm = new Group();
  arm.position.set(side * 1.1, 1.65, 0.1);
  const path = [[0, 0, 0], [side * 0.35, -0.45, 0.1], [side * 0.5, -0.9, 0.25], [side * 0.42, -1.25, 0.42]];
  addPart(arm, tube(path, 0.24, { tubular: 14, radial: 8, endScale: 0.7 }), m.arm, 0, 0, 0, 0, 0, 0, flash);
  addDetail(arm, new SphereGeometry(0.3, 10, 8), m.arm, 0, 0, 0);
  const [hx, hy, hz] = path[3];
  addDetail(arm, new SphereGeometry(0.2, 10, 8), m.arm, hx, hy, hz);
  const fingers = [-0.16, 0, 0.16].map((dx) => ({
    geo: tube([[hx, hy, hz], [hx + dx * 0.6, hy - 0.14, hz + 0.14], [hx + dx, hy - 0.3, hz + 0.24]], 0.07, { tubular: 6, radial: 5, endScale: 0.3 }),
    x: 0, y: 0, z: 0, color: ARM,
  }));
  arm.add(mergedMesh(fingers, { flat: false, roughness: 0.7 }));
  body.add(arm);
  return arm;
}

function buildPods(body, m, orbitals) {
  for (let i = 0; i < POD.count; i += 1) {
    const angle = (i / POD.count) * FULL_TURN;
    const pod = addDetail(body, new DodecahedronGeometry(POD.radius, 0), m.spore, Math.cos(angle) * POD.orbit, 1.65, Math.sin(angle) * POD.orbit);
    pod.userData.orbitAngle = angle;
    pod.userData.orbitRadius = POD.orbit;
    pod.add(glowSprite(SPORE, POD.halo));
    orbitals.push(pod);
  }
}

// Pure function of t: sways the cap and its load and breathes the eye halos. The battle loop owns the body,
// arms and pods, so only the cap group and the sprites are touched.
function makeIdle(cap, halos) {
  return (t) => {
    cap.rotation.x = CAP_TILT + Math.sin(t * IDLE.swayX) * IDLE.swayXAmp;
    cap.rotation.z = Math.sin(t * IDLE.swayZ) * IDLE.swayZAmp;
    const size = IDLE.halo * (1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp);
    for (const halo of halos) halo.scale.set(size, size, 1);
  };
}

export function buildSporeKing(body, flashMeshes, orbitals) {
  const m = materials();
  addPart(body, jitter(lathe(STALK, SEG.stalk), 0.03, SEED.stalk), m.stalk, 0, 0, 0, 0, 0, 0, flashMeshes);
  const halos = addFace(body, m);
  buildRoots(body);
  buildBodyMinis(body);
  const cap = buildCap(body, m, flashMeshes);
  const rightArm = buildArm(body, m, flashMeshes, -1);
  const leftArm = buildArm(body, m, flashMeshes, 1);
  buildPods(body, m, orbitals);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle(cap, halos) };
}
