// Storm Hawk Knight (stage 5-2): an armoured knight in a storm-blue cape riding a great hawk that grips a floating
// marble perch. The hawk spreads brown wings, its tail fans out and its hooked beak and amber eyes face forward;
// the knight carries a lance in the right hand and a round shield on the left. Pale ribbons of wind circle them.
// The hawk's head turns, the wings flex and the wind turns in `idle(t)`.
import { Group, SphereGeometry } from '../vendor/three-slim.js';
import { blob, coneAlong, glowSprite, jitter, lathe, membrane, tube, vertexMesh } from '../model-kit.js';
import { SKY_COLORS as C, ringPart } from './sky-temple-parts.js';
import { WING, buildHawkHead, buildHawkWing, buildWind, hawkBodyParts } from './storm-hawk-knight-parts.js';

// Measured top of the model at rest (the helm plume); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.6;
const RADIUS = 2.4;
const SEED = { torso: 31, pauldron: 33, helm: 35, shield: 37, arm: 39 };

const TORSO = { y: 3.0, z: -0.35 };
const HELM_PROFILE = [[0.3, -0.2], [0.4, 0.0], [0.4, 0.28], [0.3, 0.48], [0.12, 0.58], [0.001, 0.6]];
const HELM_PIVOT = [0, 3.7, -0.3];
const SLIT = { y: 0.04, z: 0.37, halo: 0.45 };
const PLUME = [[0, 0.5], [0.06, 0.62], [0.05, 0.8], [-0.12, 0.72], [-0.24, 0.58], [-0.3, 0.45]];
const SHOULDER = { x: 0.75, y: 3.3, z: -0.3 };
const CAPE = [[-0.45, 0], [0.45, 0], [0.6, -1.2], [0.3, -1.45], [0, -1.2], [-0.3, -1.45], [-0.6, -1.2]];
const LANCE = { length: 3.2, radius: 0.12, lean: 0.3 };
const SHIELD = { x: 0.2, y: -0.9, z: 0.6, radius: 0.48 };
const IDLE = { turn: 0.7, turnAmp: 0.2, flex: 0.9, flexAmp: 0.06, wind: 0.5, pulse: 1.8, pulseAmp: 0.1 };

function knightParts() {
  const pauldron = (side) => ({ geo: blob(0.42, 0.3, { rings: 8, segs: 14, seed: SEED.pauldron + side }), x: side * SHOULDER.x, y: SHOULDER.y, z: SHOULDER.z, rz: side * 0.3, color: C.steel });
  return [
    { geo: blob(0.55, 0.65, { rings: 9, segs: 16, seed: SEED.torso }), y: TORSO.y, z: TORSO.z, color: C.steel },
    { geo: blob(0.45, 0.4, { rings: 7, segs: 14, seed: SEED.torso + 1 }), y: TORSO.y + 0.1, z: TORSO.z + 0.22, color: C.steelDark },
    pauldron(-1), pauldron(1),
    ringPart(0.45, 2.8, C.gold, 0.06, 0, TORSO.z), ringPart(0.4, 3.5, C.gold, 0.05, 0, TORSO.z),
    { geo: membrane(CAPE, 0.05), y: 3.55, z: TORSO.z - 0.5, rx: 0.12, color: C.storm },
  ];
}

function buildHelm(body, flash) {
  const helm = new Group();
  helm.position.set(...HELM_PIVOT);
  const parts = [
    { geo: jitter(lathe(HELM_PROFILE, 18), 0.015, SEED.helm), color: C.steel },
    { geo: new SphereGeometry(0.3, 12, 8), y: -0.1, z: 0.04, sy: 1.1, color: C.steelDark },
    { geo: membrane(PLUME, 0.07), y: 0.1, z: -0.035, color: C.storm },
    ringPart(0.4, 0.12, C.gold, 0.04),
  ];
  vertexMesh(helm, parts, { baseColor: C.steel, flat: true, roughness: 0.4, metalness: 0.45 }, flash);
  const slit = glowSprite(C.glow, SLIT.halo);
  slit.position.set(0, SLIT.y, SLIT.z + 0.1);
  helm.add(slit);
  body.add(helm);
  return slit;
}

function buildKnightArm(body, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  const flip = ([x, y, z]) => [side * x, y, z];
  const path = [[0, 0, 0], [0.15, -0.5, 0.2], [0.1, -0.95, 0.55]].map(flip);
  const hand = path[2];
  const parts = [
    { geo: tube(path, 0.2, { tubular: 12, radial: 8, endScale: 0.9 }), color: C.steel },
    { geo: blob(0.3, 0.24, { rings: 6, segs: 10, seed: SEED.arm + side }), y: 0.03, color: C.steelDark },
    { geo: blob(0.24, 0.22, { rings: 6, segs: 10, seed: SEED.arm + 3 }), x: hand[0], y: hand[1], z: hand[2] + 0.03, color: C.steelDark },
  ];
  if (side < 0) {
    const lance = coneAlong([hand[0], hand[1] - 0.2, hand[2] - 0.5], [0, LANCE.lean, 1], LANCE.length, LANCE.radius, 5, C.marbleShade);
    parts.push(lance, ringPart(0.14, hand[1], C.gold, 0.04, hand[0], hand[2]));
  } else {
    parts.push({ geo: new SphereGeometry(SHIELD.radius, 14, 10), x: hand[0] + SHIELD.x, y: hand[1] + SHIELD.y + 0.7, z: hand[2] + SHIELD.z - 0.45, sz: 0.28, color: C.storm });
    parts.push(ringPart(SHIELD.radius * 0.95, hand[1] + SHIELD.y + 0.7, C.gold, 0.04, hand[0] + SHIELD.x, hand[2] + SHIELD.z - 0.35));
  }
  vertexMesh(arm, parts, { baseColor: C.steel, flat: true, roughness: 0.45, metalness: 0.35 }, flash);
  body.add(arm);
  return arm;
}

function makeIdle({ head, wings, wind, slit }) {
  return (t) => {
    head.rotation.y = Math.sin(t * IDLE.turn) * IDLE.turnAmp;
    wings.forEach((wing, i) => {
      const side = i === 0 ? -1 : 1;
      wing.rotation.y = side * (WING.sweep + Math.sin(t * IDLE.flex) * IDLE.flexAmp);
      wing.rotation.z = side * Math.sin(t * IDLE.flex + 1) * IDLE.flexAmp;
    });
    wind.rotation.y = t * IDLE.wind;
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    slit.scale.set(SLIT.halo * pulse, SLIT.halo * pulse, 1);
  };
}

export function buildStormHawkKnight(body, flashMeshes) {
  vertexMesh(body, hawkBodyParts(), { baseColor: C.hawk, flat: true, roughness: 0.8, metalness: 0 }, flashMeshes);
  const head = buildHawkHead(body, flashMeshes);
  vertexMesh(body, knightParts(), { baseColor: C.steel, flat: true, roughness: 0.45, metalness: 0.35 }, flashMeshes);
  const slit = buildHelm(body, flashMeshes);
  const wings = [buildHawkWing(body, flashMeshes, -1), buildHawkWing(body, flashMeshes, 1)];
  const wind = buildWind(body);
  const rightArm = buildKnightArm(body, flashMeshes, -1);
  const leftArm = buildKnightArm(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle({ head, wings, wind, slit }) };
}
