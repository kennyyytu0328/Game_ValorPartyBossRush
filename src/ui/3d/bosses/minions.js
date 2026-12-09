import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  Group,
  OctahedronGeometry,
  SphereGeometry,
} from '../vendor/three-slim.js';
import { blob, coneAlong, glowSprite, jitter, lathe, membrane, tube, vertexMesh } from '../model-kit.js';
import { SKY_COLORS, featherFan } from './sky-temple-parts.js';

// ---- goblin minion: a small goblin of the chief's tribe (fur collar, bone tooth, big ears, tusks) -----
// Four vertex-coloured meshes (body, head, one per arm) keep it far under the minion budget.

const GOBLIN_HEAD_HEIGHT = 1.55;
const GOBLIN_RADIUS = 0.65;
const GOBLIN = {
  skin: 0x7fcb4c, skinDark: 0x3e7a22, cloth: 0x7a4a2a, fur: 0x8a5a3a, bone: 0xe8d8b0, steel: 0xcbd5e1,
  white: 0xf4f4ee, pupil: 0x2a1008, mouth: 0x3a1010, ear: 0x9bd36a,
};
const GOBLIN_HEAD = { y: 1.0, z: 0.04, r: 0.28 };
const GOBLIN_EAR = [[0, 0.1], [0.14, 0.17], [0.32, 0.24], [0.5, 0.2], [0.34, 0.03], [0.18, -0.08]];
const GOBLIN_EAR_DEPTH = 0.04;
const GOBLIN_ARM_X = 0.32;
const GOBLIN_ARM_Y = 0.72;
const GOBLIN_TORSO = [[0.2, 0.38], [0.3, 0.52], [0.28, 0.7], [0.2, 0.8]];
const GOBLIN_COLLAR = [[0.24, 0.66], [0.34, 0.7], [0.36, 0.76], [0.26, 0.82]];
const GOBLIN_SEED = { torso: 9, collar: 11 };

function goblinBodyParts() {
  const leg = (side) => ({ geo: new CapsuleGeometry(0.1, 0.22, 3, 6), x: side * 0.14, y: 0.24, z: 0, color: GOBLIN.skin });
  const foot = (side) => ({ geo: new SphereGeometry(1, 8, 5), x: side * 0.14, y: 0.05, z: 0.07, sx: 0.12, sy: 0.06, sz: 0.18, color: GOBLIN.skinDark });
  const tooth = (x) => ({ geo: new ConeGeometry(0.03, 0.1, 4), x, y: 0.58, z: 0.28, rz: Math.PI, color: GOBLIN.bone });
  return [
    leg(-1), leg(1), foot(-1), foot(1),
    { geo: jitter(lathe(GOBLIN_TORSO, 12), 0.01, GOBLIN_SEED.torso), x: 0, y: 0, z: 0, color: GOBLIN.cloth },
    { geo: jitter(lathe(GOBLIN_COLLAR, 12), 0.02, GOBLIN_SEED.collar), x: 0, y: 0, z: 0, color: GOBLIN.fur },
    tooth(-0.07), tooth(0), tooth(0.07),
  ];
}

function goblinHeadParts() {
  const { y, z, r } = GOBLIN_HEAD;
  const ear = (side) => ({
    geo: membrane(GOBLIN_EAR.map(([x, v]) => [side * x, v]), GOBLIN_EAR_DEPTH), x: side * (r - 0.02), y: y + 0.04, z: z - GOBLIN_EAR_DEPTH / 2, ry: side * 0.45, color: GOBLIN.ear,
  });
  const eyeParts = (side) => [
    { geo: new SphereGeometry(0.075, 7, 5), x: side * 0.1, y: y + 0.03, z: z + 0.24, sy: 1.15, color: GOBLIN.white },
    { geo: new SphereGeometry(0.04, 5, 4), x: side * 0.1, y: y + 0.03, z: z + 0.305, color: GOBLIN.pupil },
  ];
  const brow = (side) => ({ geo: new BoxGeometry(0.17, 0.05, 0.08), x: side * 0.1, y: y + 0.13, z: z + 0.24, rz: side * 0.4, color: GOBLIN.skinDark });
  const tusk = (side) => ({ geo: new ConeGeometry(0.03, 0.11, 5), x: side * 0.1, y: y - 0.13, z: z + 0.25, rz: -side * 0.15, color: GOBLIN.bone });
  return [
    { geo: new SphereGeometry(r, 12, 8), x: 0, y, z, sz: 0.95, color: GOBLIN.skin },
    ear(-1), ear(1), ...eyeParts(-1), ...eyeParts(1), brow(-1), brow(1), tusk(-1), tusk(1),
    { geo: new SphereGeometry(0.07, 7, 5), x: 0, y: y - 0.03, z: z + 0.27, color: GOBLIN.skinDark },
    { geo: new SphereGeometry(1, 8, 5), x: 0, y: y - 0.11, z: z + 0.22, sx: 0.12, sy: 0.03, sz: 0.04, color: GOBLIN.mouth },
  ];
}

function buildGoblinArm(body, flash, side, withDagger) {
  const arm = new Group();
  arm.position.set(side * GOBLIN_ARM_X, GOBLIN_ARM_Y, 0.05);
  const parts = [
    { geo: new CapsuleGeometry(0.075, 0.2, 3, 6), x: 0, y: -0.13, z: 0.02, color: GOBLIN.skin },
    { geo: new SphereGeometry(0.1, 8, 6), x: 0, y: -0.3, z: 0.05, color: GOBLIN.skin },
  ];
  for (const dx of [-0.05, 0, 0.05]) {
    parts.push({ geo: new ConeGeometry(0.02, 0.09, 4), x: dx, y: -0.37, z: 0.12, rx: Math.PI / 2 + 0.5, color: GOBLIN.bone });
  }
  vertexMesh(arm, parts, { baseColor: GOBLIN.skin }, flash).castShadow = false;
  if (withDagger) {
    const blade = [
      { geo: new ConeGeometry(0.06, 0.5, 4), x: 0, y: -0.2, z: 0.3, rx: 1.15, color: GOBLIN.steel },
      { geo: new BoxGeometry(0.2, 0.04, 0.05), x: 0, y: -0.28, z: 0.1, color: GOBLIN.bone },
    ];
    vertexMesh(arm, blade, { flat: true, baseColor: GOBLIN.steel }, null).castShadow = false;
  }
  body.add(arm);
  return arm;
}

export function buildGoblinMinion(body, flashMeshes) {
  vertexMesh(body, goblinBodyParts(), { baseColor: GOBLIN.cloth }, flashMeshes).castShadow = false;
  // Only the head casts a shadow (the larger part); six goblins at once would otherwise overshoot the draw-call peak.
  vertexMesh(body, goblinHeadParts(), { baseColor: GOBLIN.skin }, flashMeshes);
  const rightArm = buildGoblinArm(body, flashMeshes, -1, true);
  const leftArm = buildGoblinArm(body, flashMeshes, 1, false);
  return { leftArm, rightArm, headHeight: GOBLIN_HEAD_HEIGHT, radius: GOBLIN_RADIUS };
}

// ---- ember imp minion: a round little fire imp with horns, an ember crown, fangs and a flame-tipped tail ----
// Five meshes: body, head, embers (glowing eyes, crown and tail flame) and one per arm.

const IMP_HEAD_HEIGHT = 1.6;
const IMP_RADIUS = 0.65;
const IMP = {
  skin: 0xea580c, skinDark: 0xb43c0a, belly: 0xfb923c, horn: 0xfde047, white: 0xfff3c4, pupil: 0x3a0a05, mouth: 0x450a0a, fang: 0xffffff,
  flame: 0xfb923c, flameHot: 0xfef08a, glow: 0xff5a00,
};
const IMP_GLOW = { emissive: 0x9a3412, emissiveIntensity: 0.45 };
const IMP_HEAD = { y: 1.1, z: 0.04, r: 0.34 };
const IMP_ARM = { x: 0.36, y: 0.85 };
const IMP_TAIL = [[0, 0.4, -0.25], [0, 0.2, -0.5], [0.15, 0.14, -0.78], [0.26, 0.4, -0.88]];
const IMP_EAR = [[0, 0.06], [0.1, 0.12], [0.26, 0.2], [0.14, 0.02], [0.06, -0.06]];
const IMP_EAR_DEPTH = 0.03;
const IMP_SEED = { torso: 21, head: 23 };

function impBodyParts() {
  const leg = (side) => ({ geo: new CapsuleGeometry(0.09, 0.2, 2, 5), x: side * 0.15, y: 0.22, z: 0, color: IMP.skin });
  const foot = (side) => ({ geo: new SphereGeometry(1, 8, 5), x: side * 0.15, y: 0.05, z: 0.08, sx: 0.12, sy: 0.06, sz: 0.17, color: IMP.skinDark });
  const toe = (side, dx) => ({ geo: new ConeGeometry(0.025, 0.08, 4), x: side * 0.15 + dx, y: 0.05, z: 0.25, rx: Math.PI / 2, color: IMP.horn });
  const spike = (i) => ({ geo: new ConeGeometry(0.05, 0.14, 4), x: 0, y: 0.78 - i * 0.14, z: -0.3 + i * 0.03, rx: -0.9, color: IMP.horn });
  return [
    leg(-1), leg(1), foot(-1), foot(1), ...[-1, 1].flatMap((side) => [-0.05, 0.05].map((dx) => toe(side, dx))),
    { geo: jitter(new SphereGeometry(0.3, 10, 6), 0.012, IMP_SEED.torso), x: 0, y: 0.62, z: 0, sy: 1.1, color: IMP.skin },
    { geo: new SphereGeometry(0.22, 8, 5), x: 0, y: 0.58, z: 0.16, sy: 1.1, sz: 0.6, color: IMP.belly },
    { geo: tube(IMP_TAIL, 0.055, { tubular: 10, radial: 5, endScale: 0.5 }), x: 0, y: 0, z: 0, color: IMP.skinDark },
    ...[0, 1, 2].map(spike),
  ];
}

function impHeadParts() {
  const { y, z, r } = IMP_HEAD;
  const ear = (side) => ({
    geo: membrane(IMP_EAR.map(([x, v]) => [side * x, v]), IMP_EAR_DEPTH), x: side * (r - 0.03), y: y + 0.08, z: z - IMP_EAR_DEPTH / 2, ry: side * 0.5, color: IMP.skinDark,
  });
  const horn = (side) => ({ geo: new ConeGeometry(0.075, 0.34, 6), x: side * 0.2, y: y + 0.3, z: z - 0.02, rz: -side * 0.4, color: IMP.horn });
  const eyeWhite = (side) => ({ geo: new SphereGeometry(0.08, 7, 5), x: side * 0.12, y: y + 0.04, z: z + 0.28, sy: 1.15, color: IMP.white });
  const pupil = (side) => ({ geo: new SphereGeometry(0.024, 5, 4), x: side * 0.12, y: y + 0.04, z: z + 0.375, color: IMP.pupil });
  const brow = (side) => ({ geo: new BoxGeometry(0.17, 0.05, 0.08), x: side * 0.12, y: y + 0.15, z: z + 0.27, rz: side * 0.4, color: IMP.skinDark });
  const fang = (x) => ({ geo: new ConeGeometry(0.025, 0.08, 4), x, y: y - 0.2, z: z + 0.29, rz: Math.PI, color: IMP.fang });
  return [
    { geo: jitter(new SphereGeometry(r, 12, 8), 0.01, IMP_SEED.head), x: 0, y, z, color: IMP.skin },
    ear(-1), ear(1), horn(-1), horn(1), ...[-1, 1].flatMap((side) => [eyeWhite(side), pupil(side), brow(side)]),
    { geo: new SphereGeometry(0.05, 6, 5), x: 0, y: y - 0.04, z: z + 0.33, color: IMP.skinDark },
    { geo: new SphereGeometry(1, 8, 5), x: 0, y: y - 0.16, z: z + 0.27, sx: 0.15, sy: 0.045, sz: 0.05, color: IMP.mouth },
    fang(-0.08), fang(0.08),
  ];
}

function impEmberParts() {
  const { y, z } = IMP_HEAD;
  const iris = (side) => ({ geo: new SphereGeometry(0.05, 5, 4), x: side * 0.12, y: y + 0.04, z: z + 0.34, color: IMP.flameHot });
  const [tx, ty, tz] = IMP_TAIL[IMP_TAIL.length - 1];
  return [
    iris(-1), iris(1),
    { geo: new ConeGeometry(0.1, 0.3, 6), x: 0, y: y + 0.4, z, color: IMP.flame },
    { geo: new ConeGeometry(0.06, 0.2, 5), x: 0.09, y: y + 0.35, z: z - 0.03, color: IMP.flameHot },
    { geo: new ConeGeometry(0.1, 0.28, 6), x: tx, y: ty + 0.22, z: tz, color: IMP.flame },
  ];
}

function buildImpArm(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * IMP_ARM.x, IMP_ARM.y, 0.02);
  const claw = (dx) => ({ geo: new ConeGeometry(0.022, 0.1, 4), x: dx, y: -0.4, z: 0.2, rx: Math.PI / 2 + 0.5, color: IMP.horn });
  const parts = [
    { geo: new CapsuleGeometry(0.07, 0.22, 2, 5), x: 0, y: -0.15, z: 0.05, rx: 0.4, color: IMP.skin },
    { geo: new SphereGeometry(0.09, 7, 5), x: 0, y: -0.33, z: 0.14, color: IMP.skin },
    claw(-0.04), claw(0), claw(0.04),
  ];
  vertexMesh(arm, parts, { baseColor: IMP.skin, ...IMP_GLOW }, flash).castShadow = false;
  body.add(arm);
  return arm;
}

export function buildEmberImp(body, flashMeshes) {
  vertexMesh(body, impBodyParts(), { baseColor: IMP.skin, ...IMP_GLOW }, flashMeshes);
  vertexMesh(body, impHeadParts(), { baseColor: IMP.skin, ...IMP_GLOW }, flashMeshes);
  const embers = vertexMesh(body, impEmberParts(), { baseColor: IMP.flame, emissive: IMP.glow, emissiveIntensity: 1.5, roughness: 0.3 }, null);
  embers.castShadow = false;
  const rightArm = buildImpArm(body, flashMeshes, -1);
  const leftArm = buildImpArm(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: IMP_HEAD_HEIGHT, radius: IMP_RADIUS };
}

// ---- frost wisp minion: a hovering drop of living frost with a curling tail, a crown of ice spikes, a collar of
// shards, a scowling face and two clawed crystal hands. Six meshes (body, flat ice spikes, face, eyes, one per arm)
// and a glow sprite.

const WISP_HEAD_HEIGHT = 1.65;
const WISP_RADIUS = 0.65;
const WISP = {
  ice: 0x56b8ec, iceDeep: 0x2f86c8, frost: 0xdff3ff, claw: 0xe0f2fe, white: 0xf4f9ff, pupil: 0x0c2a4a, mouth: 0x0c2a4a, fang: 0xffffff,
  eye: 0xbdeaff, glow: 0x0284c7,
};
const WISP_GLOW = { emissive: WISP.glow, emissiveIntensity: 0.55 };
const WISP_BODY = [[0.04, 0.34], [0.12, 0.48], [0.22, 0.68], [0.32, 0.92], [0.38, 1.12], [0.34, 1.3], [0.22, 1.44], [0.08, 1.5], [0, 1.52]];
const WISP_SEGMENTS = 16;
const WISP_TAIL = [[0, 0.52, -0.05], [0.04, 0.38, -0.2], [0.18, 0.3, -0.4], [0.34, 0.4, -0.5]];
const WISP_FACE = { y: 1.12, z: 0.3, eyeX: 0.13 };
const WISP_ARM = { x: 0.4, y: 0.92, z: 0.05 };
const WISP_HALO = { size: 1.5, y: 0.95 };
const WISP_SEED = { body: 31 };

function wispSpikeParts() {
  const spike = (angle, tall) => ({
    geo: new ConeGeometry(0.06, tall, 5), x: Math.sin(angle) * 0.1, y: 1.44 + tall * 0.4, z: Math.cos(angle) * 0.1, rx: Math.cos(angle) * 0.35, rz: -Math.sin(angle) * 0.35, color: WISP.frost,
  });
  const shard = (i) => {
    const angle = ((i + 0.5) / 7) * Math.PI * 2;
    return { geo: new ConeGeometry(0.07, 0.3, 4), x: Math.sin(angle) * 0.4, y: 0.98, z: Math.cos(angle) * 0.4, rx: Math.cos(angle) * 0.9, rz: -Math.sin(angle) * 0.9, color: WISP.frost };
  };
  return [spike(0, 0.25), spike(Math.PI * 0.5, 0.17), spike(-Math.PI * 0.5, 0.17), spike(Math.PI, 0.18), ...Array.from({ length: 7 }, (_, i) => shard(i))];
}

function wispBodyParts() {
  return [
    { geo: jitter(lathe(WISP_BODY, WISP_SEGMENTS), 0.012, WISP_SEED.body), x: 0, y: 0, z: 0, color: WISP.ice },
    { geo: tube(WISP_TAIL, 0.1, { tubular: 10, radial: 6, endScale: 0.25 }), x: 0, y: 0, z: 0, color: WISP.iceDeep },
  ];
}

function wispFaceParts() {
  const { y, z, eyeX } = WISP_FACE;
  const eyePart = (side) => [
    { geo: new SphereGeometry(0.075, 8, 6), x: side * eyeX, y, z, sy: 1.1, color: WISP.white },
    { geo: new SphereGeometry(0.035, 6, 5), x: side * eyeX, y, z: z + 0.062, color: WISP.pupil },
  ];
  const brow = (side) => ({ geo: new ConeGeometry(0.04, 0.17, 4), x: side * eyeX, y: y + 0.11, z: z - 0.01, rz: side * (Math.PI / 2 - 0.45), color: WISP.iceDeep });
  const fang = (x) => ({ geo: new ConeGeometry(0.022, 0.08, 4), x, y: y - 0.21, z: z - 0.02, rz: Math.PI, color: WISP.fang });
  return [
    ...eyePart(-1), ...eyePart(1), brow(-1), brow(1),
    { geo: new SphereGeometry(1, 8, 5), x: 0, y: y - 0.17, z: z - 0.03, sx: 0.12, sy: 0.04, sz: 0.04, color: WISP.mouth },
    { geo: new SphereGeometry(0.045, 6, 5), x: 0, y: y - 0.05, z: z + 0.03, color: WISP.iceDeep },
    fang(-0.05), fang(0.05),
  ];
}

function wispEyeGlow() {
  const { y, z, eyeX } = WISP_FACE;
  return [-1, 1].map((side) => ({ geo: new SphereGeometry(0.03, 6, 5), x: side * eyeX, y, z: z + 0.07, color: WISP.eye }));
}

function buildWispArm(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * WISP_ARM.x, WISP_ARM.y, WISP_ARM.z);
  const claw = (dx) => ({ geo: new ConeGeometry(0.02, 0.12, 4), x: dx, y: -0.04, z: 0.2, rx: Math.PI / 2 + 0.3, color: WISP.claw });
  const parts = [
    { geo: new OctahedronGeometry(0.1, 0), x: 0, y: 0, z: 0.04, sy: 1.3, color: WISP.frost },
    { geo: new OctahedronGeometry(0.1, 0), x: side * 0.03, y: -0.01, z: 0.16, color: WISP.ice },
    claw(-0.05), claw(0), claw(0.05),
  ];
  vertexMesh(arm, parts, { baseColor: WISP.ice, flat: true, roughness: 0.25, ...WISP_GLOW }, flash).castShadow = false;
  body.add(arm);
  return arm;
}

export function buildFrostWisp(body, flashMeshes) {
  vertexMesh(body, wispBodyParts(), { baseColor: WISP.ice, flat: false, roughness: 0.3, ...WISP_GLOW }, flashMeshes);
  // Ice is crystal, so the spikes and collar shards are flat-shaded in a mesh of their own.
  vertexMesh(body, wispSpikeParts(), { baseColor: WISP.frost, flat: true, roughness: 0.25, metalness: 0.1 }, null).castShadow = false;
  vertexMesh(body, wispFaceParts(), { baseColor: WISP.iceDeep, flat: false, roughness: 0.5, metalness: 0 }, null).castShadow = false;
  vertexMesh(body, wispEyeGlow(), { baseColor: WISP.eye, emissive: WISP.eye, emissiveIntensity: 1.5, roughness: 0.2 }, null).castShadow = false;
  const halo = glowSprite(WISP.glow, WISP_HALO.size);
  halo.position.y = WISP_HALO.y;
  body.add(halo);
  const rightArm = buildWispArm(body, flashMeshes, -1);
  const leftArm = buildWispArm(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: WISP_HEAD_HEIGHT, radius: WISP_RADIUS };
}

// ---- storm hawk minion: a small hawk of the knight's flock (hooked beak, fanned tail, feathered wings) -------
// A body mesh and one per wing keep it far under the minion budget; the wings are its arms, so they flap with the attack.

const HAWK_HEAD_HEIGHT = 1.75;
const HAWK_RADIUS = 0.8;
const HAWK_SEED = { body: 71, head: 73, belly: 75 };
const HAWK_WING = { x: 0.36, y: 1.1, z: -0.05 };
const HAWK_WING_ROWS = [
  { count: 5, length: 0.55, width: 0.1, from: 45, to: 110, color: SKY_COLORS.hawk },
  { count: 6, length: 0.95, width: 0.13, from: 55, to: 122, color: SKY_COLORS.hawkDark, z: -0.05 },
];
const HAWK_EYE_GLOW = 1.4;

function hawkBodyParts() {
  const C = SKY_COLORS;
  const tail = [-1, 0, 1].map((i) => coneAlong([0, 0.85, -0.35], [i * 0.3, -0.3, -1], 0.6, 0.11, 4, i % 2 ? C.hawkDark : C.hawk));
  const leg = (side) => ({ geo: tube([[side * 0.16, 0.7, 0.05], [side * 0.18, 0.4, 0.15], [side * 0.18, 0.22, 0.2]], 0.07, { tubular: 6, radial: 5 }), color: C.beak });
  const talons = [-1, 1].flatMap((side) => [-0.06, 0.06].map((dx) => coneAlong([side * 0.18 + dx, 0.2, 0.22], [dx * 2, -0.3, 1], 0.18, 0.035, 4, C.hawkDark)));
  return [
    { geo: blob(0.4, 0.5, { rings: 10, segs: 16, seed: HAWK_SEED.body }), y: 0.98, rx: 0.7, color: C.hawk },
    { geo: blob(0.26, 0.32, { rings: 8, segs: 12, seed: HAWK_SEED.belly }), y: 0.92, z: 0.2, rx: 0.7, color: C.hawkCream },
    { geo: blob(0.23, 0.23, { rings: 8, segs: 14, seed: HAWK_SEED.head }), y: 1.4, z: 0.38, color: C.hawk },
    coneAlong([0, 1.38, 0.55], [0, -0.2, 1], 0.28, 0.1, 5, C.beak),
    coneAlong([0, 1.37, 0.8], [0, -1, 0.4], 0.14, 0.05, 4, C.goldDeep),
    ...tail, leg(-1), leg(1), ...talons,
  ];
}

function hawkEyeGlow() {
  return [-1, 1].map((side) => ({ geo: new SphereGeometry(0.045, 6, 5), x: side * 0.12, y: 1.45, z: 0.55, color: SKY_COLORS.glow }));
}

function buildHawkWingArm(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * HAWK_WING.x, HAWK_WING.y, HAWK_WING.z);
  vertexMesh(arm, featherFan(side, HAWK_WING_ROWS), { baseColor: SKY_COLORS.hawk, flat: true, roughness: 0.75 }, flash).castShadow = false;
  body.add(arm);
  return arm;
}

export function buildStormHawk(body, flashMeshes) {
  vertexMesh(body, hawkBodyParts(), { baseColor: SKY_COLORS.hawk, flat: true, roughness: 0.8 }, flashMeshes);
  const eyes = vertexMesh(body, hawkEyeGlow(), { baseColor: SKY_COLORS.glow, emissive: SKY_COLORS.glow, emissiveIntensity: HAWK_EYE_GLOW, roughness: 0.2 }, null);
  eyes.castShadow = false;
  const rightArm = buildHawkWingArm(body, flashMeshes, -1);
  const leftArm = buildHawkWingArm(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: HAWK_HEAD_HEIGHT, radius: HAWK_RADIUS };
}
