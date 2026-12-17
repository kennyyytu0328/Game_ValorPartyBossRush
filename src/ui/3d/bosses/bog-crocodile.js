// Bog Crocodile (stage 7-1): a crocodile as long as a barge and as low as a log, in olive hide with a ridge of dark
// scutes, a lower jaw full of pale teeth and two glowing lime eyes on top of the skull. Pustules of toxic light dot its
// back. The two forelegs are its arms: when they swing for an attack or a cast, the jaw swings open with them. The tail
// sweeps, the jaw breathes and the pustules and eyes pulse in `idle(t)`.
import { hideOnDeath } from '../model-parts.js';
import { eye, glowSprite, vertexMesh } from '../model-kit.js';
import { BOG_COLORS as C } from './bog-parts.js';
import { haloAt, pivotAt } from './sea-ruins-parts.js';
import {
  EYES, PUSTULE_EMISSIVE, TAIL_PIVOT, bodyParts, buildForeleg, buildJaw, pustuleParts, tailParts,
} from './bog-crocodile-parts.js';

// Measured top of the model at rest (the tallest back scute); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 1.95;
const RADIUS = 3.0;
const BACK_HALO = { size: 2.8, at: [0, 1.5, -0.3] };
const IDLE = { sweep: 0.7, sweepAmp: 0.22, breathe: 1.1, breatheAmp: 0.03, pulse: 1.4, pulseAmp: 0.14 };
const JAW_FOLLOW = 0.22; // how far the jaw opens per radian the forelegs swing back
const JAW_MAX = 0.75;

function buildEyes(body) {
  return [-1, 1].map((side) => {
    eye(body, { x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: C.eyeLime, glow: 1.3 });
    const halo = hideOnDeath(glowSprite(C.eyeLime, EYES.halo));
    halo.position.set(side * EYES.x, EYES.y, EYES.z + 0.2);
    body.add(halo);
    return halo;
  });
}

// The jaw reads the foreleg swing the battle loop sets (idle may look at the arms, never write them).
function jawOpening({ leftArm, rightArm }) {
  return Math.min(JAW_MAX, Math.max(0, -(leftArm.rotation.x + rightArm.rotation.x) * JAW_FOLLOW));
}

function makeIdle({ tail, jaw, arms, halos, backHalo }) {
  return (t) => {
    tail.rotation.y = Math.sin(t * IDLE.sweep) * IDLE.sweepAmp;
    jaw.rotation.x = Math.sin(t * IDLE.breathe) * IDLE.breatheAmp + IDLE.breatheAmp + jawOpening(arms);
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    halos.forEach((h) => h.scale.set(EYES.halo * pulse, EYES.halo * pulse, 1));
    backHalo.scale.set(BACK_HALO.size * pulse, BACK_HALO.size * pulse, 1);
  };
}

export function buildBogCrocodile(body, flashMeshes) {
  vertexMesh(body, bodyParts(), { baseColor: C.hide, flat: true, roughness: 0.7, metalness: 0.05, emissive: C.hideDeep, emissiveIntensity: 0.1 }, flashMeshes);
  const tail = pivotAt(body, TAIL_PIVOT);
  vertexMesh(tail, tailParts(), { baseColor: C.hide, flat: true, roughness: 0.7, metalness: 0.05, emissive: C.hideDeep, emissiveIntensity: 0.1 }, flashMeshes);
  const pustules = vertexMesh(body, pustuleParts(), { baseColor: C.pustule, emissive: C.pustule, emissiveIntensity: PUSTULE_EMISSIVE, roughness: 0.3, flat: true }, null);
  pustules.castShadow = false;
  const backHalo = haloAt(body, C.pustule, BACK_HALO.size, BACK_HALO.at);
  const halos = buildEyes(body);
  const jaw = buildJaw(body, flashMeshes);
  const rightArm = buildForeleg(body, flashMeshes, -1);
  const leftArm = buildForeleg(body, flashMeshes, 1);
  const idle = makeIdle({ tail, jaw, arms: { leftArm, rightArm }, halos, backHalo });
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle };
}
