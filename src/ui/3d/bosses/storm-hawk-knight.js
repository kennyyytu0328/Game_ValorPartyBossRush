// Storm Hawk Knight (stage 5-2): a fat, fluffy, frowning hawk with a tiny knight on its back. The hawk has huge amber eyes,
// a cream chest and spread brown wings; the knight wears a bucket helmet with a big blue plume, a cape, a striped lance and
// a round shield, and its arms are the rig's arms. Pale ribbons of wind circle them. The hawk's head turns, the wings flex,
// the knight's helmet looks about and the wind turns in `idle(t)`.
import { vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { pivotAt } from './sea-ruins-parts.js';
import {
  EYES, HAWK, HEAD_PIVOT, HELM_PIVOT, WING, beakParts, buildHawkWing, buildKnightArm, buildWind, capePart, footParts, hawkBodyParts, hawkHeadParts, helmParts, knightParts,
} from './storm-hawk-knight-parts.js';

// Measured top of the model at rest (the helmet's plume); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.71;
const RADIUS = 2.4;
const STRIKE_DIP = 0.2; // the lance would dip into the hawk's head
const ARM_RAISE = 0.5;
const IDLE = { turn: 0.7, turnAmp: 0.16, look: 0.45, lookAmp: 0.3, flex: 0.9, flexAmp: 0.07, wind: 0.5 };
const PLUMAGE = { baseColor: HAWK.coat, roughness: 0.85, metalness: 0, detail: 'skin', bump: 0.05 };
const ARMOUR = { baseColor: HAWK.steel, roughness: 0.32, metalness: 0.4 };

function buildHawkHead(body, flash) {
  const head = pivotAt(body, HEAD_PIVOT);
  head.userData.part = 'head';
  vertexMesh(head, hawkHeadParts(), PLUMAGE, flash);
  vertexMesh(head, beakParts(), { baseColor: HAWK.beak, roughness: 0.35, metalness: 0 }, flash);
  [-1, 1].forEach((side) => cuteEye(head, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: HAWK.iris, lid: HAWK.dark, lidDrop: 0.2, tilt: -side * 0.32, glow: 0.3, pitch: 0.06, yaw: side * 0.2,
  }));
  return head;
}

function makeIdle({ head, helm, wings, wind }) {
  return (t) => {
    head.rotation.y = Math.sin(t * IDLE.turn) * IDLE.turnAmp;
    helm.rotation.y = Math.sin(t * IDLE.look + 1) * IDLE.lookAmp;
    wings.forEach((wing, i) => {
      const side = i ? 1 : -1;
      wing.rotation.y = side * (WING.sweep + Math.sin(t * IDLE.flex) * IDLE.flexAmp);
      wing.rotation.z = side * Math.sin(t * IDLE.flex + 1) * IDLE.flexAmp;
    });
    wind.rotation.y = t * IDLE.wind;
  };
}

export function buildStormHawkKnight(body, flashMeshes) {
  vertexMesh(body, hawkBodyParts(), PLUMAGE, flashMeshes).userData.part = 'hawk';
  vertexMesh(body, footParts(), { baseColor: HAWK.foot, roughness: 0.45, metalness: 0 }, flashMeshes);
  const head = buildHawkHead(body, flashMeshes);
  vertexMesh(body, knightParts(), ARMOUR, flashMeshes).userData.part = 'knight';
  vertexMesh(body, [capePart()], { baseColor: HAWK.blue, roughness: 0.85, metalness: 0 }, flashMeshes);
  const helm = pivotAt(body, HELM_PIVOT);
  vertexMesh(helm, helmParts(), ARMOUR, flashMeshes);
  const wings = [buildHawkWing(body, flashMeshes, -1), buildHawkWing(body, flashMeshes, 1)];
  const wind = buildWind(body);
  const rightArm = buildKnightArm(body, flashMeshes, -1);
  const leftArm = buildKnightArm(body, flashMeshes, 1);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, idle: makeIdle({ head, helm, wings, wind }) };
}
