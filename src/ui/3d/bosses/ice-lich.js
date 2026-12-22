// Ice Lich (stage 3-2): a small, vain skeleton king who hovers above the ice: a huge skull with bright blue eyes in dark
// sockets, an ice crown too big for him, a royal violet robe open over his ribs, a high collar and a frost orb in his right
// hand. His caged phylactery and three ice shards circle him. The jaw chatters and the hem sways in `idle(t)`.
import { DoubleSide } from '../vendor/three-slim.js';
import { mat } from '../model-parts.js';
import { orbitRing, vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { haloAt } from './sea-ruins-parts.js';
import { EYES, LICH, boneParts, buildArm, buildHem, buildJaw, buildPhylactery, collarPart, darkParts, iceParts, robeParts } from './ice-lich-parts.js';

// Measured top of the model at rest (the crown spikes); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.83;
const RADIUS = 1.9;
const ARM_RAISE = 0.5; // in full the orb would end up behind the skull
const SHARD = { count: 3, orbit: 1.85, y: 2.0, size: 0.2, halo: 0.45 };
const SOUL = { size: 0.9, at: [0, 1.46, 0.6] };
const IDLE = { jaw: 6, flutter: 0.9, open: 0.16, hem: 0.9, hemAmp: 0.08 };
const CLOTH = { baseColor: LICH.robe, roughness: 0.8, metalness: 0, detail: 'skin', bump: 0.03 };
const BONE = { baseColor: LICH.bone, roughness: 0.5, metalness: 0 };
const ICE = { baseColor: LICH.ice, roughness: 0.15, metalness: 0.1, emissive: LICH.iceGlow, emissiveIntensity: 0.45 };

function makeIdle(jaw, hem) {
  return (t) => {
    jaw.rotation.x = Math.max(0, Math.sin(t * IDLE.jaw)) * Math.sin(t * IDLE.flutter) ** 2 * IDLE.open;
    hem.rotation.y = Math.sin(t * IDLE.hem) * IDLE.hemAmp;
  };
}

export function buildIceLich(body, flashMeshes, orbitals) {
  vertexMesh(body, robeParts(), CLOTH, flashMeshes);
  vertexMesh(body, [collarPart()], { baseColor: LICH.robe, roughness: 0.8, metalness: 0, side: DoubleSide }, flashMeshes);
  const hem = buildHem(body, { baseColor: LICH.robe, roughness: 0.85, metalness: 0 }, flashMeshes);
  vertexMesh(body, boneParts(), BONE, flashMeshes);
  vertexMesh(body, darkParts(), { baseColor: LICH.socket, roughness: 0.9, metalness: 0 }, null).castShadow = false;
  haloAt(body, LICH.soul, SOUL.size, SOUL.at);
  [-1, 1].forEach((side) => cuteEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: LICH.iris, lid: LICH.socket, lidDrop: 0.2, tilt: -side * 0.24, glow: 0.6, pitch: 0.04, yaw: side * 0.16,
  }));
  const jaw = buildJaw(body, BONE);
  vertexMesh(body, iceParts(), ICE, null).castShadow = false;
  const glowing = mat(LICH.ice, { roughness: 0.18, metalness: 0.1, emissive: LICH.iceGlow, emissiveIntensity: 1.1 });
  const looks = { cloth: CLOTH, bone: BONE };
  const rightArm = buildArm(body, flashMeshes, -1, looks, glowing);
  const leftArm = buildArm(body, flashMeshes, 1, looks, glowing);
  buildPhylactery(body, glowing, orbitals);
  orbitRing(body, orbitals, { ...SHARD, material: glowing, halo: [LICH.soul, SHARD.halo], offset: 0.5 });
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, armRaise: ARM_RAISE, idle: makeIdle(jaw, hem) };
}
