// Sticky Slime (stage 7-2): a small, round, glassy slime with big eyes and rosy cheeks, sitting in its own puddle. A pale
// nucleus glows in its middle with a few swallowed coins and bones drifting round it, and a little sprout grows on top.
// It is original on purpose: a wide jelly dome with a sprout and goo strings, not a drop with a point. In `idle(t)` the
// whole jelly squashes and stretches slowly; when the arms rise for an attack or a cast it puffs up for the gulp.
import { hideOnDeath } from '../model-parts.js';
import { eye, glowSprite, vertexMesh } from '../model-kit.js';
import { haloAt, pivotAt } from './sea-ruins-parts.js';
import {
  EYES, GLOW_EMISSIVE, NUCLEUS, SLIME_COLORS as C, buildNub, faceParts, nucleusParts, puddleParts, shellParts, topParts,
} from './sticky-slime-parts.js';

// Measured top of the model at rest (the tip of the sprout); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 2.65;
const RADIUS = 2.2;
const SHELL_OPACITY = 0.62;
const CORE_HALO = 2.6;
const IDLE = { wobble: 1.15, wobbleAmp: 0.055, pulse: 1.7, pulseAmp: 0.12, nucleus: 0.9, nucleusAmp: 0.05 };
const PUFF_FOLLOW = 0.1; // how far it swells per radian the arms swing back
const PUFF_MAX = 0.42;
const PUFF_HEIGHT = 0.8;

function buildEyes(jelly) {
  [-1, 1].forEach((side) => eye(jelly, { x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: C.iris, glow: 0.2 }));
}

// The puff reads the arm swing the battle loop sets (idle may look at the arms, never write them).
const puffOf = ({ leftArm, rightArm }) => Math.min(PUFF_MAX, Math.max(0, -(leftArm.rotation.x + rightArm.rotation.x) * PUFF_FOLLOW));

function makeIdle({ jelly, nucleus, halo, arms }) {
  return (t) => {
    const wobble = Math.sin(t * IDLE.wobble) * IDLE.wobbleAmp;
    const puff = puffOf(arms);
    jelly.scale.set(1 - wobble * 0.7 + puff, 1 + wobble + puff * PUFF_HEIGHT, 1 - wobble * 0.7 + puff);
    nucleus.rotation.y = t * IDLE.nucleus;
    nucleus.position.y = NUCLEUS.y + Math.sin(t * IDLE.wobble * 0.8) * IDLE.nucleusAmp;
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    halo.scale.set(CORE_HALO * pulse, CORE_HALO * pulse, 1);
  };
}

export function buildStickySlime(body, flashMeshes) {
  const jelly = pivotAt(body, [0, 0, 0]);
  const shell = vertexMesh(jelly, shellParts(), { baseColor: C.jelly, flat: false, roughness: 0.15, metalness: 0, emissive: C.jellyDeep, emissiveIntensity: 0.18 }, flashMeshes);
  shell.material.transparent = true;
  shell.material.opacity = SHELL_OPACITY;
  shell.material.depthWrite = false;
  shell.castShadow = false;
  const nucleus = pivotAt(jelly, [0, NUCLEUS.y, NUCLEUS.z]);
  vertexMesh(nucleus, nucleusParts(), { baseColor: C.nucleus, flat: false, roughness: 0.3, emissive: C.nucleus, emissiveIntensity: GLOW_EMISSIVE }, flashMeshes);
  vertexMesh(jelly, faceParts(), { baseColor: C.jelly, flat: false, roughness: 0.4 }, null);
  vertexMesh(jelly, topParts(), { baseColor: C.sprout, flat: true, roughness: 0.6 }, null);
  vertexMesh(body, puddleParts(), { baseColor: C.puddle, flat: false, roughness: 0.2, emissive: C.gooDeep, emissiveIntensity: 0.25 }, flashMeshes);
  buildEyes(jelly);
  const halo = haloAt(jelly, C.nucleus, CORE_HALO, [0, NUCLEUS.y, NUCLEUS.z + 0.2]);
  const rightArm = buildNub(body, flashMeshes, -1);
  const leftArm = buildNub(body, flashMeshes, 1);
  const idle = makeIdle({ jelly, nucleus, halo, arms: { leftArm, rightArm } });
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle };
}
