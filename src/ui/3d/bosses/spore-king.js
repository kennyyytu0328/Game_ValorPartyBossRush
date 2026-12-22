// Spore King (stage 1-2): a small, grumpy mushroom under a huge spotted cap with a crown on top. Big eyes and heavy brows
// under the rim, a beard of threads, root feet and four spore pods that circle it. The cap sways in `idle(t)`.
import { DoubleSide } from '../vendor/three-slim.js';
import { mat } from '../model-parts.js';
import { orbitRing, vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { haloAt, pivotAt } from './sea-ruins-parts.js';
import { CAP_AT, EYES, KING, buildArm, capParts, crownParts, faceParts, gillParts, miniParts, rootParts, stemParts } from './spore-king-parts.js';

// Measured top of the model at rest (the crown); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.25;
const RADIUS = 1.9;
const STRIKE_DIP = 0.7;
const ARM_RAISE = 0.55;
// The orbit is wide enough that, seen from the battle camera, a pod passes over the roots and not over the face.
const PODS = { count: 4, orbit: 2.7, y: 1.65, size: 0.24, halo: 0.9 };
const IDLE = { swayX: 1.1, swayXAmp: 0.025, swayZ: 0.8, swayZAmp: 0.04 };
const STEM = { baseColor: KING.stem, roughness: 0.7, metalness: 0, detail: 'skin', bump: 0.03 };
const PLAIN = { baseColor: KING.stem, roughness: 0.75, metalness: 0 };
const CAP = { baseColor: KING.cap, roughness: 0.45, metalness: 0 };

function buildCap(body, flash) {
  const cap = pivotAt(body, [0, CAP_AT.y, CAP_AT.z]);
  cap.rotation.x = CAP_AT.tilt;
  vertexMesh(cap, capParts(), CAP, flash);
  vertexMesh(cap, gillParts(), { baseColor: KING.gill, roughness: 0.8, metalness: 0, side: DoubleSide }, flash).castShadow = false;
  vertexMesh(cap, crownParts(), { baseColor: KING.gold, roughness: 0.35, metalness: 0.35, side: DoubleSide }, null).castShadow = false;
  return cap;
}

export function buildSporeKing(body, flashMeshes, orbitals) {
  vertexMesh(body, stemParts(), STEM, flashMeshes);
  vertexMesh(body, faceParts(), PLAIN, flashMeshes);
  vertexMesh(body, rootParts(), { ...PLAIN, baseColor: KING.root }, flashMeshes);
  vertexMesh(body, miniParts(), CAP, flashMeshes);
  [-1, 1].forEach((side) => cuteEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: KING.iris, lid: KING.stemDark, lidDrop: 0.2, tilt: -side * 0.3, glow: 0.45, pitch: -0.05, yaw: side * 0.2,
  }));
  const cap = buildCap(body, flashMeshes);
  const [rightArm, leftArm] = [-1, 1].map((side) => buildArm(body, flashMeshes, side, PLAIN));
  haloAt(cap, KING.spore, 0.5, [0, 0.9, 0.5]);
  orbitRing(body, orbitals, {
    count: PODS.count, orbit: PODS.orbit, y: PODS.y, size: PODS.size, material: mat(KING.spore, { emissive: KING.glow, emissiveIntensity: 0.9, roughness: 0.4 }), halo: [KING.spore, PODS.halo],
  });
  const idle = (t) => {
    cap.rotation.x = CAP_AT.tilt + Math.sin(t * IDLE.swayX) * IDLE.swayXAmp;
    cap.rotation.z = Math.sin(t * IDLE.swayZ) * IDLE.swayZAmp;
  };
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle };
}
