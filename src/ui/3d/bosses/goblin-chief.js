// Goblin Chief (stage 1-3): a pot-bellied little warlord, all head, ears and belly. An under-bite with tusks, fur round its
// neck, bone armour, a belt of trophies, a notched cleaver in one hand and a war horn in the other. The ears twitch in `idle(t)`.
import { DoubleSide, SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, mat } from '../model-parts.js';
import { vertexMesh } from '../model-kit.js';
import { calmEye } from '../eyes.js';
import { haloAt } from './sea-ruins-parts.js';
import {
  CHIEF, EYES, GEM, armourParts, buildCleaverArm, buildEar, buildHornArm, furParts, goldParts, headParts, leatherParts, skinParts, toothParts,
} from './goblin-chief-parts.js';

// Measured top of the model at rest (the topknot); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.45;
const RADIUS = 1.9;
const STRIKE_DIP = 0.6;
const ARM_RAISE = 0.4; // in full the cleaver would swing into its own ear
const GEM_SIZE = 0.13;
const GEM_HALO = 0.7;
const TWITCH = { speed: 1.7, amp: 0.05, flick: 5.1, flickAmp: 0.04 };
const SKIN = { baseColor: CHIEF.skin, roughness: 0.65, metalness: 0, detail: 'skin', bump: 0.03 };
const BONE = { baseColor: CHIEF.bone, roughness: 0.6, metalness: 0 };
const STEEL = { baseColor: CHIEF.steel, roughness: 0.35, metalness: 0.4 };

export function buildGoblinChief(body, flashMeshes) {
  vertexMesh(body, skinParts(), SKIN, flashMeshes);
  vertexMesh(body, headParts(), SKIN, flashMeshes).userData.part = 'face';
  vertexMesh(body, toothParts(), BONE, flashMeshes);
  vertexMesh(body, furParts(), { baseColor: CHIEF.fur, roughness: 0.95, metalness: 0 }, flashMeshes).userData.part = 'hood';
  vertexMesh(body, armourParts(), BONE, flashMeshes);
  vertexMesh(body, leatherParts(), { baseColor: CHIEF.leather, roughness: 0.85, metalness: 0, side: DoubleSide }, flashMeshes);
  vertexMesh(body, goldParts(), STEEL, null).castShadow = false;
  [-1, 1].forEach((side) => calmEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: CHIEF.iris, socket: CHIEF.skinDark, lid: CHIEF.skinDark, lidDrop: 0.2, tilt: -side * 0.3, glow: 0.1, pitch: 0.05, yaw: side * 0.2,
  }));
  addDetail(body, new SphereGeometry(GEM_SIZE, 12, 8), mat(CHIEF.ember, { emissive: CHIEF.ember, emissiveIntensity: 0.9, roughness: 0.3, flat: false }), 0, GEM.y - 0.03, GEM.z + 0.02);
  haloAt(body, CHIEF.ember, GEM_HALO, [0, GEM.y, GEM.z + 0.15]);
  const ears = [-1, 1].map((side) => buildEar(body, side, flashMeshes, SKIN));
  const looks = { skin: SKIN, steel: STEEL, bone: BONE };
  const rightArm = buildCleaverArm(body, flashMeshes, looks);
  const leftArm = buildHornArm(body, flashMeshes, looks);
  const idle = (t) => ears.forEach((ear, i) => {
    ear.rotation.z = (i ? 1 : -1) * (Math.sin(t * TWITCH.speed) * TWITCH.amp + Math.max(0, Math.sin(t * TWITCH.flick + i * 2)) ** 6 * TWITCH.flickAmp);
  });
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle };
}
