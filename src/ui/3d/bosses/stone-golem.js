// Stone Golem (stage 1-1): a chubby giant of mossy boulders with a sapling and flowers on its head, a glowing crystal in its
// chest, one huge arm and one small one. It stands as still as a stone, so it has no `idle(t)`.
import { OctahedronGeometry } from '../vendor/three-slim.js';
import { addDetail, mat } from '../model-parts.js';
import { vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { haloAt } from './sea-ruins-parts.js';
import { ARMS, CRYSTAL, EYES, GOLEM, bodyParts, buildArm, crackParts, headParts, mossParts, mouthParts } from './stone-golem-parts.js';

// Measured top of the model at rest (the leaves of the sapling); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.35;
const RADIUS = 1.9;
const STRIKE_DIP = 0.45;
const ARM_RAISE = 0.35; // in full the big fist would swing into its own eye
const CRYSTAL_HALO = 1.1;
const STONE = { baseColor: GOLEM.stone, roughness: 0.9, metalness: 0, flat: true, detail: 'skin', bump: 0.06 };
const MOSS = { baseColor: GOLEM.moss, roughness: 0.9, metalness: 0 };

export function buildStoneGolem(body, flashMeshes, orbitals) {
  vertexMesh(body, bodyParts(), STONE, flashMeshes);
  vertexMesh(body, headParts(), STONE, flashMeshes);
  vertexMesh(body, mouthParts(), { baseColor: GOLEM.mouth, roughness: 0.9, metalness: 0 }, null).castShadow = false;
  vertexMesh(body, mossParts(), MOSS, flashMeshes);
  vertexMesh(body, crackParts(), { baseColor: GOLEM.amber, roughness: 0.5, metalness: 0, emissive: GOLEM.glow, emissiveIntensity: 1.2 }, null).castShadow = false;
  [-1, 1].forEach((side) => cuteEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: GOLEM.iris, lid: GOLEM.shade, lidDrop: 0.2, tilt: -side * 0.26, glow: 0.45, pitch: 0.05, yaw: side * 0.2,
  }));
  const crystal = addDetail(body, new OctahedronGeometry(CRYSTAL.size, 0), mat(GOLEM.amber, { emissive: GOLEM.glow, emissiveIntensity: 1.3, roughness: 0.25 }), 0, CRYSTAL.y, CRYSTAL.z);
  crystal.scale.set(0.8, 1.15, 0.7);
  orbitals.push(crystal);
  haloAt(body, GOLEM.amber, CRYSTAL_HALO, [0, CRYSTAL.y, CRYSTAL.z + 0.2]);
  const looks = { stone: STONE, moss: MOSS };
  const rightArm = buildArm(body, flashMeshes, ARMS.big, looks);
  const leftArm = buildArm(body, flashMeshes, ARMS.small, looks);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE };
}
