// Fallen Angel (stage 5-3): a ranged angel hovering above the temple floor in a long flowing robe, a gold halo over
// loose hair and great feathered wings, an orb of light in her right hand and three crystals of light circling her.
// She has two looks: white wings and a gold halo, and, after `setPhase(2)` (the boss transformed), black wings with a
// dark-violet glow. The wings flap and the body bobs in `idle(t)`.
import { Group, SphereGeometry } from '../vendor/three-slim.js';
import { hideOnDeath, mat } from '../model-parts.js';
import { blob, eye, glowSprite, jitter, lathe, tube, vertexMesh } from '../model-kit.js';
import { SKY_COLORS as C, ringPart } from './sky-temple-parts.js';
import {
  PHASE_LOOK, buildArm, buildCrystals, buildWing, makePhaseSetter,
} from './fallen-angel-parts.js';

// The whole model is shrunk a little so the wing tips (its top) stay under the top HUD band, like the chapter 4
// casters. HEAD_HEIGHT is the measured top at rest after the shrink; the rig contract wants it within 0.15.
const MODEL_SCALE = 0.93;
const UNSCALED_TOP = 4.64;
const HEAD_HEIGHT = UNSCALED_TOP * MODEL_SCALE;
const RADIUS = 2.4;
const SEED = { robe: 61, head: 63, hair: 65 };

const ROBE_PROFILE = [[0.88, 1.0], [1.0, 1.12], [0.9, 1.55], [0.68, 2.05], [0.44, 2.5], [0.4, 2.8], [0.5, 3.1], [0.3, 3.4]];
const HEAD = { y: 3.75, z: 0.04, radius: 0.32 };
const EYE = { x: 0.13, y: 0.02, z: 0.28, radius: 0.06, halo: 0.34 };
const HAIR_TAIL = [[0, 3.95, -0.28], [0, 3.3, -0.55], [0, 2.6, -0.62], [0.05, 2.0, -0.55]];
const HALO = { radius: 0.44, y: 4.4, z: -0.05, tilt: 0.25 };
const HOVER_GLOW = { y: 0.8, size: 2.8 };
const IDLE = { bob: 1.4, bobAmp: 0.07, flap: 1.1, flapAmp: 0.07, pulse: 2.2, pulseAmp: 0.1 };

function robeParts() {
  return [{ geo: jitter(lathe(ROBE_PROFILE, 28), 0.02, SEED.robe), color: 0xffffff }];
}

function trimParts() {
  return [
    ringPart(0.96, 1.08, 0xffffff, 0.06), ringPart(0.46, 2.55, 0xffffff, 0.06), ringPart(0.34, 3.36, 0xffffff, 0.05),
    { ...ringPart(HALO.radius, HALO.y, 0xffffff, 0.045, 0, HALO.z), rx: Math.PI / 2 - HALO.tilt },
  ];
}

function hairParts() {
  const lock = (side) => ({ geo: tube([[side * 0.3, 3.85, 0.0], [side * 0.36, 3.5, -0.1], [side * 0.3, 3.1, -0.25]], 0.07, { tubular: 8, radial: 5, endScale: 0.3 }), color: 0xffffff });
  return [
    { geo: new SphereGeometry(HEAD.radius * 1.12, 14, 10), y: HEAD.y + 0.06, z: HEAD.z - 0.06, sy: 1.0, color: 0xffffff },
    { geo: tube(HAIR_TAIL, 0.2, { tubular: 14, radial: 8, endScale: 0.25 }), color: 0xffffff },
    lock(-1), lock(1),
  ];
}

// Returns the iris materials so the phase-2 look can recolour them with the rest.
function buildHead(inner, flash, sprites) {
  const irises = [];
  const head = new Group();
  head.position.set(0, HEAD.y, HEAD.z);
  vertexMesh(head, [{ geo: blob(HEAD.radius, HEAD.radius * 1.12, { rings: 8, segs: 14, seed: SEED.head }), color: 0xffe6d2 }], { baseColor: 0xffe6d2, flat: false, roughness: 0.5 }, flash);
  for (const side of [-1, 1]) {
    irises.push(eye(head, { x: side * EYE.x, y: EYE.y, z: EYE.z, radius: EYE.radius, iris: C.glow, glow: 1.2 }).userData.irisMaterial);
    const halo = hideOnDeath(glowSprite(C.glow, EYE.halo));
    halo.position.set(side * EYE.x, EYE.y, EYE.z + 0.08);
    head.add(halo);
    sprites.push(halo);
  }
  inner.add(head);
  return irises;
}

function lookMesh(parent, parts, flash, opts = {}) {
  return vertexMesh(parent, parts, { baseColor: 0xffffff, flat: false, roughness: 0.5, metalness: 0, ...opts }, flash);
}

function makeIdle({ inner, wings, sprites }) {
  return (t) => {
    inner.position.y = Math.sin(t * IDLE.bob) * IDLE.bobAmp;
    wings.forEach((wing, i) => {
      const side = i === 0 ? -1 : 1;
      wing.rotation.z = side * Math.sin(t * IDLE.flap) * IDLE.flapAmp;
    });
    const pulse = 1 + Math.sin(t * IDLE.pulse) * IDLE.pulseAmp;
    sprites.forEach((sprite) => {
      const size = sprite.userData.baseSize;
      sprite.scale.set(size * pulse, size * pulse, 1);
    });
  };
}

// Arms hang off `body` (the battle loop rotates them), so they are shrunk and moved in by hand.
function shrinkArm(arm) {
  arm.position.multiplyScalar(MODEL_SCALE);
  arm.scale.setScalar(MODEL_SCALE);
}

export function buildFallenAngel(body, flashMeshes, orbitals) {
  const inner = new Group();
  inner.scale.setScalar(MODEL_SCALE);
  body.add(inner);
  const sprites = [];
  const robe = lookMesh(inner, robeParts(), flashMeshes);
  const trim = lookMesh(inner, trimParts(), null, { metalness: 0.5, roughness: 0.3 });
  const hair = lookMesh(inner, hairParts(), null);
  trim.castShadow = false;
  hair.castShadow = false;
  const irises = buildHead(inner, flashMeshes, sprites);
  const glow = hideOnDeath(glowSprite(C.glow, HOVER_GLOW.size));
  glow.position.y = HOVER_GLOW.y;
  inner.add(glow);
  sprites.push(glow);
  const wingParts = [buildWing(inner, flashMeshes, -1), buildWing(inner, flashMeshes, 1)];
  const orbMaterial = mat(C.glow, { emissive: C.glow, emissiveIntensity: PHASE_LOOK[1].orb.intensity, roughness: 0.2, flat: false });
  const right = buildArm(body, flashMeshes, -1, orbMaterial, sprites);
  const left = buildArm(body, flashMeshes, 1, orbMaterial, sprites);
  shrinkArm(right.arm);
  shrinkArm(left.arm);
  const crystalMaterial = buildCrystals(body, orbitals, sprites);
  sprites.forEach((sprite) => { sprite.userData.baseSize = sprite.scale.x; });
  const setPhase = makePhaseSetter({
    wingMeshes: wingParts.map((w) => w.mesh), robes: [robe, right.sleeve, left.sleeve], trim, hair, orbMaterials: [orbMaterial, crystalMaterial], irises, sprites,
  });
  setPhase(1);
  return {
    leftArm: left.arm,
    rightArm: right.arm,
    headHeight: HEAD_HEIGHT,
    radius: RADIUS,
    setPhase,
    idle: makeIdle({ inner, wings: wingParts.map((w) => w.wing), sprites }),
  };
}
