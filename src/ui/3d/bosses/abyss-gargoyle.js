// Abyss Gargoyle (stage 4-1): a hunched stone gargoyle crouching on a broken pillar. Long clawed arms rest on
// the pillar's rim, folded bat wings arch behind the shoulders, and the horned, beaked face glows violet through
// its eyes, mouth and chest crystals; violet light also leaks from cracks in the pillar. Stone is flat-shaded.
// The head turns and the wings flex in `idle(t)`. Magma Dragon (2-3) is the four-legged one with open wings;
// this one squats, with wings folded down behind it.
import { Group, OctahedronGeometry } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import {
  blob, coneAlong, eye, glowSprite, jitter, tube, vertexMesh,
} from '../model-kit.js';
import { createSkinTexture } from '../textures.js';
import { GARGOYLE_COLORS as C, WING, buildPillar, buildWing } from './abyss-gargoyle-parts.js';

// Measured top of the model at rest (the wing arches); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.27;
const RADIUS = 2.15;
const SEED = { torso: 3, hump: 5, hips: 7, skull: 9, arm: 11, leg: 13, brow: 15 };

const TORSO = { rx: 0.82, ry: 0.98, y: 2.08, z: -0.12, lean: 0.62 };
const HUMP = { rx: 1.05, ry: 0.5, y: 2.6, z: 0.0, depth: 0.72 };
const HIPS = { rx: 0.72, ry: 0.6, y: 1.62, z: -0.55 };
const SKULL = { y: 0.12, z: 0.3, radius: 0.5, scale: [1, 0.88, 1.1] };
const HEAD_PIVOT = [0, 2.72, 0.7];
const EYE = { x: 0.24, y: 0.2, z: 0.72, radius: 0.11, halo: 0.45 };
const SHOULDER = { x: 1.0, y: 2.6, z: 0.15 };
const ARM_PATH = [[0, 0, 0], [0.25, -0.8, -0.15], [-0.1, -1.25, 0.45], [-0.3, -1.4, 0.7]];
const ARM_RADIUS = 0.3;
const LEG_PATH = [[0.55, 1.7, -0.45], [0.9, 2.0, 0.3], [0.7, 1.42, 0.55], [0.68, 1.15, 0.5]];
const LEG_RADIUS = 0.34;
const TAIL_PATH = [[0, 1.5, -0.9], [0, 1.15, -1.55], [0.25, 0.8, -2.1], [0.7, 0.5, -2.3]];
const CHEST_GEM = { x: 0.3, y: 2.0, z: 0.8, size: 0.2, halo: 0.9 };
const MOUTH = { y: -0.13, z: 0.78 };
const IDLE = { turn: 0.6, turnAmp: 0.22, flex: 0.9, flexAmp: 0.045, nod: 0.45, nodAmp: 0.04 };

function materials() {
  const tex = createSkinTexture({ top: '#8b6bc4', bottom: '#3a2468', pattern: 'stone', seed: 51 });
  return {
    tex,
    stone: mat(0xffffff, { map: tex, roughness: 0.85, metalness: 0.1, emissive: C.stoneDark, emissiveIntensity: 0.25 }),
  };
}

// ---- torso, hips, tail, back spikes ---------------------------------------------------------------

function buildTorso(body, m, flash) {
  const torso = addPart(body, blob(TORSO.rx, TORSO.ry, { rings: 9, segs: 12, seed: SEED.torso }), m.stone, 0, TORSO.y, TORSO.z, TORSO.lean, 0, 0, flash);
  addPart(body, blob(HIPS.rx, HIPS.ry, { rings: 8, segs: 12, seed: SEED.hips }), m.stone, 0, HIPS.y, HIPS.z, 0.2, 0, 0, flash);
  const hump = addPart(body, blob(HUMP.rx, HUMP.ry, { rings: 8, segs: 12, seed: SEED.hump }), m.stone, 0, HUMP.y, HUMP.z, 0.15, 0, 0, flash);
  hump.scale.z = HUMP.depth;
  return torso;
}

function backParts() {
  const spike = (i) => coneAlong([0, 2.95 - i * 0.12, -0.55 - i * 0.28], [0, 1, -0.9 - i * 0.2], 0.55 - i * 0.05, 0.12, 4, C.stoneDark);
  const spikes = [0, 1, 2, 3, 4].map(spike);
  const tail = { geo: tube(TAIL_PATH, 0.24, { tubular: 14, radial: 6, endScale: 0.3 }), x: 0, y: 0, z: 0, color: C.stone };
  const barb = coneAlong(TAIL_PATH[3], [0.7, -0.4, -0.3], 0.5, 0.16, 4, C.claw);
  return [...spikes, tail, barb];
}

// ---- legs and arms ---------------------------------------------------------------------------------

function toes(x, y, z, side) {
  return [-0.2, 0, 0.2].map((dx) => coneAlong([x + dx * side, y, z], [dx * 0.4, -0.5, 1], 0.42, 0.075, 4, C.claw));
}

function legParts(side) {
  const flip = ([x, y, z]) => [side * x, y, z];
  const [fx, fy, fz] = flip(LEG_PATH[3]);
  return [
    { geo: tube(LEG_PATH.map(flip), LEG_RADIUS, { tubular: 14, radial: 8, endScale: 0.6 }), x: 0, y: 0, z: 0, color: C.stone },
    { geo: blob(0.28, 0.2, { rings: 5, segs: 8, seed: SEED.leg }), x: fx, y: fy - 0.02, z: fz + 0.2, rx: Math.PI / 2, sz: 1.3, color: C.stoneDark },
    ...toes(fx, fy - 0.02, fz + 0.45, side),
  ];
}

function buildLegs(body, flash) {
  const parts = [...legParts(-1), ...legParts(1)];
  vertexMesh(body, parts, { baseColor: C.stone, flat: true, roughness: 0.85, metalness: 0.1 }, flash);
}

function armParts(side) {
  const flip = ([x, y, z]) => [side * x, y, z];
  const [hx, hy, hz] = flip(ARM_PATH[3]);
  const finger = (dx, reach) => coneAlong([hx + dx * side, hy, hz + 0.1], [dx * 0.5, -0.45, 1], reach, 0.09, 4, C.claw);
  return [
    { geo: tube(ARM_PATH.map(flip), ARM_RADIUS, { tubular: 16, radial: 8, endScale: 0.7 }), x: 0, y: 0, z: 0, color: C.stone },
    { geo: blob(0.46, 0.34, { rings: 6, segs: 10, seed: SEED.arm }), x: 0, y: 0.05, z: 0, color: C.stoneDark },
    { geo: blob(0.3, 0.24, { rings: 6, segs: 8, seed: SEED.arm + 1 }), x: hx, y: hy, z: hz, color: C.stoneDark },
    finger(-0.18, 0.55), finger(0, 0.62), finger(0.18, 0.55),
  ];
}

function buildArm(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  vertexMesh(arm, armParts(side), { baseColor: C.stone, flat: true, roughness: 0.85, metalness: 0.1 }, flash);
  body.add(arm);
  return arm;
}

// ---- head ------------------------------------------------------------------------------------------

function headParts() {
  const horn = (side) => ({
    geo: tube([[side * 0.28, 0.42, 0.2], [side * 0.5, 0.75, -0.05], [side * 0.62, 1.0, -0.5], [side * 0.55, 1.1, -0.85]], 0.13, { tubular: 12, radial: 6, endScale: 0.15 }),
    x: 0, y: 0, z: 0, color: C.horn,
  });
  const brow = (side) => ({ geo: jitter(new OctahedronGeometry(0.5, 0), 0.02, SEED.brow + side), x: side * 0.27, y: 0.37, z: 0.68, rz: side * 0.35, sx: 0.5, sy: 0.14, sz: 0.5, color: C.stoneDark });
  const ear = (side) => coneAlong([side * 0.45, 0.25, 0.15], [side * 1, 0.5, -0.35], 0.5, 0.11, 4, C.stoneDark);
  const tooth = (side, i) => coneAlong([side * (0.17 - i * 0.015), -0.1, 0.72 + i * 0.16], [0, -1, 0], 0.17, 0.045, 4, C.claw);
  const beak = coneAlong([0, 0.0, 0.62], [0, -0.22, 1], 0.85, 0.27, 5, C.stone);
  const hook = coneAlong([0, -0.14, 1.38], [0, -1, 0.35], 0.3, 0.1, 4, C.stoneDark);
  const teeth = [-1, 1].flatMap((side) => [0, 1, 2].map((i) => tooth(side, i)));
  return [horn(-1), horn(1), brow(-1), brow(1), ear(-1), ear(1), beak, hook, ...teeth];
}

function jawParts() {
  const tusk = (side) => coneAlong([side * 0.14, -0.24, 0.98], [side * 0.1, 1, 0.2], 0.3, 0.06, 4, C.claw);
  return [coneAlong([0, -0.2, 0.52], [0, -0.14, 1], 0.7, 0.21, 5, C.stoneDark), tusk(-1), tusk(1)];
}

function buildHead(body, m, flash) {
  const head = new Group();
  head.position.set(...HEAD_PIVOT);
  const skull = addPart(head, blob(SKULL.radius, SKULL.radius, { rings: 8, segs: 12, seed: SEED.skull }), m.stone, 0, SKULL.y, SKULL.z, 0, 0, 0, flash);
  skull.scale.set(...SKULL.scale);
  vertexMesh(head, headParts(), { baseColor: C.stone, flat: true, roughness: 0.8 }, null).castShadow = false;
  vertexMesh(head, jawParts(), { baseColor: C.stoneDark, flat: true, roughness: 0.8 }, null).castShadow = false;
  const mouth = coneAlong([0, MOUTH.y, MOUTH.z - 0.25], [0, 0, 1], 0.6, 0.06, 4, C.glow);
  vertexMesh(head, [{ ...mouth, sx: 3, sz: 0.3 }], { baseColor: C.glow, emissive: C.glow, emissiveIntensity: 1.5, roughness: 0.3, flat: true }, null).castShadow = false;
  for (const side of [-1, 1]) {
    eye(head, { x: side * EYE.x, y: EYE.y, z: EYE.z, radius: EYE.radius, iris: C.glow, glow: 1.6 });
    const halo = glowSprite(C.glow, EYE.halo);
    halo.position.set(side * EYE.x, EYE.y, EYE.z + 0.14);
    head.add(halo);
  }
  body.add(head);
  return head;
}

// Two glowing crystals set into the chest, between the arms.
function buildChestGems(body) {
  const glow = mat(C.glow, { emissive: C.glow, emissiveIntensity: 1.6, roughness: 0.2, flat: true });
  for (const side of [-1, 1]) {
    const gem = addDetail(body, new OctahedronGeometry(CHEST_GEM.size, 0), glow, side * CHEST_GEM.x, CHEST_GEM.y, CHEST_GEM.z);
    gem.scale.y = 1.6;
    gem.rotation.z = side * 0.3;
  }
  const halo = glowSprite(C.glow, CHEST_GEM.halo);
  halo.position.set(0, CHEST_GEM.y, CHEST_GEM.z + 0.1);
  body.add(halo);
}

// Pure function of t: the head sweeps and nods, the wings breathe. The battle loop owns the body and the arms.
function makeIdle(head, wings) {
  return (t) => {
    head.rotation.y = Math.sin(t * IDLE.turn) * IDLE.turnAmp;
    head.rotation.x = Math.sin(t * IDLE.nod) * IDLE.nodAmp;
    wings.forEach((wing, i) => {
      const side = i === 0 ? -1 : 1;
      wing.rotation.y = side * (WING.sweep + Math.sin(t * IDLE.flex) * IDLE.flexAmp);
    });
  };
}

export function buildAbyssGargoyle(body, flashMeshes) {
  const m = materials();
  buildPillar(body, m.tex);
  buildTorso(body, m, flashMeshes);
  vertexMesh(body, backParts(), { baseColor: C.stone, flat: true, roughness: 0.85 }, null).castShadow = false;
  buildLegs(body, flashMeshes);
  const head = buildHead(body, m, flashMeshes);
  const rightArm = buildArm(body, flashMeshes, -1);
  const leftArm = buildArm(body, flashMeshes, 1);
  const wings = [buildWing(body, flashMeshes, -1), buildWing(body, flashMeshes, 1)];
  buildChestGems(body);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle(head, wings) };
}
