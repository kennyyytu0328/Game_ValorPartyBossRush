// Frost Yeti (stage 3-1): a hunched, ape-like snow giant. A round body, shoulder hump and arms layered with
// soft fur clumps, a blue face with a heavy brow, tusks and a hinged jaw under curled ram horns of ice, an icicle
// beard, very long arms that hang to blue knuckled hands, and three ice shards that circle it.
// The beard sways and the jaw works in `idle(t)`.
import { ConeGeometry, Group, SphereGeometry } from '../vendor/three-slim.js';
import { addPart, mat } from '../model-parts.js';
import { aim, blob, coneAlong, eye, glowSprite, jitter, lathe, lerp, orbitRing, tube, vertexMesh } from '../model-kit.js';
import { seededRand } from '../textures/core.js';
import { createSkinTexture } from '../textures.js';

// Measured top of the model at rest (the horn curls); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.4;
const RADIUS = 1.95;
const FULL_TURN = Math.PI * 2;
const COLORS = {
  furTop: '#ffffff', furBottom: '#b4daf5', fur: 0xf6fbff, furShade: 0xc9e4f8, furTip: 0xa9d2f2, skin: 0x5db4ea, skinDark: 0x2c78b8,
  brow: 0x1e3a8a, mouth: 0x0c2a4a, fang: 0xffffff, ice: 0xbfe9ff, iceGlow: 0x0284c7, eye: 0x38bdf8, claw: 0xe0f2fe,
};
const SEED = { torso: 3, hump: 5, head: 7, face: 9, jaw: 11, legL: 13, legR: 15, tufts: 17, ruff: 19, arm: 21, fist: 23 };

const TORSO = { rx: 1.3, ry: 1.2, rz: 1.1, y: 1.95, z: -0.15 };
const HUMP = { rx: 1.45, ry: 0.72, rz: 0.95, y: 2.5, z: -0.4 };
const HEAD = { rx: 0.58, ry: 0.52, rz: 0.55, y: 2.82, z: 0.82 };
const FACE = { rx: 0.44, ry: 0.4, rz: 0.34, y: 2.8, z: 1.08 };
const LEG = { x: 0.78, y: 0.62, z: 0.05, rx: 0.55, ry: 0.6 };
const EYE = { x: 0.21, y: 2.93, z: 1.38, radius: 0.1, halo: 0.4 };
const JAW = { y: 2.62, z: 0.98, rest: 0.1, open: 0.28, speed: 1.1 };
const SHOULDER = { x: 1.55, y: 2.6, z: 0.0 };
const ARM_PATH = [[0, 0, 0], [0.35, -0.8, 0.05], [0.4, -1.55, 0.3], [0.4, -2.1, 0.5]];
const ARM_RADIUS = 0.36;
const ARM_END_SCALE = 1.1;
const FIST = { rx: 0.4, ry: 0.36, rz: 0.42, down: -2.15, forward: 0.55 };
const HORN_PATH = [[0.4, 3.05, 0.72], [0.85, 3.22, 0.62], [1.1, 2.98, 0.42], [1.02, 2.62, 0.52], [0.78, 2.56, 0.78]];
const BEARD = { y: 2.52, z: 1.3, count: 7, half: 0.36, swayAmp: 0.07, swaySpeed: 1.2 };
// Outside the arms, which hang between radius 1.2 and 2.3 at this height.
const SHARD = { count: 3, orbit: 2.7, y: 1.5, size: 0.26, halo: 0.55 };
// A clump is a teardrop (profile as fractions of width and length); `shade` colours it root to tip.
const CLUMP = { sides: 4, droop: 1.4, inset: 0.05, wobble: 0.3, profile: [[0.7, 0], [1, 0.25], [0.55, 0.65], [0.12, 0.92], [0, 1]] };
// [width, length] of the three clump sizes.
const CLUMP_SIZES = [[0.22, 0.7], [0.27, 0.8], [0.19, 0.55]];
const FUR_ROWS = {
  torso: [[0.8, 9], [0.5, 10], [0.2, 11], [-0.1, 11], [-0.4, 11], [-0.65, 10]],
  hump: [[0.9, 6], [0.6, 9], [0.3, 7], [0, 8]],
  head: [[0.85, 5], [0.5, 7], [0.15, 7]],
  leg: [[0.7, 4], [0.35, 4], [0, 4]],
};
// Arm fur: stations along the arm (fraction of its length) and clumps round each.
const ARM_FUR = { stations: [0.08, 0.24, 0.4, 0.56, 0.72, 0.86, 0.97], around: 3, reach: 0.85, droop: 1.2, outward: 0.5 };
const FUR_MATERIAL = { baseColor: COLORS.fur, flat: false, roughness: 0.95, metalness: 0, emissive: 0x5aa0d8, emissiveIntensity: 0.18 };
const CLAW_REACH = { forward: 0.38, down: 0.1, length: 0.26, radius: 0.06 };

function materials() {
  const furTex = createSkinTexture({ top: COLORS.furTop, bottom: COLORS.furBottom, pattern: 'fur', seed: 51 });
  const fur = { roughness: 0.92, metalness: 0, flat: false };
  return {
    fur: mat(0xffffff, { ...fur, map: furTex }),
    skin: mat(COLORS.skin, { roughness: 0.7, metalness: 0, flat: false }),
    ice: mat(COLORS.ice, { roughness: 0.2, metalness: 0.1, emissive: COLORS.iceGlow, emissiveIntensity: 0.4 }),
  };
}

// ---- fur: soft teardrop clumps in overlapping rows, hanging like shingles ----------------------------

// Point and outward normal on an ellipsoid at unit-sphere direction (ux, uy, uz).
function ellipsoidPoint({ cx, cy, cz, rx, ry, rz }, [ux, uy, uz]) {
  const normal = [ux / rx, uy / ry, uz / rz];
  const length = Math.hypot(...normal);
  return { point: [cx + rx * ux, cy + ry * uy, cz + rz * uz], normal: normal.map((n) => n / length) };
}

// One smooth clump whose base sits at `base` and which hangs along `dir`.
function clump(base, dir, [width, length], color) {
  const profile = CLUMP.profile.map(([r, h]) => [width * r, length * h]);
  const norm = Math.hypot(...dir);
  return { geo: lathe(profile, CLUMP.sides), x: base[0], y: base[1], z: base[2], ...aim(...dir.map((d) => d / norm)), gradient: color };
}

const clumpColor = (rand) => (rand() < 0.5 ? [COLORS.furShade, COLORS.fur] : [COLORS.furTip, COLORS.fur]);

// `rows` are [height in -1..1, count] pairs, top to bottom; `skip(u)` rejects spots taken by the face.
function furRows(ellipsoid, rows, seed, { skip = () => false, scale = 1 } = {}) {
  const rand = seededRand(seed);
  const parts = [];
  rows.forEach(([height, count], row) => {
    for (let j = 0; j < count; j += 1) {
      const phi = ((j + (row % 2) * 0.5) / count) * FULL_TURN + (rand() - 0.5) * CLUMP.wobble;
      const uy = Math.max(-1, Math.min(1, height + (rand() - 0.5) * CLUMP.wobble * 0.3));
      const ring = Math.sqrt(1 - uy * uy);
      const u = [ring * Math.sin(phi), uy, ring * Math.cos(phi)];
      if (skip(u)) continue;
      const { point, normal } = ellipsoidPoint(ellipsoid, u);
      const size = CLUMP_SIZES[Math.floor(rand() * CLUMP_SIZES.length)].map((v) => v * scale);
      const base = point.map((p, i) => p - normal[i] * CLUMP.inset);
      parts.push(clump(base, [normal[0], normal[1] - CLUMP.droop, normal[2]], size, clumpColor(rand)));
    }
  });
  return parts;
}

const shape = ({ x = 0, y, z, rx, ry, rz }) => ({ cx: x, cy: y, cz: z, rx, ry, rz });
const faceZone = ([ux, uy, uz]) => uz > 0.35 && Math.abs(ux) < 0.85 && uy > -0.55 && uy < 0.55;

function bodyFur() {
  const leg = (side) => furRows(shape({ x: side * LEG.x, y: LEG.y, z: LEG.z, rx: LEG.rx, ry: LEG.ry, rz: LEG.rx }), FUR_ROWS.leg, SEED.tufts + 3 + side, { scale: 0.8 });
  return [
    ...furRows(shape(TORSO), FUR_ROWS.torso, SEED.tufts),
    ...furRows(shape(HUMP), FUR_ROWS.hump, SEED.tufts + 1),
    ...furRows(shape(HEAD), FUR_ROWS.head, SEED.ruff, { skip: faceZone, scale: 0.9 }),
    ...leg(-1), ...leg(1),
  ];
}

// ---- body, legs, head, face -----------------------------------------------------------------------

function buildBody(body, m, flash) {
  for (const [side, seed] of [[-1, SEED.legL], [1, SEED.legR]]) {
    const leg = addPart(body, blob(LEG.rx, LEG.ry, { rings: 8, segs: 14, seed }), m.fur, side * LEG.x, LEG.y, LEG.z, 0, 0, 0, flash);
    leg.scale.z = 1.2;
  }
  const torso = addPart(body, blob(TORSO.rx, TORSO.ry, { rings: 12, segs: 20, seed: SEED.torso }), m.fur, 0, TORSO.y, TORSO.z, 0, 0, 0, flash);
  torso.scale.z = TORSO.rz / TORSO.rx;
  const hump = addPart(body, blob(HUMP.rx, HUMP.ry, { rings: 10, segs: 18, seed: SEED.hump }), m.fur, 0, HUMP.y, HUMP.z, 0, 0, 0, flash);
  hump.scale.z = HUMP.rz / HUMP.rx;
  const tufts = vertexMesh(body, bodyFur(), FUR_MATERIAL, flash);
  tufts.castShadow = false;
}

function buildHead(body, m, flash) {
  const head = addPart(body, blob(HEAD.rx, HEAD.ry, { rings: 9, segs: 16, seed: SEED.head }), m.fur, 0, HEAD.y, HEAD.z, 0, 0, 0, flash);
  head.scale.z = HEAD.rz / HEAD.rx;
  const face = addPart(body, blob(FACE.rx, FACE.ry, { rings: 8, segs: 14, seed: SEED.face }), m.skin, 0, FACE.y, FACE.z, 0, 0, 0, flash);
  face.scale.z = FACE.rz / FACE.rx;
  face.castShadow = false;
  vertexMesh(body, faceParts(), { baseColor: COLORS.skinDark, flat: false, roughness: 0.6, metalness: 0 }, null).castShadow = false;
  for (const side of [-1, 1]) {
    eye(body, { x: side * EYE.x, y: EYE.y, z: EYE.z, radius: EYE.radius, iris: COLORS.eye, glow: 1.2 });
    const halo = glowSprite(COLORS.eye, EYE.halo);
    halo.position.set(side * EYE.x, EYE.y, EYE.z + 0.12);
    body.add(halo);
  }
}

// Brow ridge, nose, nostrils, dark mouth and the upper tusks.
function faceParts() {
  const brow = (side) => ({ geo: jitter(new SphereGeometry(1, 8, 6), 0.02, SEED.face + side), x: side * 0.22, y: EYE.y + 0.13, z: EYE.z - 0.04, rz: side * 0.35, sx: 0.26, sy: 0.08, sz: 0.2, color: COLORS.brow });
  const nostril = (side) => ({ geo: new SphereGeometry(0.05, 6, 5), x: side * 0.08, y: 2.7, z: 1.5, color: COLORS.mouth });
  const tusk = (side) => ({ geo: new ConeGeometry(0.055, 0.28, 5), x: side * 0.2, y: 2.52, z: 1.34, rz: Math.PI, color: COLORS.fang });
  return [
    brow(-1), brow(1), nostril(-1), nostril(1),
    { geo: new SphereGeometry(0.1, 8, 6), x: 0, y: 2.76, z: 1.45, sx: 1.1, sy: 0.9, sz: 0.9, color: COLORS.skinDark },
    { geo: new SphereGeometry(1, 10, 6), x: 0, y: 2.6, z: 1.3, sx: 0.3, sy: 0.07, sz: 0.1, color: COLORS.mouth },
    tusk(-1), tusk(1),
  ];
}

function buildJaw(body, m) {
  const jaw = new Group();
  jaw.position.set(0, JAW.y, JAW.z);
  jaw.rotation.x = JAW.rest;
  const tusk = (side) => ({ geo: new ConeGeometry(0.05, 0.22, 5), x: side * 0.16, y: 0.1, z: 0.4, rx: -0.15, color: COLORS.fang });
  const parts = [
    { geo: jitter(new SphereGeometry(1, 10, 7), 0.015, SEED.jaw), x: 0, y: -0.04, z: 0.34, sx: 0.31, sy: 0.12, sz: 0.38, color: COLORS.skin },
    tusk(-1), tusk(1),
  ];
  vertexMesh(jaw, parts, { baseColor: COLORS.skin, flat: false, roughness: 0.6, metalness: 0 }, null).castShadow = false;
  body.add(jaw);
  return jaw;
}

// ---- horns, beard ---------------------------------------------------------------------------------

function buildHorns(body) {
  const horn = (side) => ({
    geo: tube(HORN_PATH.map(([x, y, z]) => [side * x, y, z]), 0.2, { tubular: 18, radial: 6, endScale: 0.25 }), x: 0, y: 0, z: 0, color: COLORS.ice,
  });
  const mesh = vertexMesh(body, [horn(-1), horn(1)], { baseColor: COLORS.ice, flat: true, roughness: 0.2, metalness: 0.1, emissive: COLORS.iceGlow, emissiveIntensity: 0.4 }, null);
  mesh.castShadow = false;
}

// Icicles hanging from the chin, longest in the middle; the group's origin is the chin so it sways from there.
function buildBeard(body) {
  const beard = new Group();
  beard.position.set(0, BEARD.y, BEARD.z);
  const parts = Array.from({ length: BEARD.count }, (_, i) => {
    const u = (i / (BEARD.count - 1)) * 2 - 1;
    const length = lerp(0.62, 0.3, Math.abs(u)) + (i % 2) * 0.08;
    return { geo: new ConeGeometry(0.075, length, 5), x: u * BEARD.half, y: -length / 2 - 0.02, z: -Math.abs(u) * 0.14, rx: Math.PI, rz: -u * 0.2, color: COLORS.ice };
  });
  const mesh = vertexMesh(beard, parts, { baseColor: COLORS.ice, flat: true, roughness: 0.2, metalness: 0.1, emissive: COLORS.iceGlow, emissiveIntensity: 0.4 }, null);
  mesh.castShadow = false;
  body.add(beard);
  return beard;
}

// ---- arms -----------------------------------------------------------------------------------------

function armPoints(side) {
  return ARM_PATH.map(([x, y, z]) => [side * x, y, z]);
}

// Point `fraction` of the way along the arm (a polyline through ARM_PATH).
function armAt(fraction) {
  const scaled = fraction * (ARM_PATH.length - 1);
  const i = Math.min(Math.floor(scaled), ARM_PATH.length - 2);
  return ARM_PATH[i].map((v, k) => lerp(v, ARM_PATH[i + 1][k], scaled - i));
}

function armFur(side) {
  const rand = seededRand(SEED.arm + side);
  return ARM_FUR.stations.flatMap((fraction, station) => {
    const [x, y, z] = armAt(fraction);
    return Array.from({ length: ARM_FUR.around }, (_, k) => {
      const angle = (k / ARM_FUR.around) * FULL_TURN + station * 0.9;
      const out = [Math.cos(angle), 0, Math.sin(angle)];
      const base = [side * x + out[0] * ARM_RADIUS * ARM_FUR.reach, y, z + out[2] * ARM_RADIUS * ARM_FUR.reach];
      const size = CLUMP_SIZES[Math.floor(rand() * CLUMP_SIZES.length)].map((v) => v * (1 - fraction * 0.25));
      return clump(base, [out[0] * ARM_FUR.outward, -ARM_FUR.droop, out[2] * ARM_FUR.outward], size, clumpColor(rand));
    });
  });
}

function fistParts(side) {
  const knuckle = (i) => ({
    geo: jitter(new SphereGeometry(0.11, 8, 6), 0.01, SEED.fist + i), x: side * ARM_PATH[3][0] + (i - 1.5) * 0.17, y: FIST.down - 0.02, z: FIST.forward + 0.3, color: COLORS.skin,
  });
  return [
    { geo: blob(FIST.rx, FIST.ry, { rings: 8, segs: 12, seed: SEED.fist }), x: side * ARM_PATH[3][0], y: FIST.down, z: FIST.forward, sz: FIST.rz / FIST.rx, color: COLORS.skin },
    ...[0, 1, 2, 3].map(knuckle),
  ];
}

// Ice claws are crystal, so they are flat-shaded in a mesh of their own.
function clawParts(side) {
  return [0, 1, 2, 3].map((i) => {
    const base = [side * ARM_PATH[3][0] + (i - 1.5) * 0.17, FIST.down - CLAW_REACH.down, FIST.forward + CLAW_REACH.forward];
    return coneAlong(base, [0, -0.45, 1], CLAW_REACH.length, CLAW_REACH.radius, 5, COLORS.claw);
  });
}

function buildArm(body, m, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  addPart(arm, tube(armPoints(side), ARM_RADIUS, { tubular: 18, radial: 10, endScale: ARM_END_SCALE }), m.fur, 0, 0, 0, 0, 0, 0, flash);
  vertexMesh(arm, armFur(side), FUR_MATERIAL, flash).castShadow = false;
  vertexMesh(arm, fistParts(side), { baseColor: COLORS.skin, flat: false, roughness: 0.65, metalness: 0 }, flash).castShadow = false;
  vertexMesh(arm, clawParts(side), { baseColor: COLORS.claw, flat: true, roughness: 0.2, metalness: 0.1 }, null).castShadow = false;
  body.add(arm);
  return arm;
}

// ---- ice shards that circle the body low, below the face ---------------------------------------------

function buildShards(body, m, orbitals) {
  orbitRing(body, orbitals, { ...SHARD, material: m.ice, halo: [COLORS.eye, SHARD.halo] });
}

// Pure function of t: the beard sways and the jaw works. The battle loop owns the body, the arms and the
// shards, so only the beard and jaw groups are touched.
function makeIdle(beard, jaw) {
  return (t) => {
    beard.rotation.z = Math.sin(t * BEARD.swaySpeed) * BEARD.swayAmp;
    beard.rotation.x = Math.sin(t * BEARD.swaySpeed * 0.7 + 1) * BEARD.swayAmp * 0.6;
    jaw.rotation.x = JAW.rest + (Math.sin(t * JAW.speed) * 0.5 + 0.5) * JAW.open;
  };
}

export function buildFrostYeti(body, flashMeshes, orbitals) {
  const m = materials();
  buildBody(body, m, flashMeshes);
  buildHead(body, m, flashMeshes);
  const jaw = buildJaw(body, m);
  buildHorns(body);
  const beard = buildBeard(body);
  const rightArm = buildArm(body, m, flashMeshes, -1);
  const leftArm = buildArm(body, m, flashMeshes, 1);
  buildShards(body, m, orbitals);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle(beard, jaw) };
}
