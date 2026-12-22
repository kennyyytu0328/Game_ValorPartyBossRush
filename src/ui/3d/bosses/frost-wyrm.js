// Frost Wyrm (stage 3-3): a chubby young ice dragon curled up on its own tail. A big round head with golden eyes, a blunt
// pale snout with two fangs, a crest of ice crystals, ear fins and long whiskers sits on a short thick neck; three ice
// crystals circle it. The jaw opens and the whiskers drift in `idle(t)`. It has no wings: the Magma Dragon (2-3) has.
import { DoubleSide } from '../vendor/three-slim.js';
import { mat } from '../model-parts.js';
import { orbitRing, vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { pivotAt } from './sea-ruins-parts.js';
import {
  EYES, HEAD_PIVOT, WYRM, bellyParts, buildForeleg, buildJaw, buildWhiskers, crestParts, earParts, finParts, headParts, scaleParts,
} from './frost-wyrm-parts.js';

// Measured top of the model at rest (the crest crystals); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.42;
const RADIUS = 2.2;
const STRIKE_DIP = 0.55;
const ARM_RAISE = 0.4; // in full the paws would cover its eyes
const CRYSTAL = { count: 3, orbit: 2.55, y: 1.65, size: 0.27, halo: 0.6 };
const IDLE = { jaw: 1.2, jawOpen: 0.2, whisker: 1.1, whiskerAmp: 0.12, turn: 0.5, turnAmp: 0.1 };
const SCALES = { baseColor: WYRM.coat, roughness: 0.45, metalness: 0.1, detail: 'scales', bump: 0.05 };
const SMOOTH = { baseColor: WYRM.belly, roughness: 0.45, metalness: 0 };
const ICE = { baseColor: WYRM.ice, roughness: 0.15, metalness: 0.1, emissive: WYRM.iceGlow, emissiveIntensity: 0.4 };

function buildHead(body, flash) {
  const head = pivotAt(body, HEAD_PIVOT);
  vertexMesh(head, headParts(), { baseColor: WYRM.coat, roughness: 0.45, metalness: 0 }, flash);
  vertexMesh(head, crestParts(), ICE, null).castShadow = false;
  vertexMesh(head, earParts(), { baseColor: WYRM.coat, roughness: 0.5, metalness: 0, side: DoubleSide }, flash);
  [-1, 1].forEach((side) => cuteEye(head, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: WYRM.iris, lid: WYRM.back, lidDrop: 0.18, tilt: -side * 0.26, glow: 0.35, pitch: 0.02, yaw: side * 0.2,
  }));
  return head;
}

function makeIdle({ head, jaw, whiskers }) {
  return (t) => {
    head.rotation.y = Math.sin(t * IDLE.turn) * IDLE.turnAmp;
    jaw.rotation.x = (Math.sin(t * IDLE.jaw) * 0.5 + 0.5) * IDLE.jawOpen;
    whiskers.forEach(({ group, side }) => {
      group.rotation.z = side * Math.sin(t * IDLE.whisker) * IDLE.whiskerAmp;
      group.rotation.x = Math.sin(t * IDLE.whisker * 0.8 + side) * IDLE.whiskerAmp * 0.5;
    });
  };
}

export function buildFrostWyrm(body, flashMeshes, orbitals) {
  vertexMesh(body, scaleParts(), SCALES, flashMeshes);
  vertexMesh(body, bellyParts(), SMOOTH, flashMeshes).castShadow = false;
  vertexMesh(body, finParts(), ICE, null).castShadow = false;
  const head = buildHead(body, flashMeshes);
  const jaw = buildJaw(head, SMOOTH);
  const whiskers = buildWhiskers(head, { baseColor: WYRM.whisker, roughness: 0.3, metalness: 0.1, emissive: WYRM.iceGlow, emissiveIntensity: 0.3 });
  const rightArm = buildForeleg(body, flashMeshes, -1, SCALES);
  const leftArm = buildForeleg(body, flashMeshes, 1, SCALES);
  orbitRing(body, orbitals, { ...CRYSTAL, material: mat(WYRM.ice, { roughness: 0.18, metalness: 0.1, emissive: WYRM.iceGlow, emissiveIntensity: 1.0 }), halo: [WYRM.iceGlow, CRYSTAL.halo] });
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle: makeIdle({ head, jaw, whiskers }) };
}
