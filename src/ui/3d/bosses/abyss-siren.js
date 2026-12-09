// Abyss Siren (stage 6-2): a ranged siren rising from a coiled teal tail that ends in a coral-pink fin on the floor.
// Pale skin, long sea-green hair and a crown of coral. Her violet eyes glow; the right hand holds a bubble of
// jellyfish-blue light and a few small bubbles drift up beside her. Hair and fin sway, the bubble pulses and the small
// bubbles rise in `idle(t)`.
import { CylinderGeometry, Group, SphereGeometry } from '../vendor/three-slim.js';
import { addDetail, hideOnDeath, mat } from '../model-parts.js';
import { blob, coneAlong, eye, glowSprite, vertexMesh } from '../model-kit.js';
import { SEA_COLORS as C } from './sea-ruins-parts.js';
import { ORB, buildArm, buildFin, buildHair, tailParts } from './abyss-siren-parts.js';

// Measured top of the model at rest (the crown); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.5;
const RADIUS = 2.0;
const SEED = { torso: 101, head: 103 };

const HEAD = { y: 3.6, z: 0.06, rx: 0.32, ry: 0.37 };
const EYE = { x: 0.14, y: 0.02, z: 0.28, radius: 0.065, halo: 0.34 };
const CROWN = { count: 5, radius: 0.27, y: 3.95, length: 0.55 };
const BUBBLES = [[-1.1, 0.6, 0.5, 0.11], [1.2, 1.1, 0.7, 0.08], [-0.9, 1.9, 0.9, 0.09], [1.0, 2.6, 0.6, 0.12], [0.6, 3.4, 0.9, 0.07]];
const BUBBLE = { rise: 0.35, range: 1.4 };
const IDLE = { sway: 0.8, swayAmp: 0.06, fin: 1.1, finAmp: 0.18, pulse: 1.9, pulseAmp: 0.12 };

function bodyParts() {
  const shell = (side) => ({ geo: blob(0.2, 0.15, { rings: 6, segs: 10, seed: SEED.torso + side }), x: side * 0.2, y: 2.72, z: 0.3, sy: 1.1, color: C.coralPink });
  return [
    { geo: blob(0.5, 0.66, { rings: 9, segs: 16, seed: SEED.torso }), y: 2.62, color: C.skin },
    { geo: new CylinderGeometry(0.13, 0.17, 0.3, 8), y: 3.28, color: C.skinShade },
    shell(-1), shell(1),
    ...tailParts(),
  ];
}

function headParts() {
  const crown = Array.from({ length: CROWN.count }, (_, i) => {
    const angle = (-0.5 + i / (CROWN.count - 1)) * 2.2;
    return coneAlong([Math.sin(angle) * CROWN.radius, CROWN.y, -0.03 + Math.cos(angle) * 0.12], [Math.sin(angle) * 0.35, 1, 0], CROWN.length * (i % 2 === 0 ? 1 : 0.7), 0.065, 5, i % 2 === 0 ? C.coralPink : C.shellLight);
  });
  return [{ geo: blob(HEAD.rx, HEAD.ry, { rings: 8, segs: 14, seed: SEED.head }), color: C.skin }, ...crown.map((p) => ({ ...p, y: p.y - HEAD.y, z: p.z - HEAD.z }))];
}

function buildHead(body, flash) {
  const head = new Group();
  head.position.set(0, HEAD.y, HEAD.z);
  vertexMesh(head, headParts(), { baseColor: C.skin, flat: false, roughness: 0.5 }, flash);
  const halos = [];
  for (const side of [-1, 1]) {
    eye(head, { x: side * EYE.x, y: EYE.y, z: EYE.z, radius: EYE.radius, iris: C.violet, glow: 1.3 });
    const halo = hideOnDeath(glowSprite(C.violet, EYE.halo));
    halo.position.set(side * EYE.x, EYE.y, EYE.z + 0.08);
    head.add(halo);
    halos.push(halo);
  }
  body.add(head);
  return halos;
}

function buildBubbles(body) {
  const group = new Group();
  const material = mat(C.pearl, { emissive: C.jelly, emissiveIntensity: 0.35, roughness: 0.15, transparent: true, opacity: 0.55 });
  const bubbles = BUBBLES.map(([x, y, z, r]) => {
    const bubble = addDetail(group, new SphereGeometry(r, 10, 8), material, x, y, z);
    bubble.userData.baseY = y;
    return bubble;
  });
  body.add(group);
  return bubbles;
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
  vertexMesh(body, bodyParts(), { baseColor: C.teal, flat: false, roughness: 0.45, metalness: 0.1, emissive: C.tealDeep, emissiveIntensity: 0.15 }, flashMeshes);
  const fin = buildFin(body, flashMeshes);
  buildHead(body, flashMeshes);
  const hair = buildHair(body, flashMeshes, [0, HEAD.y + 0.35, HEAD.z]);
  const bubbles = buildBubbles(body);
  const right = buildArm(body, flashMeshes, -1);
  const left = buildArm(body, flashMeshes, 1);
  return { leftArm: left.arm, rightArm: right.arm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle({ hair, fin, halo: right.halo, bubbles }) };
}
