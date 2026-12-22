// Abyss Assassin (stage 4-2): a sneaky little killer lost in a huge violet hood. Two big slanted eyes shine out of the dark
// of it; a torn cloak, a crimson scarf whose tails stream behind, and a curved blade with a cold glowing edge in each fist.
// The scarf tails sway in `idle(t)`.
import { DoubleSide } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { haloAt } from './sea-ruins-parts.js';
import { ASSASSIN, BROOCH, EYES, bodyParts, buildArm, buildTails, cloakPart, facePart, hoodParts, scarfPart, strapParts } from './abyss-assassin-parts.js';

// Measured top of the model at rest (the hood); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.55;
const RADIUS = 1.5;
const STRIKE_DIP = 0.6;
const ARM_RAISE = 0.5;
const BROOCH_GLOW = 0.5;
const IDLE = { sway: 1.7, swayAmp: 0.14, lift: 1.1, liftAmp: 0.1 };
const CLOTH = { baseColor: ASSASSIN.cloth, roughness: 0.8, metalness: 0, detail: 'skin', bump: 0.03 };
const STEEL = { baseColor: ASSASSIN.steel, roughness: 0.22, metalness: 0.45 };
const EDGE = { baseColor: ASSASSIN.edge, roughness: 0.3, metalness: 0, emissive: ASSASSIN.edgeGlow, emissiveIntensity: 1.2 };

export function buildAbyssAssassin(body, flashMeshes) {
  vertexMesh(body, hoodParts(), CLOTH, flashMeshes).userData.part = 'hood';
  vertexMesh(body, [facePart()], { baseColor: ASSASSIN.face, roughness: 0.9, metalness: 0 }, flashMeshes).userData.part = 'face';
  vertexMesh(body, bodyParts(), { baseColor: ASSASSIN.tunic, roughness: 0.7, metalness: 0 }, flashMeshes);
  vertexMesh(body, strapParts(), { baseColor: ASSASSIN.strap, roughness: 0.4, metalness: 0.4 }, null).castShadow = false;
  vertexMesh(body, [cloakPart()], { baseColor: ASSASSIN.cloth, roughness: 0.85, metalness: 0, side: DoubleSide }, flashMeshes);
  const wool = { baseColor: ASSASSIN.scarf, roughness: 0.9, metalness: 0, emissive: ASSASSIN.scarfDark, emissiveIntensity: 0.25 };
  vertexMesh(body, [scarfPart()], wool, flashMeshes);
  haloAt(body, ASSASSIN.scarf, BROOCH_GLOW, BROOCH);
  const tails = buildTails(body, wool, flashMeshes);
  [-1, 1].forEach((side) => cuteEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: ASSASSIN.iris, lid: ASSASSIN.face, lidDrop: 0.24, tilt: -side * 0.32, glow: 0.6, pitch: 0.05, yaw: side * 0.17,
  }));
  const looks = { cloth: CLOTH, steel: STEEL, glow: EDGE };
  const rightArm = buildArm(body, flashMeshes, -1, looks);
  const leftArm = buildArm(body, flashMeshes, 1, looks);
  const idle = (t) => tails.forEach((tail, i) => {
    tail.rotation.y = Math.sin(t * IDLE.sway + i * 1.4) * IDLE.swayAmp;
    tail.rotation.z = Math.sin(t * IDLE.lift + i) * IDLE.liftAmp;
  });
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle };
}
