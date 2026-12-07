import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  Group,
  OctahedronGeometry,
  SphereGeometry,
} from '../vendor/three-slim.js';
import { addPart, mat } from '../model-parts.js';
import { jitter, lathe, membrane } from '../model-kit.js';
import { mergeParts } from '../merge.js';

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

// A mesh whose colour comes from its vertices, flashable like any addPart mesh.
// `baseColor` is the colour the body mostly shows, so the hit flash can be damped by its brightness.
function vertexMesh(parent, parts, opts, flash) {
  const material = mat(0xffffff, { roughness: 0.75, metalness: 0.05, flat: opts.flat ?? false });
  material.vertexColors = true;
  material.userData.baseColor = opts.baseColor;
  return addPart(parent, mergeParts(parts), material, 0, 0, 0, 0, 0, 0, flash);
}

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

export function buildEmberImp(body, flashMeshes) {
  const impMat = mat(0xea580c, { emissive: 0x9a3412, emissiveIntensity: 0.45, roughness: 0.65 });
  const hornMat = mat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.9 });
  addPart(body, new SphereGeometry(0.36, 8, 8), impMat, 0, 0.85, 0, 0, 0, 0, flashMeshes);
  addPart(body, new ConeGeometry(0.1, 0.36, 5), hornMat, -0.24, 1.25, 0, 0, 0, 0.45);
  addPart(body, new ConeGeometry(0.1, 0.36, 5), hornMat, 0.24, 1.25, 0, 0, 0, -0.45);
  addPart(body, new SphereGeometry(0.06, 5, 5), hornMat, -0.12, 0.9, 0.32);
  addPart(body, new SphereGeometry(0.06, 5, 5), hornMat, 0.12, 0.9, 0.32);
  const rightArm = new Group();
  rightArm.position.set(-0.36, 0.82, 0);
  addPart(rightArm, new ConeGeometry(0.12, 0.42, 4), impMat, 0, -0.1, 0.2, 1.1, 0, 0, flashMeshes);
  body.add(rightArm);
  const leftArm = new Group();
  leftArm.position.set(0.36, 0.82, 0);
  addPart(leftArm, new ConeGeometry(0.12, 0.42, 4), impMat, 0, -0.1, 0.2, 1.1, 0, 0, flashMeshes);
  body.add(leftArm);
  return { leftArm, rightArm, headHeight: 1.6, radius: 0.65 };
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
