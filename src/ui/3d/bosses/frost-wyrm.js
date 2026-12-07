// Frost Wyrm (stage 3-3): a wingless serpent. Its scaled body coils in an S: a tail curled on the floor, a
// thick middle rising through a bend and a neck that bows over to a horned head with a crystal crest, a hinged
// toothed jaw, long drifting whiskers and a row of ice-crystal dorsal fins. Two short clawed forelegs hang
// from the chest pale belly plates run down the front, and three ice crystals circle it low.
// The jaw opens and the whiskers drift in `idle(t)`. Magma Dragon (2-3) is the one that stands on four legs.
import { CatmullRomCurve3, ConeGeometry, CylinderGeometry, Group, OctahedronGeometry, SphereGeometry, Vector3 } from '../vendor/three-slim.js';
import { addDetail, addPart, mat } from '../model-parts.js';
import { aim, blob, eye, glowSprite, jitter, lerp, tube, vertexMesh } from '../model-kit.js';
import { createSkinTexture } from '../textures.js';

// Measured top of the model at rest (the crest crystals); the rig contract wants it within 0.15.
const HEAD_HEIGHT = 4.56;
const RADIUS = 2.15;
const FULL_TURN = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;
const COLORS = {
  scaleTop: '#38bdf8', scaleBottom: '#1e3a8a', belly: 0xe0f2fe, bellyDark: 0xbae6fd, ice: 0xe0f2fe, iceDeep: 0x7dd3fc, iceGlow: 0x38bdf8,
  eye: 0x7dd3fc, tooth: 0xf8fafc, mouth: 0x0c4a6e, claw: 0xe0f2fe, horn: 0xbae6fd, whisker: 0xbae6fd, scale: 0x1d6fb8,
};
const SEED = { skull: 3, snout: 5, jaw: 7, joint: 9 };

// The spine of the serpent, head end first: the neck bows right, the middle crosses left, the tail coils on the floor.
const UPPER = { points: [[-0.1, 3.3, 0.9], [0.8, 2.7, 0.4], [0.7, 1.8, 0.2], [-0.4, 1.2, 0.3]], radius: 0.42, endScale: 1.7 };
const LOWER = {
  points: [[-0.4, 1.2, 0.3], [-1.5, 0.8, 0.1], [-1.7, 0.55, -0.8], [-0.8, 0.42, -1.6], [0.4, 0.32, -1.9], [1.5, 0.22, -1.4]],
  radius: 0.714, endScale: 0.12,
};
const BODY_TUBE = { tubular: 28, radial: 12 };
const FINS = { upper: 9, lower: 9, lowerReach: 0.8, neck: 0.55, tall: 0.85, short: 0.3, sweep: 0.45, width: 0.16, sides: 4 };
const BELLY = { count: 9, minY: 0.9, size: 0.24, flat: 0.08, inset: 0.93 };
const HEAD = { x: -0.1, y: 3.5, z: 1.35 };
const SKULL = { rx: 0.46, ry: 0.4, stretch: 1.5 };
const SNOUT = { front: 0.2, back: 0.36, length: 0.9, flatten: 0.75, dz: 0.85, dy: -0.1 };
const JAW = { dy: -0.28, dz: 0.3, rest: 0.1, open: 0.3, speed: 1.2 };
const EYE = { x: 0.3, y: 0.14, z: 0.55, radius: 0.1, halo: 0.4 };
const CREST = { count: 5, spread: 0.19, tall: 0.95, short: 0.55, sweep: 0.8, y: 0.34, z: -0.3 };
const HORN_PATH = [[0.28, 0.3, -0.1], [0.5, 0.55, -0.6], [0.62, 0.68, -1.2]];
const WHISKERS = [
  { path: [[0.25, -0.12, 0.5], [0.9, -0.2, 0.2], [1.6, -0.55, -0.4], [2.1, -0.95, -1.1]], radius: 0.035 },
  { path: [[0.22, -0.2, 0.45], [0.7, -0.4, 0.1], [1.2, -0.85, -0.3]], radius: 0.03 },
];
const WHISKER_IDLE = { speed: 1.1, amp: 0.1 };
const ARM_PATH = [[0, 0, 0], [0.12, -0.4, 0.28], [0.18, -0.78, 0.5]];
const ARM_RADIUS = 0.2;
const SHOULDERS = [[-1, 0.25, 1.68, 0.58], [1, 1.15, 1.72, 0.55]];
const CRYSTAL = { count: 3, orbit: 2.1, y: 2.2, size: 0.28, halo: 0.6 };

function materials() {
  const scaleTex = createSkinTexture({ top: COLORS.scaleTop, bottom: COLORS.scaleBottom, pattern: 'scales', seed: 71 });
  return {
    scale: mat(0xffffff, { map: scaleTex, roughness: 0.4, metalness: 0.35, flat: false }),
    ice: mat(COLORS.ice, { roughness: 0.18, metalness: 0.1, emissive: COLORS.iceGlow, emissiveIntensity: 1.2 }),
    tongue: mat(COLORS.mouth, { roughness: 0.5, metalness: 0, flat: false }),
  };
}

// ---- spine: curve sampling, body, fins, belly plates -------------------------------------------------

const curveOf = ({ points }) => new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));

// Position, tangent, radius and the dorsal direction (up on the floor, backwards on the upright neck) at u.
function spineAt(segment, curve, u) {
  const point = curve.getPointAt(u);
  const tangent = curve.getTangentAt(u);
  const upright = Math.abs(tangent.y);
  const reference = new Vector3(0, 1 - upright, -upright);
  const dorsal = reference.sub(tangent.clone().multiplyScalar(reference.dot(tangent))).normalize();
  return { point, tangent, dorsal, radius: segment.radius * lerp(1, segment.endScale, u) };
}

const offset = (point, dir, distance) => point.clone().addScaledVector(dir, distance);

// Fin heights run from sizes[0] at the head end of the stretch to sizes[1] at the far end.
function finParts(segment, count, [from, reach], sizes) {
  const curve = curveOf(segment);
  return Array.from({ length: count }, (_, i) => {
    const u = lerp(from, reach, i / (count - 1));
    const { point, tangent, dorsal, radius } = spineAt(segment, curve, u);
    const size = lerp(sizes[0], sizes[1], i / (count - 1));
    const base = offset(point, dorsal, radius * 0.85);
    const dir = dorsal.clone().addScaledVector(tangent, FINS.sweep).normalize();
    const mid = offset(base, dir, size / 2);
    return {
      geo: new ConeGeometry(FINS.width, size, FINS.sides), x: mid.x, y: mid.y, z: mid.z, ...aim(dir.x, dir.y, dir.z), color: i % 2 === 0 ? COLORS.ice : COLORS.iceDeep,
    };
  });
}

function bellyParts(segment, from, to) {
  const curve = curveOf(segment);
  const parts = [];
  for (let i = 0; i < BELLY.count; i += 1) {
    const { point, dorsal, radius } = spineAt(segment, curve, lerp(from, to, i / (BELLY.count - 1)));
    const spot = offset(point, dorsal, -radius * BELLY.inset);
    if (spot.y < BELLY.minY) continue;
    parts.push({
      geo: new SphereGeometry(1, 10, 6), x: spot.x, y: spot.y, z: spot.z, ...aim(-dorsal.x, -dorsal.y, -dorsal.z),
      sx: BELLY.size, sy: BELLY.flat, sz: BELLY.size, color: i % 2 === 0 ? COLORS.belly : COLORS.bellyDark,
    });
  }
  return parts;
}

function buildSpine(body, m, flash) {
  const tubeOf = ({ points, radius, endScale }) => tube(points, radius, { ...BODY_TUBE, endScale });
  addPart(body, tubeOf(UPPER), m.scale, 0, 0, 0, 0, 0, 0, flash);
  addPart(body, tubeOf(LOWER), m.scale, 0, 0, 0, 0, 0, 0, flash);
  const [jx, jy, jz] = LOWER.points[0];
  addPart(body, blob(LOWER.radius, LOWER.radius, { rings: 8, segs: 14, seed: SEED.joint }), m.scale, jx, jy, jz, 0, 0, 0, flash);
  const fins = [...finParts(UPPER, FINS.upper, [0.12, 0.95], [FINS.neck, FINS.tall]), ...finParts(LOWER, FINS.lower, [0.12, FINS.lowerReach], [FINS.tall, FINS.short])];
  vertexMesh(body, fins, { baseColor: COLORS.ice, flat: true, roughness: 0.18, metalness: 0.1, emissive: COLORS.iceGlow, emissiveIntensity: 0.9 }, null).castShadow = false;
  const plates = [...bellyParts(UPPER, 0.05, 0.95), ...bellyParts(LOWER, 0.05, 0.4)];
  vertexMesh(body, plates, { baseColor: COLORS.belly, flat: false, roughness: 0.4, metalness: 0.1 }, null).castShadow = false;
}

// ---- head, jaw, whiskers -------------------------------------------------------------------------------

const atHead = ([x, y, z]) => [HEAD.x + x, HEAD.y + y, HEAD.z + z];
const mirrored = (side, [x, y, z]) => [side * x, y, z];

function crestParts() {
  return Array.from({ length: CREST.count }, (_, i) => {
    const u = (i / (CREST.count - 1)) * 2 - 1;
    const height = lerp(CREST.tall, CREST.short, Math.abs(u));
    const dir = [u * 0.35, 0.75, -CREST.sweep * 0.8];
    const norm = Math.hypot(...dir);
    const unit = dir.map((d) => d / norm);
    const base = [HEAD.x + u * CREST.spread * 2, HEAD.y + CREST.y - Math.abs(u) * 0.05, HEAD.z + CREST.z];
    return {
      geo: new ConeGeometry(0.15, height, 4), x: base[0] + (unit[0] * height) / 2, y: base[1] + (unit[1] * height) / 2, z: base[2] + (unit[2] * height) / 2,
      ...aim(...unit), color: i % 2 === 0 ? COLORS.ice : COLORS.iceDeep,
    };
  });
}

function faceParts() {
  const horn = (side) => ({
    geo: tube(HORN_PATH.map((p) => atHead(mirrored(side, p))), 0.09, { tubular: 10, radial: 6, endScale: 0.2 }), x: 0, y: 0, z: 0, color: COLORS.horn,
  });
  const brow = (side) => {
    const [x, y, z] = atHead([side * EYE.x, EYE.y + 0.13, EYE.z - 0.1]);
    return { geo: jitter(new SphereGeometry(1, 8, 6), 0.02, SEED.skull + side), x, y, z, rz: side * 0.3, sx: 0.2, sy: 0.07, sz: 0.2, color: COLORS.scale };
  };
  const nostril = (side) => {
    const [x, y, z] = atHead([side * 0.09, SNOUT.dy + 0.08, SNOUT.dz + SNOUT.length / 2 + 0.02]);
    return { geo: new SphereGeometry(0.04, 6, 5), x, y, z, color: COLORS.mouth };
  };
  const tooth = (side, i) => {
    const [x, y, z] = atHead([side * (0.2 - i * 0.015), SNOUT.dy - 0.18, 0.55 + i * 0.14]);
    return { geo: new ConeGeometry(0.035, 0.15, 4), x, y, z, rz: Math.PI, color: COLORS.tooth };
  };
  const teeth = [-1, 1].flatMap((side) => [0, 1, 2, 3, 4].map((i) => tooth(side, i)));
  return [horn(-1), horn(1), brow(-1), brow(1), nostril(-1), nostril(1), ...teeth, ...crestParts()];
}

function buildHead(body, m, flash) {
  const skull = addPart(body, blob(SKULL.rx, SKULL.ry, { rings: 9, segs: 16, seed: SEED.skull }), m.scale, HEAD.x, HEAD.y, HEAD.z, 0, 0, 0, flash);
  skull.scale.z = SKULL.stretch;
  const [sx, sy, sz] = atHead([0, SNOUT.dy, SNOUT.dz]);
  const snout = addPart(body, jitter(new CylinderGeometry(SNOUT.front, SNOUT.back, SNOUT.length, 8, 3), 0.015, SEED.snout), m.scale, sx, sy, sz, QUARTER_TURN, 0, 0, flash);
  snout.scale.z = SNOUT.flatten;
  vertexMesh(body, faceParts(), { baseColor: COLORS.ice, flat: true, roughness: 0.25, metalness: 0.2, emissive: COLORS.iceGlow, emissiveIntensity: 0.7 }, null).castShadow = false;
  for (const side of [-1, 1]) {
    const [x, y, z] = atHead([side * EYE.x, EYE.y, EYE.z]);
    eye(body, { x, y, z, radius: EYE.radius, iris: COLORS.eye, glow: 1.2 });
    const halo = glowSprite(COLORS.eye, EYE.halo);
    halo.position.set(x, y, z + 0.14);
    body.add(halo);
  }
}

function buildJaw(body, m) {
  const jaw = new Group();
  jaw.position.set(...atHead([0, JAW.dy, JAW.dz]));
  jaw.rotation.x = JAW.rest;
  const tooth = (side, i) => ({ geo: new ConeGeometry(0.035, 0.13, 4), x: side * (0.19 - i * 0.02), y: 0.07, z: 0.3 + i * 0.15, color: COLORS.tooth });
  const wedge = { geo: jitter(new CylinderGeometry(0.13, 0.3, 0.95, 8, 2), 0.012, SEED.jaw), x: 0, y: -0.06, z: 0.5, rx: QUARTER_TURN, sz: 0.55, color: COLORS.scale };
  const teeth = [-1, 1].flatMap((side) => [0, 1, 2, 3].map((i) => tooth(side, i)));
  vertexMesh(jaw, [wedge, ...teeth], { baseColor: COLORS.scale, flat: false, roughness: 0.45, metalness: 0.3 }, null).castShadow = false;
  const tongue = addDetail(jaw, jitter(new SphereGeometry(1, 8, 5), 0.01, SEED.jaw + 1), m.tongue, 0, 0.0, 0.5);
  tongue.scale.set(0.14, 0.03, 0.4);
  body.add(jaw);
  return jaw;
}

// Long drifting whiskers; each side is its own group (origin at the snout) so it can sway.
function buildWhiskers(body) {
  return [-1, 1].map((side) => {
    const group = new Group();
    group.position.set(...atHead([0, SNOUT.dy + 0.1, SNOUT.dz - 0.1]));
    const parts = WHISKERS.map(({ path, radius }) => ({
      geo: tube(path.map((p) => mirrored(side, p)), radius, { tubular: 16, radial: 5, endScale: 0.4 }), x: 0, y: 0, z: 0, color: COLORS.whisker,
    }));
    vertexMesh(group, parts, { baseColor: COLORS.whisker, flat: false, roughness: 0.3, metalness: 0.2, emissive: COLORS.iceGlow, emissiveIntensity: 0.5 }, null).castShadow = false;
    body.add(group);
    return { group, side };
  });
}

// ---- forelegs: the arms --------------------------------------------------------------------------------

function clawParts(side) {
  const [ex, ey, ez] = ARM_PATH[ARM_PATH.length - 1];
  const palm = { geo: new SphereGeometry(0.17, 8, 6), x: side * ex, y: ey, z: ez, sy: 0.7, sz: 1.2, color: COLORS.scale };
  const claw = (i) => ({ geo: new ConeGeometry(0.04, 0.22, 4), x: side * ex + (i - 1) * 0.1, y: ey - 0.06, z: ez + 0.22, rx: QUARTER_TURN + 0.4, color: COLORS.claw });
  return [palm, ...[0, 1, 2].map(claw)];
}

function buildForeleg(body, m, flash, [side, x, y, z]) {
  const arm = new Group();
  arm.position.set(x, y, z);
  const path = ARM_PATH.map(([px, py, pz]) => [side * px, py, pz]);
  addPart(arm, tube(path, ARM_RADIUS, { tubular: 10, radial: 8, endScale: 0.85 }), m.scale, 0, 0, 0, 0, 0, 0, flash);
  vertexMesh(arm, clawParts(side), { baseColor: COLORS.scale, flat: false, roughness: 0.45, metalness: 0.3 }, flash).castShadow = false;
  body.add(arm);
  return arm;
}

// ---- ice crystals that circle the coil low, below the face -------------------------------------------

function buildCrystals(body, m, orbitals) {
  for (let i = 0; i < CRYSTAL.count; i += 1) {
    const angle = (i / CRYSTAL.count) * FULL_TURN;
    const crystal = addDetail(body, new OctahedronGeometry(CRYSTAL.size, 0), m.ice, Math.cos(angle) * CRYSTAL.orbit, CRYSTAL.y, Math.sin(angle) * CRYSTAL.orbit);
    crystal.scale.y = 1.5;
    crystal.userData.orbitAngle = angle;
    crystal.userData.orbitRadius = CRYSTAL.orbit;
    crystal.add(glowSprite(COLORS.iceGlow, CRYSTAL.halo));
    orbitals.push(crystal);
  }
}

// Pure function of t: the jaw opens and the whiskers drift. The loop owns the body, the forelegs and the
// floating crystals, so only the jaw and whisker groups are touched.
function makeIdle(jaw, whiskers) {
  return (t) => {
    jaw.rotation.x = JAW.rest + (Math.sin(t * JAW.speed) * 0.5 + 0.5) * JAW.open;
    for (const { group, side } of whiskers) {
      group.rotation.z = side * Math.sin(t * WHISKER_IDLE.speed) * WHISKER_IDLE.amp;
      group.rotation.x = Math.sin(t * WHISKER_IDLE.speed * 0.8 + side) * WHISKER_IDLE.amp * 0.5;
    }
  };
}

export function buildFrostWyrm(body, flashMeshes, orbitals) {
  const m = materials();
  buildSpine(body, m, flashMeshes);
  buildHead(body, m, flashMeshes);
  const jaw = buildJaw(body, m);
  const whiskers = buildWhiskers(body);
  const rightArm = buildForeleg(body, m, flashMeshes, SHOULDERS[0]);
  const leftArm = buildForeleg(body, m, flashMeshes, SHOULDERS[1]);
  buildCrystals(body, m, orbitals);
  return { leftArm, rightArm, headHeight: HEAD_HEIGHT, radius: RADIUS, idle: makeIdle(jaw, whiskers) };
}
