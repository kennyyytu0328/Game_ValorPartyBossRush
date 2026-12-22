// Sticky Slime (stage 7-2): a small, round, glassy slime sitting in its own puddle, with huge shining eyes, rosy cheeks
// and a lopsided grin. A pale nucleus glows in its middle with a swallowed crown, coins and a bone drifting round it, and
// a sprout grows on top. It is original on purpose: a wide jelly dome with a sprout and a dripping skirt, not a drop with a
// point. In `idle(t)` the jelly squashes and stretches slowly; when the arms rise for an attack or a cast it puffs up.
import { vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { haloAt, pivotAt } from './sea-ruins-parts.js';
import {
  EYES, GLOW_EMISSIVE, NUCLEUS, SLIME_COLORS as C, buildNub, faceParts, frontAt, nucleusParts, puddleParts, shellParts, topParts,
} from './sticky-slime-parts.js';

// Measured top of the model at rest (the leaves of the sprout); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 2.75;
const RADIUS = 2.2;
const SHELL_OPACITY = 0.72;
const CORE_HALO = 2.2;
const IDLE = { wobble: 1.15, wobbleAmp: 0.05, pulse: 1.7, pulseAmp: 0.12, nucleus: 0.5, nucleusAmp: 0.05 };
const PUFF_FOLLOW = 0.1; // how far it swells per radian the arms swing back
const PUFF_MAX = 0.36;
const PUFF_HEIGHT = 0.7;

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

function buildJelly(jelly, flash) {
  const shell = vertexMesh(jelly, shellParts(), { baseColor: C.jelly, roughness: 0.12, metalness: 0, emissive: C.jellyDeep, emissiveIntensity: 0.18, opacity: SHELL_OPACITY }, flash);
  shell.material.depthWrite = false;
  shell.castShadow = false;
  shell.userData.part = 'jelly';
  const { bubbles, sprout } = topParts();
  vertexMesh(jelly, faceParts(), { baseColor: C.cheek, roughness: 0.4, metalness: 0 }, null).userData.part = 'face';
  vertexMesh(jelly, bubbles, { baseColor: C.jelly, roughness: 0.15, metalness: 0 }, null).castShadow = false;
  vertexMesh(jelly, sprout, { baseColor: C.sprout, roughness: 0.6, metalness: 0, detail: 'skin' }, null);
  [-1, 1].forEach((side) => cuteEye(jelly, {
    x: side * EYES.x, y: EYES.y, z: frontAt(EYES.x, EYES.y) - EYES.sink, radius: EYES.radius, iris: C.iris, lid: C.lid, lidDrop: 0.17, tilt: -side * 0.2, glow: 0.3, pitch: 0.1, yaw: side * 0.16,
  }));
}

export function buildStickySlime(body, flashMeshes) {
  const jelly = pivotAt(body, [0, 0, 0]);
  buildJelly(jelly, flashMeshes);
  const nucleus = pivotAt(jelly, [0, NUCLEUS.y, NUCLEUS.z]);
  vertexMesh(nucleus, nucleusParts(), { baseColor: C.nucleus, roughness: 0.3, emissive: C.nucleus, emissiveIntensity: GLOW_EMISSIVE }, flashMeshes);
  vertexMesh(body, puddleParts(), { baseColor: C.puddle, roughness: 0.15, emissive: C.jellyDeep, emissiveIntensity: 0.25 }, flashMeshes).castShadow = false;
  const halo = haloAt(jelly, C.nucleus, CORE_HALO, [0, NUCLEUS.y, NUCLEUS.z]);
  const rightArm = buildNub(body, flashMeshes, -1);
  const leftArm = buildNub(body, flashMeshes, 1);
  const idle = makeIdle({ jelly, nucleus, halo, arms: { leftArm, rightArm } });
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle };
}
