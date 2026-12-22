// Abyss Leviathan (stage 6-3): the great beast of the deep, rising out of the sand with its body sinking back into it. A
// broad anglerfish skull with a heavy scarred brow juts over a bowl of a lower jaw full of long uneven teeth, and golden
// eyes under half-closed lids look down at the party. A torn fin runs down its back, tentacle arms with suckers reach
// forward, rows of cold light mark its flanks and a lure of jellyfish-blue light arches over its head. The jaw opens and
// closes, the lure sways and the flank glow pulses in `idle(t)`.
import { lidEye } from '../eyes.js';
import { vertexMesh } from '../model-kit.js';
import { SEA_COLORS as C, haloAt } from './sea-ruins-parts.js';
import {
  BEAST, FIN_SHEET, HIDE, LURE, WET, buildJaw, buildLure, buildTentacle, crustParts, finParts, gillParts, skullParts, spotParts, throatParts, trunkParts, upperMouthParts,
} from './abyss-leviathan-parts.js';

// Measured top of the model at rest (the arch of the lure); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.72;
const RADIUS = 3.1;
const STRIKE_DIP = 0.1; // the tentacles rest just above the sand: a full downswing would go through it
const EYES = { x: 0.88, y: 3.02, z: 2.02, radius: 0.36, lidDrop: 0.34, tilt: 0.34, pitch: 0.34, yaw: 0.16, glow: 0.55 };
const SPOT_EMISSIVE = 1.2;
const FLANK_HALO = { size: 1.5, at: [2.0, 2.1, -1.0] };
const IDLE = { jaw: 0.9, jawAmp: 0.07, lure: 0.8, lureAmp: 0.12, pulse: 1.5, pulseAmp: 0.12, spots: 1.1 };

function buildEyes(body) {
  for (const side of [-1, 1]) {
    lidEye(body, {
      x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: C.eyeGold, lid: BEAST.back, lidDrop: EYES.lidDrop, tilt: -side * EYES.tilt, pitch: EYES.pitch, yaw: side * EYES.yaw, glow: EYES.glow,
    });
  }
}

function buildBody(body, flash) {
  vertexMesh(body, [...trunkParts(), ...skullParts()], HIDE, flash);
  vertexMesh(body, [...throatParts(), ...gillParts()], { baseColor: BEAST.belly, roughness: 0.6, metalness: 0 }, flash);
  vertexMesh(body, upperMouthParts(), WET, flash);
  const { sheets, rays } = finParts();
  vertexMesh(body, sheets, FIN_SHEET, null).castShadow = false;
  vertexMesh(body, rays, { baseColor: BEAST.bone, roughness: 0.6, metalness: 0 }, flash);
  vertexMesh(body, crustParts(), { baseColor: BEAST.bone, roughness: 0.95, metalness: 0, flat: true }, flash).castShadow = false;
  vertexMesh(body, spotParts(), { baseColor: C.jelly, emissive: C.jelly, emissiveIntensity: SPOT_EMISSIVE, roughness: 0.3 }, null).castShadow = false;
}

function makeIdle({ jaw, lure, lureHalo, flankHalos }) {
  return (t) => {
    jaw.rotation.x = (0.5 + 0.5 * Math.sin(t * IDLE.jaw)) * 2 * IDLE.jawAmp;
    lure.rotation.z = Math.sin(t * IDLE.lure) * IDLE.lureAmp;
    lure.rotation.x = Math.sin(t * IDLE.lure * 0.7 + 1) * IDLE.lureAmp * 0.5;
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    lureHalo.scale.set(LURE.halo * pulse, LURE.halo * pulse, 1);
    const flank = FLANK_HALO.size * (1 + Math.sin(t * IDLE.spots) * IDLE.pulseAmp);
    flankHalos.forEach((halo) => halo.scale.set(flank, flank, 1));
  };
}

export function buildAbyssLeviathan(body, flashMeshes) {
  buildBody(body, flashMeshes);
  buildEyes(body);
  const [hx, hy, hz] = FLANK_HALO.at;
  const flankHalos = [-1, 1].map((side) => haloAt(body, C.jelly, FLANK_HALO.size, [side * hx, hy, hz]));
  const jaw = buildJaw(body, flashMeshes);
  const { lure, halo: lureHalo } = buildLure(body, flashMeshes);
  const rightArm = buildTentacle(body, flashMeshes, -1);
  const leftArm = buildTentacle(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, idle: makeIdle({ jaw, lure, lureHalo, flankHalos }) };
}
