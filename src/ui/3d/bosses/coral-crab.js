// Coral Crab (stage 6-1): a melee crab as wide as a cart, under three overlapping plates of red shell with a reef growing
// on its back: branching coral, barnacles and glowing blue anemones. One claw is a great crusher, the other a cutter.
// Eight jointed legs hold it low, and black bead eyes stare from stalks under a scowling brow. The stalks sway, the claws
// open and close and the anemones' glow pulses in `idle(t)`.
import { SphereGeometry } from '../vendor/three-slim.js';
import { beadEye } from '../eyes.js';
import { vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { SEA_COLORS as C, haloAt, pivotAt } from './sea-ruins-parts.js';
import { CRAB, anemoneParts, barnacleParts, bellyParts, buildClaw, carapaceParts, legParts, reefParts } from './coral-crab-parts.js';

// Measured top of the model at rest (the tallest coral branch); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.73;
const RADIUS = 2.8;
const STRIKE_DIP = 0.12; // the claws hang low and reach far: a full downswing would go through the floor

const STALK = { x: 0.46, y: 1.95, z: 1.05, length: 0.66, eye: 0.25 };
const CLAW_SIZE = { crusher: 1.28, cutter: 0.95 };
const IDLE = { sway: 0.9, swayAmp: 0.1, pulse: 1.7, pulseAmp: 0.12, bite: 0.8, biteClosed: 0.29, biteOpen: 0.45 };
const ANEMONE_EMISSIVE = 0.9;
const HALO = { size: 1.5, at: [0, 2.6, -0.1] };

// A jointed stalk with a bead eye in a pale cup, and a lid of shell slanting down towards the middle.
function buildStalk(body, flash, side) {
  const pivot = pivotAt(body, [side * STALK.x, STALK.y, STALK.z]);
  const top = STALK.length;
  const lid = sculpt(new SphereGeometry(STALK.eye * 1.2, 12, 5, 0, Math.PI * 2, 0, 1.12), (v) => { v.z *= 1.12; });
  vertexMesh(pivot, [
    { geo: limb([[0, -0.1, 0], [side * 0.05, top * 0.45, 0.02], [side * 0.06, top - 0.12, 0.05]], [0.15, 0.1, 0.13], { segs: 7, steps: 2 }), gradient: [CRAB.shellDark, CRAB.shellRim] },
    { geo: new SphereGeometry(0.12, 7, 5), x: side * 0.04, y: top * 0.42, color: CRAB.joint },
    { geo: new SphereGeometry(STALK.eye * 1.08, 12, 4, 0, Math.PI * 2, 1.9, Math.PI - 1.9), x: side * 0.06, y: top, z: 0.06, color: CRAB.belly },
    { geo: lid, x: side * 0.06, y: top + 0.02, z: 0.05, rx: 0.1, rz: side * 0.36, gradient: [CRAB.shellDark, CRAB.shell] },
  ], { baseColor: CRAB.shell, roughness: 0.38, metalness: 0.05 }, flash);
  beadEye(pivot, { x: side * 0.06, y: top, z: 0.06, radius: STALK.eye, color: 0x0c0a12 });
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
