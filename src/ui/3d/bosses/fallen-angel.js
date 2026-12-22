// Fallen Angel (stage 5-3): a small, proud, big-headed angel hovering above the temple floor in a bell-shaped robe, with long
// hair, golden eyes, a cracked halo and great feathered wings, an orb of light in her right hand and three crystals of light
// circling her. She has two looks: white wings and a gold halo, and, after `setPhase(2)` (the boss transformed), black
// wings with a dark-violet glow. The wings flap and the body bobs in `idle(t)`.
import { hideOnDeath, mat } from '../model-parts.js';
import { glowSprite, vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { SKY_COLORS as C } from './sky-temple-parts.js';
import { pivotAt } from './sea-ruins-parts.js';
import {
  EYES, PHASE_LOOK, SKIN, buildArm, buildCrystals, buildWing, browParts, faceParts, hairParts, makePhaseSetter, robeParts, trimParts,
} from './fallen-angel-parts.js';

// Measured top at rest (the halo). It must stay under the top HUD band, like the chapter 4 casters (4.35).
const HEAD_HEIGHT = 4.12;
const RADIUS = 2.4;
const ARM_RAISE = 0.45; // in full the orb would end up behind her head
const EYE_RING = 0x8a6480; // tints the ring round the iris; the iris itself takes the glow of the phase
const HOVER_GLOW = { y: 0.55, size: 2.4 };
const FACE_LIGHT = 0.22; // her hair shades the face
const IDLE = { bob: 1.4, bobAmp: 0.06, flap: 1.1, flapAmp: 0.08, pulse: 2.2, pulseAmp: 0.1 };

// Returns the iris materials so the phase-2 look can recolour them with the rest.
function buildEyes(inner) {
  return [-1, 1].map((side) => cuteEye(inner, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: EYE_RING, lid: SKIN.lash, lidDrop: 0.17, tilt: -side * 0.18, glow: 0.35, pitch: 0.06, yaw: side * 0.16,
  }).userData.irisMaterial);
}

const lookMesh = (parent, parts, flash, opts = {}) => vertexMesh(parent, parts, { baseColor: 0xffffff, roughness: 0.6, metalness: 0, ...opts }, flash);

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

export function buildFallenAngel(body, flashMeshes, orbitals) {
  const inner = pivotAt(body, [0, 0, 0]);
  const sprites = [];
  const robe = lookMesh(inner, robeParts(), flashMeshes, { roughness: 0.75, detail: 'skin' });
  const trim = lookMesh(inner, trimParts(), null, { metalness: 0.5, roughness: 0.3 });
  const hair = lookMesh(inner, hairParts(), flashMeshes, { roughness: 0.45 });
  hair.userData.part = 'hair';
  trim.castShadow = false;
  vertexMesh(inner, faceParts(), { baseColor: SKIN.base, roughness: 0.5, metalness: 0, emissive: SKIN.base, emissiveIntensity: FACE_LIGHT }, flashMeshes);
  vertexMesh(inner, browParts(), { baseColor: SKIN.lash, roughness: 0.6, metalness: 0 }, flashMeshes).castShadow = false;
  const irises = buildEyes(inner);
  const glow = hideOnDeath(glowSprite(C.glow, HOVER_GLOW.size));
  glow.position.y = HOVER_GLOW.y;
  inner.add(glow);
  sprites.push(glow);
  const wings = [buildWing(inner, flashMeshes, -1), buildWing(inner, flashMeshes, 1)];
  const orbMaterial = mat(C.glow, { emissive: C.glow, emissiveIntensity: PHASE_LOOK[1].orb.intensity, roughness: 0.2, flat: false });
  const right = buildArm(body, flashMeshes, -1, orbMaterial, sprites);
  const left = buildArm(body, flashMeshes, 1, orbMaterial, sprites);
  const crystalMaterial = buildCrystals(body, orbitals, sprites);
  sprites.forEach((sprite) => { sprite.userData.baseSize = sprite.scale.x; });
  const setPhase = makePhaseSetter({
    wingMeshes: wings.map((w) => w.mesh), robes: [robe, right.sleeve, left.sleeve], trim, hair, orbMaterials: [orbMaterial, crystalMaterial], irises, sprites,
  });
  setPhase(1);
  return {
    leftArm: left.arm, rightArm: right.arm, headHeight: HEAD_HEIGHT, radius: RADIUS, armRaise: ARM_RAISE, setPhase, idle: makeIdle({ inner, wings: wings.map((w) => w.wing), sprites }),
  };
}
