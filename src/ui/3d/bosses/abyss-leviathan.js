// Abyss Leviathan (stage 6-3): the great beast of the sunken ruins. A dome of deep-blue scale rises from the floor with a
// broad head, bone spines down its back, coral growing on its flanks and two heavy tentacle arms. A hinged jaw of white
// teeth hangs open under two glowing golden eyes, and an anglerfish lure of jellyfish-blue light arches over its head.
// The jaw swings, the lure sways and the flank lights and eyes pulse in `idle(t)`.
import { addDetail, hideOnDeath, mat } from '../model-parts.js';
import { SphereGeometry } from '../vendor/three-slim.js';
import { eye, glowSprite, vertexMesh } from '../model-kit.js';
import { SEA_COLORS as C, haloAt } from './sea-ruins-parts.js';
import { LURE, SPOT_EMISSIVE, bodyParts, buildJaw, buildLure, buildTentacle, spotParts } from './abyss-leviathan-parts.js';

// Measured top of the model at rest (the lure bulb); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.8;
const RADIUS = 3.1;
const EYES = { x: 0.9, y: 2.9, z: 2.45, radius: 0.3, halo: 1.0 };
const IDLE = { jaw: 0.9, jawAmp: 0.06, lure: 0.8, lureAmp: 0.14, pulse: 1.5, pulseAmp: 0.12, spots: 1.1 };
const SPOT_HALO = { size: 2.6, at: [0, 1.7, 1.0] };

function buildEyes(body) {
  const halos = [];
  for (const side of [-1, 1]) {
    eye(body, { x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: C.eyeGold, glow: 1.3 });
    const halo = hideOnDeath(glowSprite(C.eyeGold, EYES.halo));
    halo.position.set(side * EYES.x, EYES.y, EYES.z + 0.2);
    body.add(halo);
    halos.push(halo);
  }
  return halos;
}

function makeIdle({ jaw, lure, lureHalo, eyeHalos, flankHalo }) {
  return (t) => {
    jaw.rotation.x = Math.sin(t * IDLE.jaw) * IDLE.jawAmp + IDLE.jawAmp;
    lure.rotation.z = Math.sin(t * IDLE.lure) * IDLE.lureAmp;
    lure.rotation.x = Math.sin(t * IDLE.lure * 0.7 + 1) * IDLE.lureAmp * 0.5;
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    lureHalo.scale.set(LURE.halo * pulse, LURE.halo * pulse, 1);
    eyeHalos.forEach((h) => h.scale.set(EYES.halo * pulse, EYES.halo * pulse, 1));
    const flank = 1 + Math.sin(t * IDLE.spots) * IDLE.pulseAmp;
    flankHalo.scale.set(SPOT_HALO.size * flank, SPOT_HALO.size * flank, 1);
  };
}

export function buildAbyssLeviathan(body, flashMeshes) {
  vertexMesh(body, bodyParts(), { baseColor: C.scale, flat: true, roughness: 0.45, metalness: 0.1, emissive: C.scaleDeep, emissiveIntensity: 0.15 }, flashMeshes);
  const spots = vertexMesh(body, spotParts(), { baseColor: C.jelly, emissive: C.jelly, emissiveIntensity: SPOT_EMISSIVE, roughness: 0.3, flat: true }, null);
  spots.castShadow = false;
  const flankHalo = haloAt(body, C.jelly, SPOT_HALO.size, SPOT_HALO.at);
  const eyeHalos = buildEyes(body);
  const jaw = buildJaw(body, flashMeshes);
  const { lure, halo: lureHalo } = buildLure(body, flashMeshes);
  const rightArm = buildTentacle(body, flashMeshes, -1);
  const leftArm = buildTentacle(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle({ jaw, lure, lureHalo, eyeHalos, flankHalo }) };
}
