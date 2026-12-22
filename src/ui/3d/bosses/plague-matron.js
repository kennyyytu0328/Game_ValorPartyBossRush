// Plague Matron (stage 7-3): a small, round, bad-tempered moth witch. A striped body on a skirt of leaves, a thick fluffy
// collar, a big head with plum hair, little antlers and feathery feelers, huge lime eyes and a crooked smile. Tattered
// wings with eyespots spread behind her and a censer on a chain circles her leaking green plague mist (an orbital). Sacs
// on her back are shut and dull. On Hard, `setPhase(2)` cracks them open and lights them, shows the bright slits, and the
// mist thickens; `setPhase(1)` puts it all back. In `idle(t)` she breathes, the wings stir and the sacs swell a little.
import { DoubleSide } from '../vendor/three-slim.js';
import { vertexMesh } from '../model-kit.js';
import { cuteEye } from '../eyes.js';
import { BOG_COLORS as C } from './bog-parts.js';
import { haloAt, pivotAt } from './sea-ruins-parts.js';
import {
  EYES, MIST_THICKEN, SAC_EMISSIVE, SAC_FROM, WING_PHASE, WING_ROOT, WING_SWEEP, WITCH, buildArm, buildCenser, buildCracks, buildSacs, crownParts, fluffParts, headParts, leafParts, torsoParts, wingParts,
} from './plague-matron-parts.js';
import { setLook } from './sky-temple-parts.js';

// Measured top of the model at rest (the antler tips); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.09;
const RADIUS = 2.4;
const BACK_HALO = { size: 3.2, at: [0, 1.7, -1.2] };
const STRIKE_DIP = 0.5;
const ARM_RAISE = 0.6; // a full swing would put her mittens into her face
const IDLE = { breathe: 1.2, breatheAmp: 0.018, flap: 0.8, flapAmp: 0.06, swell: 1.7, swellAmp: 0.07 };
const PHASE_LOOK = Object.freeze({
  1: Object.freeze({ sacs: { color: 0x9a9a9a, emissive: C.sacShut, intensity: SAC_EMISSIVE.closed }, wings: WING_PHASE.shut, mist: 1, cracks: false }),
  2: Object.freeze({ sacs: { color: 0xffffff, emissive: C.sacOpen, intensity: SAC_EMISSIVE.open }, wings: WING_PHASE.open, mist: MIST_THICKEN, cracks: true }),
});

function buildFigure(torso, flash) {
  vertexMesh(torso, torsoParts(), { baseColor: WITCH.body, roughness: 0.85, metalness: 0, detail: 'skin' }, flash).userData.part = 'torso';
  vertexMesh(torso, leafParts(), { baseColor: WITCH.leaf, roughness: 0.6, metalness: 0 }, flash);
  vertexMesh(torso, fluffParts(), { baseColor: WITCH.fluff, roughness: 1, metalness: 0 }, flash);
  vertexMesh(torso, headParts(), { baseColor: WITCH.face, roughness: 0.55, metalness: 0 }, flash);
  vertexMesh(torso, crownParts(), { baseColor: WITCH.hair, roughness: 0.8, metalness: 0 }, flash);
  [-1, 1].forEach((side) => cuteEye(torso, {
    x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: WITCH.iris, lid: WITCH.glove, lidDrop: 0.24, tilt: -side * 0.24, glow: 0.35, pitch: 0.08, yaw: side * 0.18,
  }));
}

function buildWings(body, flash) {
  return [-1, 1].map((side) => {
    const wing = pivotAt(body, [side * WING_ROOT.x, WING_ROOT.y, WING_ROOT.z]);
    wing.rotation.y = side * WING_SWEEP;
    const mesh = vertexMesh(wing, wingParts(side), { baseColor: WITCH.wing, roughness: 0.9, metalness: 0, side: DoubleSide }, flash);
    return { wing, side, mesh };
  });
}

function makeIdle({ torso, wings, swell }) {
  return (t) => {
    torso.rotation.x = Math.sin(t * IDLE.breathe) * IDLE.breatheAmp;
    wings.forEach(({ wing, side }) => { wing.rotation.y = side * (WING_SWEEP + Math.sin(t * IDLE.flap) * IDLE.flapAmp); });
    const grow = 1 + Math.sin(t * IDLE.swell) * IDLE.swellAmp;
    swell.scale.set(grow, grow, grow);
  };
}

// The function stored as `setPhase`: lights or shuts the sacs, shows or hides the cracks and the back glow, and thickens
// the censer mist, and lights the wings a sickly green. A phase without a look is ignored.
function makePhaseSetter({ sacs, wings, cracks, backHalo, mists }) {
  return (phase) => {
    const look = PHASE_LOOK[phase];
    if (!look) return;
    setLook(sacs, look.sacs);
    wings.forEach(({ mesh }) => setLook(mesh, look.wings));
    cracks.visible = look.cracks;
    backHalo.visible = look.cracks;
    mists.forEach((mist) => mist.scale.set(mist.userData.baseSize * look.mist, mist.userData.baseSize * look.mist, 1));
  };
}

export function buildPlagueMatron(body, flashMeshes, orbitals) {
  const torso = pivotAt(body, [0, 0, 0]);
  buildFigure(torso, flashMeshes);
  const wings = buildWings(body, flashMeshes);
  const swell = pivotAt(torso, SAC_FROM); // they swell out of her back, not up from the floor
  const onBack = pivotAt(swell, SAC_FROM.map((n) => -n));
  const sacs = buildSacs(onBack, flashMeshes);
  const cracks = buildCracks(onBack);
  const backHalo = haloAt(torso, C.sacOpen, BACK_HALO.size, BACK_HALO.at);
  const rightArm = buildArm(body, flashMeshes, -1);
  const leftArm = buildArm(body, flashMeshes, 1);
  const { censer, mist } = buildCenser(orbitals);
  body.add(censer);
  const setPhase = makePhaseSetter({ sacs, wings, cracks, backHalo, mists: [mist] });
  setPhase(1);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, strikeDip: STRIKE_DIP, armRaise: ARM_RAISE, setPhase, idle: makeIdle({ torso, wings, swell }) };
}
