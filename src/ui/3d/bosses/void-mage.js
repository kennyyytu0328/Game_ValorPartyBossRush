// Void Mage (stage 4-3): a round, self-important little sorcerer who hovers over the platform. In the dark of a tall bent
// hood shine two big eyes with a star in each; a flared collar, a starry robe trimmed in gold, a staff with a caged star, a
// ring of rune tablets round the hem and three orbs that circle. Everything that moves on its own is driven by `idle(t)`.
import { DoubleSide } from '../vendor/three-slim.js';
import { hideOnDeath, mat } from '../model-parts.js';
import { glowSprite, vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import {
  EYES, HALO, MAGE, addOrbs, addStarPupil, buildArm, buildRing, buildWisps, collarBack, facePart, goldParts, hoodParts, robeParts, starryParts,
} from './void-mage-parts.js';

// Measured top of the model at rest (the bend of the hood). It must stay under the top HUD band (4.35).
const HEAD_HEIGHT = 4.15;
const RADIUS = 1.75;
const STRIKE_DIP = 0.6;
const ARM_RAISE = 0.35; // in full the staff would cross the hood
const HOVER_GLOW = { y: 0.35, size: 2.0 };
const IDLE = { ring: 0.7, wisp: 0.9, wispAmp: 0.18, stretch: 0.08, star: 1.3, pulse: 2.6, pulseAmp: 0.08 };
const ROBE = { baseColor: MAGE.robe, roughness: 0.8, metalness: 0, detail: 'skin', bump: 0.03, emissive: MAGE.robe, emissiveIntensity: 0.12 };
const GOLD = { baseColor: MAGE.gold, roughness: 0.3, metalness: 0.5, emissive: MAGE.goldGlow, emissiveIntensity: 0.45 };

function makeIdle({ wisps, ring, staff, palm }) {
  return (t) => {
    ring.rotation.y = t * IDLE.ring;
    wisps.rotation.y = Math.sin(t * IDLE.wisp) * IDLE.wispAmp;
    wisps.scale.y = 1 + Math.sin(t * IDLE.wisp * 2.3) * IDLE.stretch;
    staff.star.rotation.y = t * IDLE.star;
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    staff.halo.scale.set(HALO.staff * pulse, HALO.staff * pulse, 1);
    palm.halo.scale.set(HALO.palm * pulse, HALO.palm * pulse, 1);
  };
}

export function buildVoidMage(body, flashMeshes, orbitals) {
  vertexMesh(body, robeParts(), ROBE, flashMeshes);
  vertexMesh(body, hoodParts(), ROBE, flashMeshes).userData.part = 'hood';
  vertexMesh(body, [facePart()], { baseColor: MAGE.void, roughness: 1, metalness: 0 }, flashMeshes).userData.part = 'face';
  vertexMesh(body, starryParts(), { baseColor: MAGE.teal, roughness: 0.6, metalness: 0, side: DoubleSide, emissive: MAGE.tealDark, emissiveIntensity: 0.4 }, flashMeshes);
  vertexMesh(body, [collarBack()], { baseColor: MAGE.robe, roughness: 0.8, metalness: 0, side: DoubleSide }, flashMeshes);
  vertexMesh(body, goldParts(), GOLD, null).castShadow = false;
  [-1, 1].forEach((side) => addStarPupil(cuteEye(body, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: MAGE.iris, lid: MAGE.voidLight, lidDrop: 0.2, tilt: -side * 0.24, glow: 0.6, pitch: 0.05, yaw: side * 0.17,
  })));
  const glow = hideOnDeath(glowSprite(MAGE.lilac, HOVER_GLOW.size));
  glow.position.y = HOVER_GLOW.y;
  body.add(glow);
  const wisps = buildWisps(body);
  const ring = buildRing(body, GOLD);
  addOrbs(body, orbitals);
  const starMaterial = mat(MAGE.star, { emissive: MAGE.lilac, emissiveIntensity: 1.4, roughness: 0.25 });
  const looks = { robe: ROBE, gold: GOLD };
  const staff = buildArm(body, flashMeshes, -1, looks, starMaterial);
  const palm = buildArm(body, flashMeshes, 1, looks, starMaterial);
  return { leftArm: palm.arm, rightArm: staff.arm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle: makeIdle({ wisps, ring, staff, palm }) };
}
