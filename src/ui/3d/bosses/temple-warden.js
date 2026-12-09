// Temple Warden (stage 5-1): a winged guardian carved from white marble. A long robe flares from a floating plinth,
// gold bands at the waist, neck and shoulders, a crested helm with golden eyes, marble wings folded behind and a
// greatsword in the right fist. Gold light seeps from cracks in the chest and robe. The head turns, the wings
// breathe and the glow pulses in `idle(t)`.
import { Group, SphereGeometry } from '../vendor/three-slim.js';
import { blob, coneAlong, eye, glowSprite, jitter, lathe, membrane, vertexMesh } from '../model-kit.js';
import { SKY_COLORS as C, ringPart } from './sky-temple-parts.js';
import { WING, buildArm, buildWing } from './temple-warden-parts.js';

// Measured top of the model at rest (the sword tip and the helm crest); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.6;
const RADIUS = 2.1;
const SEED = { plinth: 5, robe: 7, torso: 9, head: 11, plate: 13 };

const PLINTH_PROFILE = [[0.001, 0], [1.7, 0], [1.7, 0.2], [1.45, 0.32], [1.4, 0.55], [0.001, 0.55]];
const ROBE_PROFILE = [[1.2, 0.55], [1.15, 1.0], [0.95, 1.6], [0.7, 2.1], [0.55, 2.35]];
const HEAD_PIVOT = [0, 3.7, 0.08];
const HELM_PROFILE = [[0.3, -0.18], [0.4, 0.0], [0.4, 0.28], [0.3, 0.46], [0.12, 0.56], [0.001, 0.58]];
const VISOR = { y: 0.04, z: 0.34, eyeX: 0.15, eyeR: 0.07, halo: 0.5 };
const CREST = [[0, 0.4], [0.06, 0.55], [0.05, 0.72], [-0.1, 0.66], [-0.2, 0.52], [-0.28, 0.4]];
const CREST_DEPTH = 0.07;
const CRACKS = [[0.2, 2.9, 0.62, 0.5], [-0.28, 2.55, 0.62, -0.4], [0.5, 1.7, 0.84, 0.2], [-0.55, 1.35, 0.98, -0.3]];
const IDLE = { turn: 0.55, turnAmp: 0.18, flex: 0.8, flexAmp: 0.04, pulse: 1.6, pulseAmp: 0.1 };
const CHEST_GLOW = { y: 2.85, z: 0.7, size: 1.1 };
const GLOW_EMISSIVE = 0.9;

const GOLD_LOOK = { roughness: 0.3, metalness: 0.6, flat: false, emissive: C.goldDeep, emissiveIntensity: 0.35 };

function bodyParts() {
  const torso = { geo: blob(0.72, 0.8, { rings: 10, segs: 18, seed: SEED.torso }), y: 2.85, color: C.marble };
  const plate = { geo: blob(0.6, 0.5, { rings: 8, segs: 16, seed: SEED.plate }), y: 2.95, z: 0.28, color: C.marbleShade };
  const pauldron = (side) => ({ geo: blob(0.5, 0.36, { rings: 8, segs: 14, seed: SEED.torso + side }), x: side * 1.0, y: 3.45, z: 0.02, rz: side * 0.3, color: C.marbleShade });
  return [
    { geo: jitter(lathe(PLINTH_PROFILE, 22), 0.02, SEED.plinth), color: C.marbleDeep },
    { geo: jitter(lathe(ROBE_PROFILE, 28), 0.02, SEED.robe), color: C.marble },
    torso, plate, pauldron(-1), pauldron(1),
  ];
}

function goldParts() {
  return [
    ringPart(0.62, 2.28, C.gold, 0.08), ringPart(0.5, 3.42, C.gold, 0.07), ringPart(1.18, 0.75, C.gold, 0.06),
    ringPart(0.42, 3.75, C.gold, 0.05, 0, 0.08),
    ringPart(0.4, 3.52, C.gold, 0.05, -1.0, 0.02), ringPart(0.4, 3.52, C.gold, 0.05, 1.0, 0.02),
  ];
}

function crackParts() {
  return CRACKS.map(([x, y, z, tilt]) => coneAlong([x, y, z], [Math.sin(tilt), 1, 0.15], 0.5, 0.045, 4, C.glow));
}

function buildHead(body, flash) {
  const head = new Group();
  head.position.set(...HEAD_PIVOT);
  const helm = [
    { geo: jitter(lathe(HELM_PROFILE, 20), 0.015, SEED.head), color: C.marble },
    { geo: new SphereGeometry(0.3, 14, 10), y: -0.08, z: 0.04, sy: 1.1, color: C.marbleShade },
    { geo: membrane(CREST, CREST_DEPTH), x: 0, y: 0.18, z: -CREST_DEPTH / 2, color: C.gold },
    ringPart(0.4, 0.14, C.gold, 0.04),
  ];
  vertexMesh(head, helm, { baseColor: C.marble, flat: true, roughness: 0.6, metalness: 0.1 }, flash);
  for (const side of [-1, 1]) {
    eye(head, { x: side * VISOR.eyeX, y: VISOR.y, z: VISOR.z, radius: VISOR.eyeR, iris: C.glow, glow: 1.8 });
    const halo = glowSprite(C.glow, VISOR.halo);
    halo.position.set(side * VISOR.eyeX, VISOR.y, VISOR.z + 0.1);
    head.add(halo);
  }
  body.add(head);
  return head;
}

// Pure function of t: the head sweeps, the wings breathe, the chest glow pulses. The battle loop owns body and arms.
function makeIdle({ head, wings, glow, halos }) {
  return (t) => {
    head.rotation.y = Math.sin(t * IDLE.turn) * IDLE.turnAmp;
    wings.forEach((wing, i) => {
      const side = i === 0 ? -1 : 1;
      wing.rotation.y = side * (WING.sweep + Math.sin(t * IDLE.flex) * IDLE.flexAmp);
    });
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    glow.scale.set(CHEST_GLOW.size * pulse, CHEST_GLOW.size * pulse, 1);
    halos.forEach((h) => h.scale.set(VISOR.halo * pulse, VISOR.halo * pulse, 1));
  };
}

export function buildTempleWarden(body, flashMeshes) {
  const stone = vertexMesh(body, bodyParts(), { baseColor: C.marble, flat: true, roughness: 0.65, metalness: 0.08, emissive: C.marbleDeep, emissiveIntensity: 0.12 }, flashMeshes);
  stone.castShadow = true;
  vertexMesh(body, goldParts(), { baseColor: C.gold, ...GOLD_LOOK }, null).castShadow = false;
  const cracks = vertexMesh(body, crackParts(), { baseColor: C.glow, emissive: C.glow, emissiveIntensity: GLOW_EMISSIVE, roughness: 0.3, flat: true }, null);
  cracks.castShadow = false;
  const glow = glowSprite(C.glow, CHEST_GLOW.size);
  glow.position.set(0, CHEST_GLOW.y, CHEST_GLOW.z);
  body.add(glow);
  const head = buildHead(body, flashMeshes);
  const halos = head.children.filter((n) => n.userData.isGlow);
  const wings = [buildWing(body, flashMeshes, -1), buildWing(body, flashMeshes, 1)];
  const rightArm = buildArm(body, flashMeshes, -1);
  const leftArm = buildArm(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle({ head, wings, glow, halos }) };
}
