// Bog Crocodile (stage 7-1): a fat, smug young crocodile. Bright green hide with round scutes and a cream belly, a big
// head with a broad snout, golden eyes on top under slanted lids, a crooked smirk with a few round teeth, stubby legs and
// a curled tail. Pustules of toxic light dot its back. The forelegs are its arms: when they swing for an attack or a cast,
// the jaw swings open with them and the head tips back. The tail sweeps, the jaw breathes and the glow pulses in `idle(t)`.
import { vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { haloAt, pivotAt } from './sea-ruins-parts.js';
import {
  CROC, EYES, PUSTULE_EMISSIVE, TAIL_PIVOT, bodyParts, buildForeleg, buildJaw, headParts, pustuleParts, scuteParts, tailParts, toothParts,
} from './bog-crocodile-parts.js';

// Measured top of the model at rest (the brows); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 2.68;
const RADIUS = 2.6;
const STRIKE_DIP = 0.12; // the legs already stand on the floor: a full downswing would go through it
const BACK_HALO = { size: 2.4, at: [0, 1.7, -1.3] };
const IDLE = { sweep: 0.9, sweepAmp: 0.2, breathe: 1.1, breatheAmp: 0.04, pulse: 1.4, pulseAmp: 0.14 };
const JAW_FOLLOW = 0.3; // how far the jaw opens per radian the forelegs swing back
const JAW_MAX = 0.62;
const HEAD_PIVOT = [0, 1.1, 0.2];
const HEAD_LIFT = 0.62; // the head tips back by this share of the jaw's opening, so the jaw clears the floor
const ARM_RAISE = 0.6; // in full the forelegs would press into the cheeks
const HIDE = { baseColor: CROC.hide, roughness: 0.55, metalness: 0, detail: 'scales', bump: 0.05 };

// The jaw reads the foreleg swing the battle loop sets (idle may look at the arms, never write them).
function jawOpening({ leftArm, rightArm }) {
  return Math.min(JAW_MAX, Math.max(0, -(leftArm.rotation.x + rightArm.rotation.x) * JAW_FOLLOW));
}

function makeIdle({ tail, head, jaw, arms, backHalo }) {
  return (t) => {
    tail.rotation.y = Math.sin(t * IDLE.sweep) * IDLE.sweepAmp;
    const open = jawOpening(arms);
    jaw.rotation.x = (Math.sin(t * IDLE.breathe) + 1) * IDLE.breatheAmp + open;
    head.rotation.x = -open * HEAD_LIFT;
    const pulse = BACK_HALO.size * (1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp);
    backHalo.scale.set(pulse, pulse, 1);
  };
}

export function buildBogCrocodile(body, flashMeshes) {
  vertexMesh(body, bodyParts(), HIDE, flashMeshes);
  // The head turns about the neck; its parts are written in body coordinates.
  const neck = pivotAt(body, HEAD_PIVOT);
  const head = pivotAt(neck, HEAD_PIVOT.map((n) => -n));
  vertexMesh(head, headParts(), { ...HIDE, detail: 'skin', roughness: 0.45 }, flashMeshes);
  vertexMesh(head, toothParts(), { baseColor: CROC.tooth, roughness: 0.3, metalness: 0 }, flashMeshes).castShadow = false;
  vertexMesh(body, scuteParts(), { baseColor: CROC.scute, roughness: 0.75, metalness: 0 }, flashMeshes);
  const tail = pivotAt(body, TAIL_PIVOT);
  vertexMesh(tail, tailParts(), HIDE, flashMeshes);
  vertexMesh(body, pustuleParts(), { baseColor: CROC.pustule, emissive: CROC.pustule, emissiveIntensity: PUSTULE_EMISSIVE, roughness: 0.2 }, null).castShadow = false;
  const backHalo = haloAt(body, CROC.pustule, BACK_HALO.size, BACK_HALO.at);
  [-1, 1].forEach((side) => cuteEye(head, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: CROC.iris, lid: CROC.back, lidDrop: 0.27, tilt: -side * 0.26, glow: 0.25, pitch: 0.16, yaw: side * 0.08,
  }));
  const jaw = buildJaw(head, flashMeshes);
  const rightArm = buildForeleg(body, flashMeshes, -1);
  const leftArm = buildForeleg(body, flashMeshes, 1);
  const idle = makeIdle({ tail, head: neck, jaw, arms: { leftArm, rightArm }, backHalo });
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle };
}
