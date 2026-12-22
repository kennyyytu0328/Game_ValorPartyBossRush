// Abyss Siren (stage 6-2): a little princess of the deep with a large head on a small body. Blue scale mail with gold edges
// and shell plates covers her from the collar to the hips, where it meets a teal tail that coils once on the sand and ends
// in a wide see-through fin. She has huge violet eyes, rosy cheeks and a small smile under a crown of coral. Her right
// hand lifts a bubble of jellyfish-blue light and small bubbles drift up beside her. Hair and fin sway, the bubble pulses
// and the small bubbles rise in `idle(t)`.
import { SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, hideOnDeath, mat } from '../model-parts.js';
import { glowSprite, vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { SEA_COLORS as C, pivotAt } from './sea-ruins-parts.js';
import {
  EYES, FIGURE, HEAD, SCALE_MAIL, SIREN, buildArm, buildHair, buildTailFin, crownParts, earFins, faceParts, finSheet, hipFins, mailParts, shoulderGuards, skinParts, tailParts, trimParts,
} from './abyss-siren-parts.js';

// Measured top of the model at rest (the crown); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.36;
const RADIUS = 1.8;
const ARM_RAISE = 0.2; // her hands reach forward at rest: a larger swing would push the bubble into her face
const HEAD_SCALE = 1.85;
const ORB = { radius: 0.32, halo: 1.3, emissive: 1.5 };
const BUBBLES = [[-1.1, 0.8, 0.5, 0.11], [1.25, 1.1, 0.7, 0.08], [-1.0, 1.9, 0.9, 0.09], [1.1, 2.6, 0.6, 0.12], [0.7, 3.4, 0.9, 0.07]];
const BUBBLE = { rise: 0.35, range: 1.4 };
const IDLE = { sway: 0.8, swayAmp: 0.05, fin: 1.1, finAmp: 0.16, pulse: 1.9, pulseAmp: 0.12 };
const TRIM = { baseColor: SIREN.trim, roughness: 0.28, metalness: 0.45 };

function buildTorso(root, flash) {
  const body = pivotAt(root, [0, 0, 0]);
  body.scale.setScalar(FIGURE);
  body.userData.part = 'figure';
  vertexMesh(body, skinParts(), { baseColor: SIREN.skin, roughness: 0.5, metalness: 0 }, flash).userData.part = 'skin';
  vertexMesh(body, mailParts(), SCALE_MAIL, flash).userData.part = 'armour';
  vertexMesh(body, trimParts(), TRIM, flash);
  vertexMesh(body, shoulderGuards(), { ...TRIM, baseColor: SIREN.shell }, flash).userData.part = 'guards';
  vertexMesh(body, tailParts(), { ...SCALE_MAIL, baseColor: SIREN.tail, metalness: 0.15 }, flash).userData.part = 'tail';
  const hips = hipFins();
  finSheet(body, hips.sheets, null).castShadow = false;
  vertexMesh(body, hips.bones, { baseColor: SIREN.shell, roughness: 0.5, metalness: 0 }, null).castShadow = false;
  return buildTailFin(body, flash);
}

function buildHead(body, flash) {
  const head = pivotAt(body, [0, HEAD.y, HEAD.z]);
  head.scale.setScalar(HEAD_SCALE);
  const ears = earFins();
  vertexMesh(head, [...faceParts(), ...ears.bones], { baseColor: SIREN.skin, roughness: 0.5, metalness: 0 }, flash).userData.part = 'face';
  finSheet(head, ears.sheets, null).castShadow = false;
  vertexMesh(head, crownParts(), { ...TRIM, metalness: 0.2 }, flash);
  for (const side of [-1, 1]) {
    cuteEye(head, { x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: C.violet, lid: SIREN.hairDark, lidDrop: 0.13, tilt: side * 0.12, glow: 0.35, yaw: side * 0.16, pitch: 0.08 });
  }
  return buildHair(head, flash);
}

function buildOrb(arm, at) {
  const orb = addDetail(arm, new SphereGeometry(ORB.radius, 14, 10), mat(C.jelly, { emissive: C.jelly, emissiveIntensity: ORB.emissive, roughness: 0.2, flat: false }), ...at);
  orb.userData.part = 'orb';
  const halo = hideOnDeath(glowSprite(C.jelly, ORB.halo));
  orb.add(halo);
  return halo;
}

function buildBubbles(body) {
  const group = pivotAt(body, [0, 0, 0]);
  const material = mat(C.pearl, { emissive: C.jelly, emissiveIntensity: 0.35, roughness: 0.15, transparent: true, opacity: 0.55, flat: false });
  return BUBBLES.map(([x, y, z, r]) => {
    const bubble = addDetail(group, new SphereGeometry(r, 8, 6), material, x, y, z);
    bubble.userData.baseY = y;
    return bubble;
  });
}

function makeIdle({ hair, fin, halo, bubbles }) {
  return (t) => {
    hair.rotation.z = Math.sin(t * IDLE.sway) * IDLE.swayAmp;
    hair.rotation.x = Math.sin(t * IDLE.sway * 0.6 + 1) * IDLE.swayAmp * 0.5;
    fin.rotation.y = Math.sin(t * IDLE.fin) * IDLE.finAmp;
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    halo.scale.set(ORB.halo * pulse, ORB.halo * pulse, 1);
    bubbles.forEach((bubble, i) => {
      bubble.position.y = bubble.userData.baseY + ((t * BUBBLE.rise + i * 0.37) % 1) * BUBBLE.range - BUBBLE.range / 2;
    });
  };
}

export function buildAbyssSiren(body, flashMeshes) {
  const fin = buildTorso(body, flashMeshes);
  const hair = buildHead(body, flashMeshes);
  const bubbles = buildBubbles(body);
  const right = buildArm(body, flashMeshes, -1);
  const left = buildArm(body, flashMeshes, 1);
  const halo = buildOrb(right.arm, right.bubble);
  return { leftArm: left.arm, rightArm: right.arm, headHeight: HEAD_HEIGHT, radius: RADIUS, armRaise: ARM_RAISE, idle: makeIdle({ hair, fin, halo, bubbles }) };
}
