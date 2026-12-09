// Coral Crab (stage 6-1): a melee crab as wide as a cart, in rose-pink shell, with a crown of teal and pink coral and
// jellyfish-blue anemone tufts growing on its back. Two great claws hang at the front, six legs spread out to the sides
// and two eye stalks look forward. The stalks sway and the anemones glow and pulse in `idle(t)`.
import { SphereGeometry } from '../vendor/three-slim.js';
import { blob, eye, vertexMesh } from '../model-kit.js';
import { SEA_COLORS as C, haloAt, pivotAt } from './sea-ruins-parts.js';
import { buildClaw, coralParts, legParts, plateParts, tuftParts } from './coral-crab-parts.js';

// Measured top of the model at rest (the tallest coral branch); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.0;
const RADIUS = 2.8;
const SEED = { shell: 81, belly: 83 };

const STALKS = [{ x: -0.5, side: -1 }, { x: 0.5, side: 1 }];
const STALK = { y: 1.95, z: 0.85, length: 0.75, radius: 0.09, eye: 0.17 };
const IDLE = { sway: 0.9, swayAmp: 0.12, pulse: 1.7, pulseAmp: 0.12 };
const TUFT_EMISSIVE = 1.1;
const HALO = { size: 1.3, at: [0, 2.2, 0] };

function shellParts() {
  return [
    { geo: blob(1.55, 0.85, { rings: 10, segs: 18, seed: SEED.shell }), y: 1.4, sz: 0.85, color: C.shell },
    { geo: blob(1.5, 0.6, { rings: 8, segs: 16, seed: SEED.belly }), y: 1.0, sz: 0.85, color: C.shellDeep },
    ...plateParts(),
    ...legParts(),
    ...coralParts(),
  ];
}

function buildStalk(body, flash, { x, side }) {
  const pivot = pivotAt(body, [x, STALK.y, STALK.z]);
  const parts = [{ geo: new SphereGeometry(STALK.radius * 1.6, 8, 6), color: C.shellDeep }];
  vertexMesh(pivot, parts.concat([{ geo: new SphereGeometry(STALK.radius, 8, 6), y: STALK.length / 2, sy: STALK.length / STALK.radius / 2, color: C.shell }]), { baseColor: C.shell, flat: true, roughness: 0.5 }, flash);
  eye(pivot, { x: side * 0.02, y: STALK.length, z: 0.06, radius: STALK.eye, iris: C.tealDeep, glow: 0 });
  return pivot;
}

function makeIdle({ stalks, halo }) {
  return (t) => {
    stalks.forEach((stalk, i) => {
      stalk.rotation.z = Math.sin(t * IDLE.sway + i * 1.3) * IDLE.swayAmp;
      stalk.rotation.x = Math.sin(t * IDLE.sway * 0.7 + i) * IDLE.swayAmp * 0.6;
    });
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    halo.scale.set(HALO.size * pulse, HALO.size * pulse, 1);
  };
}

export function buildCoralCrab(body, flashMeshes) {
  vertexMesh(body, shellParts(), { baseColor: C.shell, flat: true, roughness: 0.5, metalness: 0.08, emissive: C.shellDeep, emissiveIntensity: 0.12 }, flashMeshes);
  const tufts = vertexMesh(body, tuftParts(), { baseColor: C.jelly, emissive: C.jelly, emissiveIntensity: TUFT_EMISSIVE, roughness: 0.3, flat: true }, null);
  tufts.castShadow = false;
  const halo = haloAt(body, C.jelly, HALO.size, HALO.at);
  const stalks = STALKS.map((spec) => buildStalk(body, flashMeshes, spec));
  const rightArm = buildClaw(body, flashMeshes, -1);
  const leftArm = buildClaw(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle({ stalks, halo }) };
}
