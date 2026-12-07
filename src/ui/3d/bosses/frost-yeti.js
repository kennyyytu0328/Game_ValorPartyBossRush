// Frost Yeti (stage 3-1): a hunched, ape-like snow giant. A round body and shoulder hump layered with fur
// tufts, a blue face with a heavy brow, tusks and a hinged jaw under curled ram horns of ice, an icicle
// beard, very long arms that hang to blue knuckled hands, and three ice shards that circle it.
// The beard sways and the jaw works in `idle(t)`.
import { ConeGeometry, Group, OctahedronGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import { aim, blob, eye, glowSprite, jitter, lerp, tube, vertexMesh } from '../model-kit.js';
import { seededRand } from '../textures/core.js';
import { createSkinTexture } from '../textures.js';

// Measured top of the model at rest (the horn curls); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.49;
const RADIUS = 1.95;
const FULL_TURN = Math.PI * 2;
const COLORS = {
  furTop: '#f4fbff', furBottom: '#a8d4f2', fur: 0xeaf6ff, furShade: 0xb6d9f2, skin: 0x5db4ea, skinDark: 0x2c78b8,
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
const SHARD = { count: 3, orbit: 1.95, y: 1.5, size: 0.26, halo: 0.55 };
const TUFT = { sides: 4, minLength: 0.16, maxLength: 0.3, droop: 0.95, width: 0.2 };
const TUFT_COUNT = { torso: 190, hump: 70, head: 36, leg: 18, arm: 26 };

function materials() {
  const furTex = createSkinTexture({ top: COLORS.furTop, bottom: COLORS.furBottom, pattern: 'fur', seed: 51 });
  const fur = { roughness: 0.92, metalness: 0, flat: false };
  return {
    fur: mat(0xffffff, { ...fur, map: furTex }),
    skin: mat(COLORS.skin, { roughness: 0.7, metalness: 0, flat: false }),
    ice: mat(COLORS.ice, { roughness: 0.2, metalness: 0.1, emissive: COLORS.iceGlow, emissiveIntensity: 0.4 }),
  };
}

// ---- fur tufts: cones scattered over an ellipsoid, pointing outwards and drooping --------------------

// Point and outward normal on an ellipsoid at unit-sphere direction (ux, uy, uz).
function ellipsoidPoint({ cx, cy, cz, rx, ry, rz }, [ux, uy, uz]) {
  const normal = [ux / rx, uy / ry, uz / rz];
  const length = Math.hypot(...normal);
  return { point: [cx + rx * ux, cy + ry * uy, cz + rz * uz], normal: normal.map((n) => n / length) };
}

// `skip(u)` rejects directions that would put a tuft where something else sits (the face).
function furTufts(ellipsoid, count, seed, { low = -0.9, high = 1, skip = () => false, scale = 1 } = {}) {
  const rand = seededRand(seed);
  const parts = [];
  while (parts.length < count) {
    const uy = lerp(low, high, rand());
    const phi = rand() * FULL_TURN;
    const ring = Math.sqrt(1 - uy * uy);
    const u = [ring * Math.sin(phi), uy, ring * Math.cos(phi)];
    const length = lerp(TUFT.minLength, TUFT.maxLength, rand()) * scale;
    const colour = rand() < 0.35 ? COLORS.furShade : COLORS.fur;
    if (skip(u)) continue;
    const { point, normal } = ellipsoidPoint(ellipsoid, u);
    const dir = [normal[0], normal[1] - TUFT.droop, normal[2]];
    const norm = Math.hypot(...dir);
    const unit = dir.map((d) => d / norm);
    parts.push({
      geo: new ConeGeometry(TUFT.width * scale, length, TUFT.sides),
      x: point[0] + (unit[0] * length) / 2, y: point[1] + (unit[1] * length) / 2, z: point[2] + (unit[2] * length) / 2,
      ...aim(...unit), color: colour,
    });
  }
  return parts;
}

const shape = ({ x = 0, y, z, rx, ry, rz }) => ({ cx: x, cy: y, cz: z, rx, ry, rz });
const faceZone = ([ux, uy, uz]) => uz > 0.35 && Math.abs(ux) < 0.85 && uy > -0.55 && uy < 0.55;

function bodyTufts() {
  return [
    ...furTufts(shape(TORSO), TUFT_COUNT.torso, SEED.tufts, { low: -0.7, high: 0.95 }),
    ...furTufts(shape(HUMP), TUFT_COUNT.hump, SEED.tufts + 1, { low: -0.2, high: 1 }),
    ...furTufts(shape(HEAD), TUFT_COUNT.head, SEED.ruff, { low: -0.3, high: 0.95, skip: faceZone, scale: 0.9 }),
    ...[-1, 1].flatMap((side) => furTufts(shape({ x: side * LEG.x, y: LEG.y, z: LEG.z, rx: LEG.rx, ry: LEG.ry, rz: LEG.rx }), TUFT_COUNT.leg, SEED.tufts + 3 + side, { low: -0.1, high: 0.9, scale: 0.8 })),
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
  const tufts = vertexMesh(body, bodyTufts(), { baseColor: COLORS.fur, flat: false, roughness: 0.95, metalness: 0 }, flash);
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

function armTufts(side) {
  const rand = seededRand(SEED.arm + side);
  const [, , lower, end] = ARM_PATH;
  return Array.from({ length: TUFT_COUNT.arm }, (_, i) => {
    const u = i / (TUFT_COUNT.arm - 1);
    const [x, y, z] = u < 0.5 ? ARM_PATH[1].map((v, k) => lerp(ARM_PATH[0][k], v, u * 2)) : lower.map((v, k) => lerp(v, end[k], (u - 0.5) * 2));
    const angle = rand() * FULL_TURN;
    const out = [Math.cos(angle), 0, Math.sin(angle)];
    const length = lerp(TUFT.minLength, TUFT.maxLength, rand());
    const dir = [out[0], -0.7, out[2]];
    const norm = Math.hypot(...dir);
    const unit = dir.map((d) => d / norm);
    return {
      geo: new ConeGeometry(TUFT.width * 0.8, length, TUFT.sides),
      x: side * x + out[0] * ARM_RADIUS * 0.8 + (unit[0] * length) / 2, y: y + (unit[1] * length) / 2, z: z + out[2] * ARM_RADIUS * 0.8 + (unit[2] * length) / 2,
      ...aim(...unit), color: rand() < 0.35 ? COLORS.furShade : COLORS.fur,
    };
  });
}

function fistParts(side) {
  const claw = (i) => {
    const dx = (i - 1.5) * 0.17;
    return { geo: new ConeGeometry(0.06, 0.26, 5), x: side * ARM_PATH[3][0] + dx, y: FIST.down - 0.18, z: FIST.forward + 0.38, rx: Math.PI / 2 + 0.7, color: COLORS.claw };
  };
  const knuckle = (i) => ({
    geo: jitter(new SphereGeometry(0.11, 8, 6), 0.01, SEED.fist + i), x: side * ARM_PATH[3][0] + (i - 1.5) * 0.17, y: FIST.down - 0.02, z: FIST.forward + 0.3, color: COLORS.skin,
  });
  return [
    { geo: blob(FIST.rx, FIST.ry, { rings: 8, segs: 12, seed: SEED.fist }), x: side * ARM_PATH[3][0], y: FIST.down, z: FIST.forward, sz: FIST.rz / FIST.rx, color: COLORS.skin },
    ...[0, 1, 2, 3].flatMap((i) => [knuckle(i), claw(i)]),
  ];
}

function buildArm(body, m, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  addPart(arm, tube(armPoints(side), ARM_RADIUS, { tubular: 18, radial: 10, endScale: ARM_END_SCALE }), m.fur, 0, 0, 0, 0, 0, 0, flash);
  vertexMesh(arm, armTufts(side), { baseColor: COLORS.fur, flat: false, roughness: 0.95, metalness: 0 }, flash).castShadow = false;
  vertexMesh(arm, fistParts(side), { baseColor: COLORS.skin, flat: false, roughness: 0.65, metalness: 0 }, flash).castShadow = false;
  body.add(arm);
  return arm;
}

// ---- ice shards that circle the body low, below the face ---------------------------------------------

function buildShards(body, m, orbitals) {
  for (let i = 0; i < SHARD.count; i += 1) {
    const angle = (i / SHARD.count) * FULL_TURN;
    const shard = addDetail(body, new OctahedronGeometry(SHARD.size, 0), m.ice, Math.cos(angle) * SHARD.orbit, SHARD.y, Math.sin(angle) * SHARD.orbit);
    shard.scale.y = 1.5;
    shard.userData.orbitAngle = angle;
    shard.userData.orbitRadius = SHARD.orbit;
    shard.add(glowSprite(COLORS.eye, SHARD.halo));
    orbitals.push(shard);
  }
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
