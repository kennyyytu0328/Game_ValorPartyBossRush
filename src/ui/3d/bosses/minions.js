import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  Group,
  OctahedronGeometry,
  SphereGeometry,
} from '../vendor/three-slim.js';
import { addPart, mat } from '../model-parts.js';
import { jitter, lathe, membrane, tube, vertexMesh } from '../model-kit.js';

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
  vertexMesh(body, goblinBodyParts(), { baseColor: GOBLIN.cloth }, flashMeshes);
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
  vertexMesh(arm, parts, { baseColor: IMP.skin, emissive: 0x9a3412, emissiveIntensity: 0.45 }, flash).castShadow = false;
  body.add(arm);
  return arm;
}

export function buildEmberImp(body, flashMeshes) {
  const glow = { emissive: 0x9a3412, emissiveIntensity: 0.45 };
  vertexMesh(body, impBodyParts(), { baseColor: IMP.skin, ...glow }, flashMeshes);
  vertexMesh(body, impHeadParts(), { baseColor: IMP.skin, ...glow }, flashMeshes);
  const embers = vertexMesh(body, impEmberParts(), { baseColor: IMP.flame, emissive: IMP.glow, emissiveIntensity: 1.5, roughness: 0.3 }, null);
  embers.castShadow = false;
  const rightArm = buildImpArm(body, flashMeshes, -1);
  const leftArm = buildImpArm(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: IMP_HEAD_HEIGHT, radius: IMP_RADIUS };
}

export function buildFrostWisp(body, flashMeshes) {
  const wispMat = mat(0x7dd3fc, { emissive: 0x0284c7, emissiveIntensity: 0.75, roughness: 0.2 });
  const eyeMat = mat(0xe0f2fe, { emissive: 0xffffff, emissiveIntensity: 1.5 });
  addPart(body, new OctahedronGeometry(0.42, 0), wispMat, 0, 0.95, 0, 0, 0, 0, flashMeshes);
  addPart(body, new SphereGeometry(0.06, 5, 5), eyeMat, -0.12, 0.98, 0.3);
  addPart(body, new SphereGeometry(0.06, 5, 5), eyeMat, 0.12, 0.98, 0.3);
  const rightArm = new Group();
  rightArm.position.set(-0.38, 0.9, 0);
  addPart(rightArm, new OctahedronGeometry(0.14, 0), wispMat, 0, 0, 0.12, 0, 0, 0, flashMeshes);
  body.add(rightArm);
  const leftArm = new Group();
  leftArm.position.set(0.38, 0.9, 0);
  addPart(leftArm, new OctahedronGeometry(0.14, 0), wispMat, 0, 0, 0.12, 0, 0, 0, flashMeshes);
  body.add(leftArm);
  return { leftArm, rightArm, headHeight: 1.65, radius: 0.65 };
}
