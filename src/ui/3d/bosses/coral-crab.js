// Coral Crab (stage 6-1): a chubby, grumpy crab under three overlapping plates of red shell with a little reef on its back:
// branching coral, barnacles and glowing blue anemones. Two big mitten claws, one larger than the other, eight stubby legs,
// a pout with two small teeth, and huge shining eyes on short stalks under half-lowered lids. The stalks sway, the claws
// open and close and the anemones' glow pulses in `idle(t)`.
import { SphereGeometry } from '../vendor/three-slim.js';
import { cuteEye } from '../eyes.js';
import { vertexMesh } from '../model-kit.js';
import { limb } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { SEA_COLORS as C, haloAt, pivotAt } from './sea-ruins-parts.js';
import { CRAB, anemoneParts, barnacleParts, bellyParts, buildClaw, carapaceParts, legParts, reefParts } from './coral-crab-parts.js';

// Measured top of the model at rest (the eyelids); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.38;
const RADIUS = 2.4;
const STRIKE_DIP = 0.12; // the claws hang low and reach far: a full downswing would go through the floor

const STALK = { x: 0.56, y: 2.2, z: 0.86, length: 0.52, eye: 0.5, lidDrop: 0.24, tilt: 0.3 };
const CLAW_SIZE = { crusher: 1.3, cutter: 1.02 };
const IDLE = { sway: 0.9, swayAmp: 0.1, pulse: 1.7, pulseAmp: 0.12, bite: 0.8, biteClosed: 0.56, biteOpen: 0.45 };
const ANEMONE_EMISSIVE = 0.9;
const HALO = { size: 1.5, at: [0, 2.6, -0.1] };

// A short stalk with a big eye in a pale cup. The lids slant down towards the middle, so the crab looks grumpy.
function buildStalk(body, flash, side) {
  const pivot = pivotAt(body, [side * STALK.x, STALK.y, STALK.z]);
  const top = STALK.length;
  vertexMesh(pivot, [
    { geo: limb([[0, -0.25, -0.05], [0, top * 0.4, -0.05], [0, top - 0.1, -0.05]], [0.26, 0.24, 0.3], { segs: 10, steps: 2 }), gradient: [CRAB.shell, CRAB.shellRim] },
    { geo: new SphereGeometry(STALK.eye * 1.06, 14, 5, 0, Math.PI * 2, 2.0, Math.PI - 2.0), y: top, color: CRAB.shell },
  ], { baseColor: CRAB.shell, roughness: 0.38, metalness: 0.05 }, flash);
  cuteEye(pivot, { x: 0, y: top, z: 0, radius: STALK.eye, iris: CRAB.iris, lid: CRAB.shell, lidDrop: STALK.lidDrop, tilt: -side * STALK.tilt, glow: 0.25, pitch: 0.16, yaw: -side * 0.08 });
  return pivot;
}

function makeIdle({ stalks, fingers, halo }) {
  return (t) => {
    stalks.forEach((stalk, i) => {
      stalk.rotation.z = Math.sin(t * IDLE.sway + i * 1.3) * IDLE.swayAmp;
      stalk.rotation.x = Math.sin(t * IDLE.sway * 0.7 + i) * IDLE.swayAmp * 0.6;
    });
    fingers.forEach((finger, i) => {
      finger.rotation.x = IDLE.biteClosed - IDLE.biteOpen * (0.5 + 0.5 * Math.sin(t * IDLE.bite + i * 2.1));
    });
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    halo.scale.set(HALO.size * pulse, HALO.size * pulse, 1);
  };
}

export function buildCoralCrab(body, flashMeshes) {
  vertexMesh(body, carapaceParts(), { baseColor: CRAB.shell, roughness: 0.34, metalness: 0.05, detail: 'shell', bump: 0.12 }, flashMeshes);
  vertexMesh(body, [...bellyParts(), ...legParts()], { baseColor: CRAB.shell, roughness: 0.5, metalness: 0.05 }, flashMeshes);
  vertexMesh(body, reefParts(), { baseColor: mixHex(C.coralPink, C.coralTeal, 0.5), roughness: 0.7, metalness: 0 }, flashMeshes);
  vertexMesh(body, barnacleParts(), { baseColor: CRAB.barnacle, roughness: 0.95, metalness: 0, flat: true }, flashMeshes).castShadow = false;
  vertexMesh(body, anemoneParts(), { baseColor: C.jelly, emissive: C.jelly, emissiveIntensity: ANEMONE_EMISSIVE, roughness: 0.3 }, null).castShadow = false;
  const halo = haloAt(body, C.jelly, HALO.size, HALO.at);
  const stalks = [-1, 1].map((side) => buildStalk(body, flashMeshes, side));
  const right = buildClaw(body, flashMeshes, -1, CLAW_SIZE.crusher);
  const left = buildClaw(body, flashMeshes, 1, CLAW_SIZE.cutter);
  return {
    leftArm: left.arm, rightArm: right.arm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, idle: makeIdle({ stalks, fingers: [right.finger, left.finger], halo }),
  };
}
