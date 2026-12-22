// Flame Shaman (stage 2-2): a small fire priest that hides behind a huge horned mask with a crown of feathers. Fringed cloth in
// red and turquoise, beads, a staff topped with a bowl of fire, a flame in its open hand and three fire totems that circle it.
// The feathers sway and the fires leap in `idle(t)`.
import { DoubleSide } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { EYES, SHAMAN, addTotems, bodyParts, boneParts, buildArm, buildFeathers, clothParts, hairPart, maskParts } from './flame-shaman-parts.js';

// Measured top of the model at rest (the feathers); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.7;
const RADIUS = 1.75;
const STRIKE_DIP = 0.6;
const ARM_RAISE = 0.35; // in full the bowl of fire would swing into the mask
const IDLE = { sway: 1.3, swayAmp: 0.05, leap: 7, leapSide: 5.3, leapAmp: 0.14 };
const CLOTH = { baseColor: SHAMAN.cloth, roughness: 0.85, metalness: 0, side: DoubleSide };
const SKIN = { baseColor: SHAMAN.skin, roughness: 0.65, metalness: 0 };
const MASK = { baseColor: SHAMAN.mask, roughness: 0.7, metalness: 0, detail: 'skin', bump: 0.04 };
const TRIM = { baseColor: SHAMAN.gold, roughness: 0.45, metalness: 0.2 };
const FIRE = { baseColor: SHAMAN.flame, roughness: 0.6, metalness: 0, emissive: SHAMAN.glow, emissiveIntensity: 1.1 };

export function buildFlameShaman(body, flashMeshes, orbitals) {
  vertexMesh(body, bodyParts(), SKIN, flashMeshes);
  vertexMesh(body, clothParts(), CLOTH, flashMeshes);
  vertexMesh(body, [hairPart()], { baseColor: SHAMAN.dark, roughness: 0.95, metalness: 0 }, flashMeshes).userData.part = 'hood';
  vertexMesh(body, maskParts(), MASK, flashMeshes).userData.part = 'face';
  vertexMesh(body, boneParts(), { baseColor: SHAMAN.bone, roughness: 0.5, metalness: 0 }, flashMeshes);
  [-1, 1].forEach((side) => cuteEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: SHAMAN.iris, lid: SHAMAN.maskDark, lidDrop: 0.18, tilt: -side * 0.28, glow: 0.45, pitch: 0.05, yaw: side * 0.16,
  }));
  const feathers = buildFeathers(body, { baseColor: SHAMAN.feathers[0], roughness: 0.8, metalness: 0 }, flashMeshes);
  const looks = { skin: SKIN, trim: TRIM, fire: FIRE };
  const staff = buildArm(body, flashMeshes, -1, looks);
  const palm = buildArm(body, flashMeshes, 1, looks);
  addTotems(body, orbitals);
  const idle = (t) => {
    feathers.rotation.z = Math.sin(t * IDLE.sway) * IDLE.swayAmp;
    [staff.flame, palm.flame].forEach((flame, i) => {
      flame.scale.y = 1 + Math.sin(t * IDLE.leap + i * 2) * IDLE.leapAmp;
      flame.rotation.z = Math.sin(t * IDLE.leapSide + i) * IDLE.leapAmp;
    });
  };
  return { leftArm: palm.arm, rightArm: staff.arm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle };
}
