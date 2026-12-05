// Chapter 4 (Void Abyss) boss models: a winged stone gargoyle, a twin-blade assassin and a floating void mage.
// Palette runs from deep violet to magenta; the mage is the darkest. Each builder returns the shared enemy shape.
import {
  BoxGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from '../vendor/three-slim.js';
import { addPart, mat } from '../model-parts.js';
import { createSurfaceTexture } from '../textures.js';

const ORCHID = 0xd946ef;
const MAGENTA_GLOW = 0xe879f9;
const DEEP_MAGENTA = 0xa21caf;
const GLOW_STRONG = 1.8;
const GLOW_SOFT = 0.7;
const MAGE_ORB_COUNT = 3;
const MAGE_ORB_RADIUS = 2.0;
// The battle loop owns the orbs' y (it bobs them around this height each frame); this is only their start.
const MAGE_ORB_HEIGHT = 1.65;
const FULL_TURN = Math.PI * 2;

const glowMat = (color, intensity = GLOW_STRONG) => mat(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.2 });

function addGargoyleBody(body, flash, stone, horn) {
  addPart(body, new DodecahedronGeometry(1.35, 1), stone, 0, 1.75, -0.05, 0.25, 0, 0, flash);
  addPart(body, new BoxGeometry(1.5, 0.9, 1.1), stone, 0, 0.75, 0.05, 0, 0, 0, flash);
  addPart(body, new CapsuleGeometry(0.34, 0.7, 4, 6), stone, -0.62, 0.45, 0.2, 0, 0, 0, flash);
  addPart(body, new CapsuleGeometry(0.34, 0.7, 4, 6), stone, 0.62, 0.45, 0.2, 0, 0, 0, flash);
  addPart(body, new ConeGeometry(0.4, 2.0, 6), stone, 0, 0.7, -1.65, -1.2, 0, 0, flash);
  addPart(body, new ConeGeometry(0.2, 0.7, 5), horn, 0, 0.1, -2.55, -1.2, 0, 0);
  addPart(body, new SphereGeometry(0.42, 8, 8), glowMat(DEEP_MAGENTA, GLOW_SOFT), 0, 1.7, 0.95);
}

function addGargoyleHead(body, flash, stone, horn) {
  const eye = glowMat(ORCHID);
  addPart(body, new BoxGeometry(1.05, 0.8, 1.25), stone, 0, 3.15, 0.65, 0.12, 0, 0, flash);
  addPart(body, new BoxGeometry(0.85, 0.28, 0.5), stone, 0, 2.78, 1.35, 0.1, 0, 0, flash);
  addPart(body, new ConeGeometry(0.2, 1.15, 6), horn, -0.46, 3.85, 0.4, -0.5, 0, 0.35);
  addPart(body, new ConeGeometry(0.2, 1.15, 6), horn, 0.46, 3.85, 0.4, -0.5, 0, -0.35);
  addPart(body, new ConeGeometry(0.14, 0.5, 5), horn, -0.5, 3.4, 1.15, -1.5, 0, 0);
  addPart(body, new ConeGeometry(0.14, 0.5, 5), horn, 0.5, 3.4, 1.15, -1.5, 0, 0);
  addPart(body, new SphereGeometry(0.15, 7, 7), eye, -0.32, 3.28, 1.27);
  addPart(body, new SphereGeometry(0.15, 7, 7), eye, 0.32, 3.28, 1.27);
}

function buildGargoyleWing(side, flash, wingMat, boneMat) {
  const wing = new Group();
  wing.position.set(side * 1.1, 2.4, -0.3);
  addPart(wing, new BoxGeometry(1.7, 1.25, 0.14), wingMat, side * 0.9, 0.5, -0.25, 0.2, side * -0.3, side * -0.3, flash);
  addPart(wing, new ConeGeometry(0.8, 1.6, 4), wingMat, side * 2.15, 0.8, -0.5, 0.2, side * -0.3, side * -1.2, flash);
  addPart(wing, new BoxGeometry(2.6, 0.18, 0.2), boneMat, side * 1.2, 1.15, -0.28, 0.2, side * -0.3, side * -0.3);
  addPart(wing, new ConeGeometry(0.12, 0.6, 5), boneMat, side * 2.55, 1.55, -0.5, 0, 0, side * -0.5);
  return wing;
}

function buildAbyssGargoyle(body, flashMeshes) {
  const tex = createSurfaceTexture('stone');
  const stone = mat(0x9a78d8, { map: tex, bumpMap: tex, bumpScale: 0.1, roughness: 0.8, metalness: 0.1, emissive: 0x5b21b6, emissiveIntensity: 0.4 });
  const horn = mat(0x4c2a80, { metalness: 0.4, roughness: 0.4, emissive: 0x6d28d9, emissiveIntensity: 0.4 });
  const wingMat = mat(0x7e3fc4, { emissive: DEEP_MAGENTA, emissiveIntensity: 0.6, roughness: 0.6 });

  addGargoyleBody(body, flashMeshes, stone, horn);
  addGargoyleHead(body, flashMeshes, stone, horn);
  const rightArm = buildGargoyleWing(-1, flashMeshes, wingMat, horn);
  const leftArm = buildGargoyleWing(1, flashMeshes, wingMat, horn);
  body.add(rightArm);
  body.add(leftArm);
  return { leftArm, rightArm, headHeight: 4.5, radius: 2.15 };
}

function addAssassinTorso(body, flash, cloth, trim) {
  addPart(body, new CylinderGeometry(0.5, 0.7, 1.7, 8), cloth, 0, 1.6, 0, 0, 0, 0, flash);
  addPart(body, new ConeGeometry(0.95, 1.5, 7), cloth, 0, 0.75, -0.1, 0, 0, 0, flash);
  addPart(body, new TorusGeometry(0.58, 0.07, 6, 14), trim, 0, 1.2, 0, Math.PI / 2, 0, 0);
  addPart(body, new CapsuleGeometry(0.2, 0.9, 4, 6), cloth, -0.28, 0.2, 0, 0, 0, 0.06, flash);
  addPart(body, new CapsuleGeometry(0.2, 0.9, 4, 6), cloth, 0.28, 0.2, 0, 0, 0, -0.06, flash);
  addPart(body, new ConeGeometry(0.7, 1.9, 6), cloth, 0, 1.3, -0.55, -0.45, 0, 0, flash);
}

function addAssassinHood(body, flash, cloth) {
  const eye = glowMat(ORCHID);
  addPart(body, new ConeGeometry(0.62, 1.25, 7), cloth, 0, 3.05, 0, 0, 0, 0, flash);
  addPart(body, new SphereGeometry(0.5, 8, 8), cloth, 0, 2.6, 0.02, 0, 0, 0, flash);
  addPart(body, new SphereGeometry(0.34, 7, 7), mat(0x120824), 0, 2.58, 0.28);
  addPart(body, new SphereGeometry(0.09, 6, 6), eye, -0.14, 2.62, 0.55);
  addPart(body, new SphereGeometry(0.09, 6, 6), eye, 0.14, 2.62, 0.55);
}

function buildBladeArm(side, flash, cloth, blade) {
  const arm = new Group();
  arm.position.set(side * 0.78, 2.15, 0.1);
  addPart(arm, new CapsuleGeometry(0.17, 0.9, 4, 6), cloth, 0, -0.4, 0.15, 0.5, 0, side * -0.15, flash);
  addPart(arm, new SphereGeometry(0.2, 6, 6), mat(0x1e1233), 0, -0.95, 0.5);
  addPart(arm, new BoxGeometry(0.1, 0.05, 0.4), mat(0x6b21a8, { metalness: 0.6 }), 0, -0.95, 0.72);
  addPart(arm, new ConeGeometry(0.11, 1.55, 4), blade, 0, -0.95, 1.55, Math.PI / 2, 0, 0);
  addPart(arm, new BoxGeometry(0.06, 0.1, 1.2), glowMat(MAGENTA_GLOW, GLOW_SOFT), 0, -0.9, 1.4);
  return arm;
}

function buildAbyssAssassin(body, flashMeshes) {
  const cloth = mat(0x6a35b0, { roughness: 0.75, emissive: 0x4c1d95, emissiveIntensity: 0.5 });
  const trim = mat(0xc026d3, { metalness: 0.5, roughness: 0.3, emissive: DEEP_MAGENTA, emissiveIntensity: 0.6 });
  const blade = mat(0xe9d5ff, { metalness: 0.85, roughness: 0.15, emissive: DEEP_MAGENTA, emissiveIntensity: 0.5 });

  addAssassinTorso(body, flashMeshes, cloth, trim);
  addAssassinHood(body, flashMeshes, cloth);
  const rightArm = buildBladeArm(-1, flashMeshes, cloth, blade);
  const leftArm = buildBladeArm(1, flashMeshes, cloth, blade);
  body.add(rightArm);
  body.add(leftArm);
  return { leftArm, rightArm, headHeight: 3.7, radius: 1.35 };
}

function addMageRobe(body, flash, robe, trim) {
  addPart(body, new ConeGeometry(1.2, 2.5, 8), robe, 0, 1.9, 0, 0, 0, 0, flash);
  addPart(body, new TorusGeometry(0.98, 0.1, 6, 16), trim, 0, 2.75, 0, Math.PI / 2, 0, 0);
  addPart(body, new TorusGeometry(1.12, 0.07, 6, 16), glowMat(DEEP_MAGENTA, GLOW_SOFT), 0, 1.2, 0, Math.PI / 2, 0, 0);
  addPart(body, new CylinderGeometry(0.55, 0.85, 0.9, 8), robe, 0, 3.15, 0, 0, 0, 0, flash);
}

function addMageHood(body, flash, robe, trim) {
  const eye = glowMat(MAGENTA_GLOW, GLOW_STRONG);
  addPart(body, new ConeGeometry(0.78, 1.5, 7), robe, 0, 4.0, -0.05, 0, 0, 0, flash);
  addPart(body, new SphereGeometry(0.5, 8, 8), mat(0x05020d), 0, 3.7, 0.2);
  addPart(body, new SphereGeometry(0.11, 6, 6), eye, -0.18, 3.74, 0.62);
  addPart(body, new SphereGeometry(0.11, 6, 6), eye, 0.18, 3.74, 0.62);
  addPart(body, new TorusGeometry(0.62, 0.06, 6, 14), trim, 0, 4.9, -0.1, Math.PI / 2, 0, 0.3);
  addPart(body, new OctahedronGeometry(0.2, 0), glowMat(ORCHID), 0, 5.05, -0.1);
}

function addMageOrbs(body, orbitals) {
  const orb = glowMat(ORCHID, GLOW_STRONG);
  for (let i = 0; i < MAGE_ORB_COUNT; i += 1) {
    const a = (i / MAGE_ORB_COUNT) * FULL_TURN;
    const sphere = addPart(body, new SphereGeometry(0.32, 8, 8), orb, Math.cos(a) * MAGE_ORB_RADIUS, MAGE_ORB_HEIGHT, Math.sin(a) * MAGE_ORB_RADIUS);
    sphere.userData.orbitAngle = a;
    sphere.userData.orbitRadius = MAGE_ORB_RADIUS;
    orbitals.push(sphere);
  }
}

function buildMageArms(body, flash, robe, trim) {
  const rightArm = new Group();
  rightArm.position.set(-1.0, 3.0, 0.15);
  addPart(rightArm, new CylinderGeometry(0.08, 0.08, 3.0, 6), trim, 0, 0, 0.4, 0.2, 0, 0);
  addPart(rightArm, new OctahedronGeometry(0.42, 0), glowMat(ORCHID), 0, 1.65, 0.7);
  addPart(rightArm, new CapsuleGeometry(0.2, 0.7, 4, 6), robe, 0, -0.35, 0.1, 0.4, 0, 0.25, flash);
  const leftArm = new Group();
  leftArm.position.set(1.0, 3.0, 0.15);
  addPart(leftArm, new CapsuleGeometry(0.2, 0.8, 4, 6), robe, 0, -0.35, 0.25, 0.7, 0, -0.3, flash);
  addPart(leftArm, new SphereGeometry(0.26, 7, 7), glowMat(MAGENTA_GLOW, GLOW_SOFT), 0, -0.85, 0.8);
  body.add(rightArm);
  body.add(leftArm);
  return { leftArm, rightArm };
}

function buildVoidMage(body, flashMeshes, orbitals) {
  const robe = mat(0x3b1c6e, { roughness: 0.7, emissive: 0x6b21a8, emissiveIntensity: 0.55 });
  const trim = mat(0xd946ef, { metalness: 0.55, roughness: 0.25, emissive: DEEP_MAGENTA, emissiveIntensity: 0.8 });

  addMageRobe(body, flashMeshes, robe, trim);
  addMageHood(body, flashMeshes, robe, trim);
  addMageOrbs(body, orbitals);
  const arms = buildMageArms(body, flashMeshes, robe, trim);
  return { ...arms, headHeight: 5.2, radius: 2.0 };
}

export const CH4_BUILDERS = {
  'abyss-gargoyle': buildAbyssGargoyle,
  'abyss-assassin': buildAbyssAssassin,
  'void-mage': buildVoidMage,
};
