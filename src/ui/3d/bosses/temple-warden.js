// Temple Warden (stage 5-1): a stout, solemn marble guardian with a huge crested helmet, sky-blue eyes under a frowning gold
// brow, a gold sun on its chest, little marble wings and a greatsword as tall as itself. The head turns, the wings
// breathe and the chest glow pulses in `idle(t)`.
import { DoubleSide } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { SKY_COLORS as C } from './sky-temple-parts.js';
import { haloAt, pivotAt } from './sea-ruins-parts.js';
import {
  EYES, HEAD_PIVOT, STONE, WING, bodyParts, buildArm, buildWing, clothParts, crestPart, goldParts, headParts, helmGoldParts,
} from './temple-warden-parts.js';

// Measured top of the model at rest (the crest); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.5;
const RADIUS = 2.2;
const STRIKE_DIP = 0.75;
const ARM_RAISE = 0.5; // the sword is lifted beside the head: in full it would point at the floor behind
const CHEST_GLOW = { size: 1.0, at: [0, 1.72, 1.0] };
const FACE_LIGHT = 0.16; // the helmet shades the face
const IDLE = { turn: 0.55, turnAmp: 0.16, flex: 0.8, flexAmp: 0.05, pulse: 1.6, pulseAmp: 0.12 };
const GOLD = { baseColor: STONE.gold, roughness: 0.28, metalness: 0.45, emissive: C.goldDeep, emissiveIntensity: 0.25 };
const MARBLE = { baseColor: STONE.light, roughness: 0.55, metalness: 0.05, detail: 'skin', bump: 0.03 };

function buildHead(body, flash) {
  const head = pivotAt(body, HEAD_PIVOT);
  vertexMesh(head, headParts(), { ...MARBLE, emissive: STONE.light, emissiveIntensity: FACE_LIGHT }, flash);
  vertexMesh(head, helmGoldParts(), GOLD, flash);
  vertexMesh(head, [crestPart()], { baseColor: STONE.blue, roughness: 0.8, metalness: 0, side: DoubleSide }, flash);
  [-1, 1].forEach((side) => cuteEye(head, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: STONE.iris, lid: STONE.mid, lidDrop: 0.2, tilt: -side * 0.2, glow: 0.35, pitch: 0.08, yaw: side * 0.14,
  }));
  return head;
}

function makeIdle({ head, wings, glow }) {
  return (t) => {
    head.rotation.y = Math.sin(t * IDLE.turn) * IDLE.turnAmp;
    wings.forEach((wing, i) => { wing.rotation.y = (i ? 1 : -1) * (WING.sweep + Math.sin(t * IDLE.flex) * IDLE.flexAmp); });
    const pulse = CHEST_GLOW.size * (1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp);
    glow.scale.set(pulse, pulse, 1);
  };
}

export function buildTempleWarden(body, flashMeshes) {
  vertexMesh(body, bodyParts(), MARBLE, flashMeshes);
  vertexMesh(body, goldParts(), GOLD, flashMeshes);
  vertexMesh(body, clothParts(), { baseColor: STONE.blue, roughness: 0.85, metalness: 0 }, flashMeshes);
  const glow = haloAt(body, C.glow, CHEST_GLOW.size, CHEST_GLOW.at);
  const head = buildHead(body, flashMeshes);
  const wings = [buildWing(body, flashMeshes, -1), buildWing(body, flashMeshes, 1)];
  const rightArm = buildArm(body, flashMeshes, -1);
  const leftArm = buildArm(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle: makeIdle({ head, wings, glow }) };
}
