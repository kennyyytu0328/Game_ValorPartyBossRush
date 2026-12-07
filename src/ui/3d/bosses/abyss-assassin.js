// Abyss Assassin (stage 4-2): a lean, forward-leaning killer in a lunge. Three open-fronted cloaks with torn hems
// hang one over another from a dark hood and a slit-eyed mask; a flowing scarf streams behind; a curved,
// edge-glowing blade is held in each hand. The cloaks and scarf sway in `idle(t)`.
import {
  BoxGeometry, CylinderGeometry, DoubleSide, Group, Mesh, OctahedronGeometry, SphereGeometry, TorusGeometry,
} from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import {
  blob, coneAlong, eye, glowSprite, tube, vertexMesh,
} from '../model-kit.js';
import {
  ASSASSIN_COLORS as C, BLADE_DEPTH, BLADE_EDGE_DEPTH, bladeEdgeGeometry, bladeGeometry, cloakShell, clothMaterial, ribbon,
} from './abyss-assassin-parts.js';

// Measured top of the model at rest (the hood tip); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 3.5;
const RADIUS = 1.35;
const QUARTER_TURN = Math.PI / 2;
const LEAN = 0.45;
const SEED = { torso: 3, hood: 5, shellA: 7, shellB: 9, shellC: 11, cloth: 13, knot: 15, mask: 17 };

const TORSO = { rx: 0.48, ry: 0.85, y: 2.05, z: 0.2 };
const HOOD = { rx: 0.44, ry: 0.56, y: 2.92, z: 0.72, lean: 0.25 };
const MASK = { rx: 0.33, ry: 0.4, y: 2.88, z: 1.05, depth: 0.45 };
const EYE = { x: 0.16, y: 2.93, z: 1.2, radius: 0.08, halo: 0.36, slant: 0.35, stretch: 1.5, squash: 0.55 };
const SHOULDER = { x: 0.62, y: 2.6, z: 0.45 };
const ARM_PATH = [[0, 0, 0], [0.3, -0.6, 0.15], [0.15, -1.0, 0.55], [0.1, -1.08, 0.8]];
const ARM_RADIUS = 0.17;
const BLADE_TURN = 0.3;
const BLADE_PITCH = -0.2;
const SCARF = { pivot: [0.3, 2.6, 0.7], sway: 1.7, swayAmp: 0.12 };
const SCARF_TAILS = [
  { path: [[0, 0, 0], [0.35, -0.15, -0.7], [0.55, 0.1, -1.3], [0.5, -0.05, -1.8]], width: 0.42 },
  { path: [[-0.1, 0, 0], [-0.5, -0.2, -0.5], [-0.75, 0.05, -1.05]], width: 0.34 },
];
const CAPE = { sway: 1.1, swayAmp: 0.025 };
// [radius, y] outlines of the three cloaks (hem first); each leans a little more than the one outside it.
const SHELLS = [
  { profile: [[0.98, 0.3], [0.92, 0.8], [0.8, 1.5], [0.7, 2.15], [0.6, 2.6], [0.46, 2.82]], open: 1.3, drop: 0.35, z: -0.48, lean: 0.3, seed: SEED.shellA },
  { profile: [[0.82, 0.5], [0.74, 1.0], [0.64, 1.65], [0.58, 2.2], [0.5, 2.6], [0.4, 2.8]], open: 1.0, drop: 0.3, z: -0.59, lean: 0.4, seed: SEED.shellB },
  { profile: [[0.7, 1.65], [0.68, 1.9], [0.62, 2.3], [0.52, 2.65], [0.4, 2.82]], open: 0.8, drop: 0.25, z: -0.8, lean: 0.5, seed: SEED.shellC },
];
const LEGS = [
  { path: [[-0.25, 1.55, 0.05], [-0.3, 0.95, 0.6], [-0.3, 0.35, 0.55]], foot: [-0.3, 0.12, 0.78] },
  { path: [[0.25, 1.55, -0.05], [0.3, 0.9, -0.4], [0.3, 0.35, -0.95]], foot: [0.3, 0.12, -0.72] },
];
const LEG_RADIUS = 0.2;

function scarfMaterial() {
  const material = mat(0xffffff, { roughness: 0.7, flat: false, emissive: C.trimGlow, emissiveIntensity: 0.4, side: DoubleSide });
  material.vertexColors = true;
  return material;
}

function materials() {
  return {
    cloth: clothMaterial(SEED.cloth),
    tunic: mat(C.clothDark, { roughness: 0.8, flat: false, emissive: C.clothDark, emissiveIntensity: 0.3 }),
    mask: mat(C.mask, { roughness: 0.35, metalness: 0.4, flat: false }),
    scarf: scarfMaterial(),
    blade: mat(C.blade, { metalness: 0.85, roughness: 0.15, flat: false, emissive: C.bladeGlow, emissiveIntensity: 0.5 }),
    edge: mat(C.bladeGlow, { emissive: C.bladeGlow, emissiveIntensity: 1.7, roughness: 0.2, flat: false }),
  };
}

// ---- torso, legs, cloaks ---------------------------------------------------------------------------

function buildTorso(body, m, flash) {
  addPart(body, blob(TORSO.rx, TORSO.ry, { rings: 10, segs: 14, seed: SEED.torso }), m.tunic, 0, TORSO.y, TORSO.z, LEAN, 0, 0, flash);
  const belt = new Mesh(new TorusGeometry(0.47, 0.07, 6, 16), mat(C.trim, { metalness: 0.5, roughness: 0.3, flat: false, emissive: C.trimGlow, emissiveIntensity: 0.6 }));
  belt.position.set(0, 1.6, -0.02);
  belt.rotation.x = -(QUARTER_TURN - LEAN);
  belt.receiveShadow = true;
  body.add(belt);
}

function legParts() {
  return LEGS.flatMap(({ path, foot }) => [
    { geo: tube(path, LEG_RADIUS, { tubular: 12, radial: 8, endScale: 0.8 }), x: 0, y: 0, z: 0, color: C.clothDark },
    { geo: new SphereGeometry(1, 8, 6), x: foot[0], y: foot[1], z: foot[2], sx: 0.2, sy: 0.14, sz: 0.4, color: C.leather },
  ]);
}

function buildCape(body, m, flash) {
  const cape = new Group();
  SHELLS.forEach((shell, i) => {
    addPart(cape, cloakShell(shell), clothMaterial(SEED.cloth + i), 0, 0, shell.z, shell.lean, 0, 0, flash);
  });
  body.add(cape);
  return cape;
}

// ---- head ------------------------------------------------------------------------------------------

function faceParts() {
  const brow = (side) => ({ geo: new BoxGeometry(0.3, 0.07, 0.1), x: side * EYE.x, y: EYE.y + 0.12, z: EYE.z + 0.02, rz: side * EYE.slant, color: C.trim });
  const nose = coneAlong([0, EYE.y - 0.03, EYE.z], [0, -0.3, 1], 0.14, 0.05, 4, C.trim);
  const slit = { geo: new BoxGeometry(0.2, 0.025, 0.04), x: 0, y: 2.68, z: 1.19, color: C.trim };
  return [brow(-1), brow(1), nose, slit];
}

function buildHead(body, m, flash) {
  addPart(body, blob(HOOD.rx, HOOD.ry, { rings: 9, segs: 14, seed: SEED.hood }), clothMaterial(SEED.cloth + SHELLS.length), 0, HOOD.y, HOOD.z, HOOD.lean, 0, 0, flash);
  vertexMesh(body, [coneAlong([0, 3.18, 0.5], [0, 0.12, -1], 0.75, 0.27, 7, C.cloth)], { baseColor: C.cloth, flat: false, roughness: 0.8 }, null).castShadow = false;
  const plate = addDetail(body, blob(MASK.rx, MASK.ry, { rings: 7, segs: 10, seed: SEED.mask }), m.mask, 0, MASK.y, MASK.z);
  plate.scale.z = MASK.depth;
  vertexMesh(body, faceParts(), { baseColor: C.trim, flat: true, roughness: 0.4, metalness: 0.5 }, null).castShadow = false;
  for (const side of [-1, 1]) {
    const slit = eye(body, { x: side * EYE.x, y: EYE.y, z: EYE.z, radius: EYE.radius, iris: C.eye, glow: 1.6 });
    slit.scale.set(EYE.stretch, EYE.squash, 1);
    slit.rotation.z = side * EYE.slant;
    const halo = glowSprite(C.eye, EYE.halo);
    halo.position.set(side * EYE.x, EYE.y, EYE.z + 0.12);
    body.add(halo);
  }
}

// ---- scarf -----------------------------------------------------------------------------------------

function buildScarf(body, m) {
  const knot = addDetail(body, blob(0.42, 0.2, { rings: 6, segs: 12, seed: SEED.knot }), m.cloth, 0, 2.62, 0.78);
  knot.scale.z = 0.9;
  const scarf = new Group();
  scarf.position.set(...SCARF.pivot);
  for (const { path, width } of SCARF_TAILS) {
    const strip = addDetail(scarf, ribbon(path, { width, tip: 0.35, near: C.scarfNear, far: C.scarfFar }), m.scarf, 0, 0, 0);
    strip.castShadow = false;
  }
  body.add(scarf);
  return scarf;
}

// ---- arms and blades -------------------------------------------------------------------------------

function armParts(side) {
  const flip = ([x, y, z]) => [side * x, y, z];
  const [hx, hy, hz] = flip(ARM_PATH[3]);
  const knuckle = (dx) => ({ geo: new SphereGeometry(0.07, 6, 5), x: hx + dx, y: hy + 0.05, z: hz + 0.2, color: C.leather });
  return [
    { geo: tube(ARM_PATH.map(flip), ARM_RADIUS, { tubular: 14, radial: 8, endScale: 0.7 }), x: 0, y: 0, z: 0, color: C.cloth },
    { geo: new SphereGeometry(0.24, 8, 6), x: 0, y: 0.04, z: 0, sy: 0.8, color: C.cloth },
    { geo: new SphereGeometry(0.2, 8, 6), x: hx, y: hy, z: hz, color: C.leather },
    { geo: new TorusGeometry(0.19, 0.04, 5, 12), x: hx, y: hy + 0.02, z: hz - 0.3, rx: QUARTER_TURN - 0.4, color: C.trim },
    { geo: new CylinderGeometry(0.17, 0.17, 0.05, 10), x: hx, y: hy, z: hz + 0.27, rx: QUARTER_TURN, color: C.trim },
    knuckle(-0.1), knuckle(0), knuckle(0.1),
  ];
}

function buildBlade(arm, m, side, flash) {
  const [hx, hy, hz] = [side * ARM_PATH[3][0], ARM_PATH[3][1], ARM_PATH[3][2]];
  const place = (geo, material, depth, flashList) => addPart(arm, geo, material, hx + (side * depth) / 2, hy, hz + 0.2, BLADE_PITCH, -QUARTER_TURN + side * BLADE_TURN, 0, flashList);
  place(bladeGeometry(), m.blade, BLADE_DEPTH, flash);
  place(bladeEdgeGeometry(), m.edge, BLADE_EDGE_DEPTH, null).castShadow = false;
}

function buildArm(body, m, flash, side) {
  const arm = new Group();
  arm.position.set(side * SHOULDER.x, SHOULDER.y, SHOULDER.z);
  vertexMesh(arm, armParts(side), { baseColor: C.cloth, flat: false, roughness: 0.75 }, flash);
  buildBlade(arm, m, side, flash);
  body.add(arm);
  return arm;
}

// ---- chest ornament --------------------------------------------------------------------------------

function buildBrooch(body) {
  const glow = mat(C.bladeGlow, { emissive: C.bladeGlow, emissiveIntensity: 1.6, roughness: 0.2, flat: true });
  const gem = addDetail(body, new OctahedronGeometry(0.1, 0), glow, 0, 2.5, 0.92);
  gem.scale.y = 1.5;
  const halo = glowSprite(C.bladeGlow, 0.5);
  halo.position.set(0, 2.5, 1.0);
  body.add(halo);
}

// Pure function of t: the cloaks sway and the scarf ripples. The battle loop owns the body and the arms.
function makeIdle(cape, scarf) {
  return (t) => {
    cape.rotation.x = Math.sin(t * CAPE.sway) * CAPE.swayAmp;
    scarf.rotation.y = Math.sin(t * SCARF.sway) * SCARF.swayAmp;
  };
}

export function buildAbyssAssassin(body, flashMeshes) {
  const m = materials();
  buildTorso(body, m, flashMeshes);
  vertexMesh(body, legParts(), { baseColor: C.clothDark, flat: false, roughness: 0.8 }, flashMeshes);
  const cape = buildCape(body, m, flashMeshes);
  buildHead(body, m, flashMeshes);
  const scarf = buildScarf(body, m);
  const rightArm = buildArm(body, m, flashMeshes, -1);
  const leftArm = buildArm(body, m, flashMeshes, 1);
  buildBrooch(body);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle(cape, scarf) };
}
