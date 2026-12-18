// Plague Matron (stage 7-3): a tall, hunched swamp horror. Her body is rotting reed and root, a tattered moth-wing cloak
// hangs from her shoulders, her hands end in long claws, and a censer on a chain circles her leaking green plague mist
// (an orbital). Sacs on her back are shut and dull. On Hard, `setPhase(2)` cracks them open and lights them, shows the
// bright slits, and the mist thickens; `setPhase(1)` puts it all back. In `idle(t)` she breathes, the wings stir and the
// sacs swell a little.
import { eye, vertexMesh } from '../model-kit.js';
import { BOG_COLORS as C } from './bog-parts.js';
import { haloAt, pivotAt } from './sea-ruins-parts.js';
import {
  EYES, MIST_THICKEN, SAC_EMISSIVE, WING_PHASE, WING_ROOT, WING_SWEEP, bodyParts, buildArm, buildCenser, buildCracks, buildSacs, wingParts,
} from './plague-matron-parts.js';
import { setLook } from './sky-temple-parts.js';

// Measured top of the model at rest (the antler tips); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.25;
const RADIUS = 3.0;
const BACK_HALO = { size: 3.2, at: [0, 3.0, -1.1] };
const EYE_GLOW = 1.2;
const IDLE = { breathe: 1.2, breatheAmp: 0.018, flap: 0.8, flapAmp: 0.06, swell: 1.7, swellAmp: 0.07 };
const PHASE_LOOK = Object.freeze({
  1: Object.freeze({ sacs: { color: 0x9a9a9a, emissive: C.sacShut, intensity: SAC_EMISSIVE.closed }, wings: WING_PHASE.shut, mist: 1, cracks: false }),
  2: Object.freeze({ sacs: { color: 0xffffff, emissive: C.sacOpen, intensity: SAC_EMISSIVE.open }, wings: WING_PHASE.open, mist: MIST_THICKEN, cracks: true }),
});

function buildEyes(body) {
  [-1, 1].forEach((side) => eye(body, { x: side * EYES.x, y: EYES.y, z: EYES.z, radius: EYES.radius, iris: C.eyeLime, glow: EYE_GLOW }));
}

function buildWings(body, flash) {
  return [-1, 1].map((side) => {
    const wing = pivotAt(body, [side * WING_ROOT.x, WING_ROOT.y, WING_ROOT.z]);
    wing.rotation.y = side * WING_SWEEP;
    const mesh = vertexMesh(wing, wingParts(side), { baseColor: C.cloak, flat: true, roughness: 0.9, metalness: 0 }, flash);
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
  vertexMesh(torso, bodyParts(), { baseColor: C.reedDeep, flat: true, roughness: 0.85, metalness: 0.02 }, flashMeshes);
  buildEyes(torso);
  const wings = buildWings(body, flashMeshes);
  const swell = pivotAt(torso, [0, 0, 0]);
  const sacs = buildSacs(swell, flashMeshes);
  const cracks = buildCracks(swell);
  const backHalo = haloAt(torso, C.sacOpen, BACK_HALO.size, BACK_HALO.at);
  const rightArm = buildArm(body, flashMeshes, -1);
  const leftArm = buildArm(body, flashMeshes, 1);
  const { censer, mist } = buildCenser(orbitals);
  body.add(censer);
  const setPhase = makePhaseSetter({ sacs, wings, cracks, backHalo, mists: [mist] });
  setPhase(1);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, setPhase, idle: makeIdle({ torso, wings, swell }) };
}
