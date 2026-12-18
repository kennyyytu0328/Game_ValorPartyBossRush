// The swamp jaguar's four-legged rig. Same contract as the humanoid hero rig (hero-model.js): the front
// legs are the `leftArm` / `rightArm` pivots the attack loop swings, `idle` moves only the tail and chest.
// Everything is authored in native units (head about 1.3 high, facing +Z) and scaled up by BODY_SCALE.
import {
  ConeGeometry,
  CapsuleGeometry,
  Group,
  MeshBasicMaterial,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from './vendor/three-slim.js';
import { addDetail, addPart, keepLargestCasters } from './model-parts.js';
import { tube } from './model-kit.js';
import { mergeParts } from './merge.js';
import { attachSharedOverlays, ROLE_RING } from './shared-overlays.js';

const BODY_SCALE = 1.4;
const HEAD_HEIGHT = 2.15;
const OVERLAY_RADIUS = 0.85;
const OVERLAY_HEIGHT = 1.9;
const MAX_SHADOW_CASTERS = 4;

const HALF_PI = Math.PI / 2;
const TORSO_Y = 0.66;
const SHOULDER_Y = 0.64;
const SHOULDER_X = 0.17;
const SHOULDER_Z = 0.34;
const CHEST_PIVOT = [0, 0.62, 0.3];
const TAIL_PIVOT = [0, 0.72, -0.48];
const BODY_PIVOT = [0, 0, 0];

const EYE_GLOW = 0x9bff7a;
const HIGHLIGHT_COLOR = 0xffffff;
const EYE_POSITIONS = [[-0.085, 0.96, 0.84], [0.085, 0.96, 0.84]];
const EYE_RADIUS = 0.034;
const HIGHLIGHT_RADIUS = 0.013;
const HIGHLIGHT_OFFSET = [0.01, 0.012, 0.022];

const ROSETTE_ROWS = [-0.36, -0.2, -0.04, 0.12, 0.28];
const ROSETTE_ANGLES = [-0.15, 0.55];
const TORSO_RADIUS = 0.2;

const TAIL_SWAY_SPEED = 1.9;
const TAIL_SWAY = 0.26;
const TAIL_LIFT_SPEED = 1.1;
const TAIL_LIFT = 0.08;
const BREATH_SPEED = 2.4;
const BREATH_SCALE = 0.016;
const HEAD_NOD = 0.025;

const TAIL_PATH = [[0, 0.72, -0.46], [0, 0.68, -0.72], [0, 0.55, -0.9], [0, 0.7, -0.95], [0, 0.95, -0.85]];
const TAIL_TIP_PATH = [[0, 0.7, -0.95], [0, 0.95, -0.85]];
const TAIL_BAND_STEPS = [0.3, 0.52, 0.74];

// A group at `pivot` whose parts are authored in native world coordinates and baked relative to the pivot.
function layer(parent, pivot) {
  const group = new Group();
  group.position.set(...pivot.map((v) => v * BODY_SCALE));
  parent.add(group);
  const local = (x, y, z) => [(x - pivot[0]) * BODY_SCALE, (y - pivot[1]) * BODY_SCALE, (z - pivot[2]) * BODY_SCALE];
  const bake = (geo) => geo.translate(-pivot[0], -pivot[1], -pivot[2]).scale(BODY_SCALE, BODY_SCALE, BODY_SCALE);
  return {
    group,
    part: (parts, material, flash = null) => addPart(group, bake(mergeParts(parts)), material, 0, 0, 0, 0, 0, 0, flash),
    detail: (geo, material, [x, y, z]) => addDetail(group, geo.scale(BODY_SCALE, BODY_SCALE, BODY_SCALE), material, ...local(x, y, z)),
  };
}

function rosette(side, angle, z) {
  const y = TORSO_Y + Math.sin(angle) * TORSO_RADIUS * 0.96;
  const x = side * Math.cos(angle) * TORSO_RADIUS * 1.03;
  return { geo: new TorusGeometry(0.042, 0.013, 3, 5), x, y, z, ry: side * HALF_PI, rx: 0, rz: angle * side };
}

function buildRosettes() {
  const parts = [];
  for (const side of [-1, 1]) {
    for (const z of ROSETTE_ROWS) {
      for (const angle of ROSETTE_ANGLES) parts.push(rosette(side, angle + (z > 0 ? 0.1 : 0), z));
    }
  }
  return parts;
}

function buildRearFur(rear, m, flash) {
  const parts = [
    { geo: new CapsuleGeometry(TORSO_RADIUS, 0.62, 4, 8), y: TORSO_Y, z: 0, rx: HALF_PI },
  ];
  for (const sx of [-1, 1]) {
    parts.push(
      { geo: new SphereGeometry(0.2, 8, 6), x: sx * 0.17, y: 0.58, z: -0.36, sy: 1.1, sz: 1.25 },
      { geo: new CapsuleGeometry(0.066, 0.2, 4, 7), x: sx * 0.17, y: 0.3, z: -0.4 },
      { geo: new SphereGeometry(0.1, 7, 5), x: sx * 0.17, y: 0.065, z: -0.34, sy: 0.65, sz: 1.5 },
    );
  }
  rear.part(parts, m.skin, flash);
  rear.part(buildRosettes(), m.hair);
}

function buildHarness(rear, m, flash) {
  const parts = [
    { geo: new TorusGeometry(0.215, 0.034, 4, 12), y: TORSO_Y, z: 0.26 },
    { geo: new TorusGeometry(0.212, 0.026, 4, 12), y: TORSO_Y, z: -0.1 },
    { geo: tube([[-0.2, 0.74, 0.22], [-0.08, 0.86, 0.06], [0.1, 0.84, -0.05], [0.2, 0.72, -0.1]], 0.026, { tubular: 8, radial: 4, endScale: 0.8 }) },
    { geo: tube([[0.2, 0.74, 0.24], [0.26, 0.5, 0.2], [0.2, 0.36, 0.28]], 0.022, { tubular: 5, radial: 4, endScale: 0.4 }) },
    { geo: new SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, HALF_PI * 0.7), y: 0.78, z: 0.2, sy: 0.7 },
  ];
  for (const [x, y, z] of [[-0.2, 0.52, 0.2], [0.17, 0.35, 0.28], [-0.12, 0.8, -0.1]]) {
    parts.push({ geo: new OctahedronGeometry(0.05, 0), x, y, z });
  }
  rear.part(parts, m.cape, flash);
}

function buildFrontFur(chest, m, flash) {
  const parts = [
    { geo: new SphereGeometry(0.22, 9, 7), y: 0.62, z: 0.4, sy: 0.95 },
    { geo: new CapsuleGeometry(0.11, 0.22, 4, 8), y: 0.78, z: 0.54, rx: 0.9 },
    { geo: new SphereGeometry(0.17, 10, 8), y: 0.92, z: 0.68, sz: 1.1 },
    { geo: new SphereGeometry(0.09, 8, 6), y: 0.85, z: 0.83, sy: 0.8, sz: 1.1 },
    { geo: new SphereGeometry(0.07, 7, 5), x: -0.12, y: 0.86, z: 0.74 },
    { geo: new SphereGeometry(0.07, 7, 5), x: 0.12, y: 0.86, z: 0.74 },
  ];
  for (const sx of [-1, 1]) parts.push({ geo: new SphereGeometry(0.06, 6, 5), x: sx * 0.12, y: 1.06, z: 0.6, sx: 0.8, sy: 1.1, sz: 0.6 });
  chest.part(parts, m.skin, flash);
}

function buildFrontMarkings(chest, m) {
  const parts = [{ geo: new SphereGeometry(0.03, 6, 5), y: 0.865, z: 0.925, sx: 1.3, sy: 0.8 }];
  for (const sx of [-1, 1]) {
    parts.push(
      { geo: new ConeGeometry(0.04, 0.09, 5), x: sx * 0.12, y: 1.14, z: 0.6, rz: -sx * 0.12 },
      { geo: new TorusGeometry(0.04, 0.011, 3, 5), x: sx * 0.15, y: 0.98, z: 0.62, ry: sx * HALF_PI },
      { geo: new TorusGeometry(0.036, 0.011, 3, 5), x: sx * 0.2, y: 0.76, z: 0.45, ry: sx * HALF_PI },
    );
  }
  chest.part(parts, m.hair);
}

function buildEyes(chest) {
  const glow = new MeshBasicMaterial({ color: EYE_GLOW });
  const glint = new MeshBasicMaterial({ color: HIGHLIGHT_COLOR });
  const eyes = EYE_POSITIONS.map(([x, y, z]) => ({ geo: new SphereGeometry(EYE_RADIUS, 6, 5), x, y, z }));
  chest.part(eyes, glow).castShadow = false;
  for (const [x, y, z] of EYE_POSITIONS) {
    const [dx, dy, dz] = HIGHLIGHT_OFFSET;
    chest.detail(new SphereGeometry(HIGHLIGHT_RADIUS, 6, 5), glint, [x + dx, y + dy, z + dz]).userData.eyeHighlight = true;
  }
}

function buildCollar(chest, m, flash) {
  const beads = [];
  const count = 8;
  for (let i = 0; i < count; i += 1) {
    const a = (i / (count - 1)) * Math.PI;
    beads.push({ geo: new SphereGeometry(0.032, 5, 4), x: Math.cos(a) * 0.145, y: 0.72 - Math.sin(a) * 0.03, z: 0.5 + Math.sin(a) * 0.1 });
  }
  beads.push({ geo: new ConeGeometry(0.03, 0.09, 5), y: 0.66, z: 0.62, rx: Math.PI });
  chest.part(beads, m.trim, flash);
}

function buildForeleg(parent, m, flash, side) {
  const pivot = [side * SHOULDER_X, SHOULDER_Y, SHOULDER_Z];
  const leg = layer(parent, pivot);
  const [x, y, z] = pivot;
  const fur = [
    { geo: new SphereGeometry(0.12, 7, 5), x, y, z },
    { geo: new CapsuleGeometry(0.075, 0.34, 3, 7), x, y: y - 0.3, z },
    { geo: new SphereGeometry(0.1, 6, 5), x, y: y - 0.55, z: z + 0.04, sy: 0.65, sz: 1.4 },
  ];
  leg.part(fur, m.skin, flash);
  const claws = [-0.04, 0, 0.04].map((dx) => ({ geo: new ConeGeometry(0.017, 0.075, 4), x: x + dx, y: y - 0.575, z: z + 0.15, rx: HALF_PI }));
  leg.part(claws, m.armor, flash);
  return leg.group;
}

function buildTail(rear, m, flash) {
  const tail = layer(rear, TAIL_PIVOT);
  tail.part([{ geo: tube(TAIL_PATH, 0.065, { tubular: 12, radial: 6, endScale: 0.55 }) }], m.skin, flash);
  const tip = [{ geo: tube(TAIL_TIP_PATH, 0.04, { tubular: 5, radial: 6, endScale: 0.8 }) }];
  const bands = TAIL_BAND_STEPS.map((u) => {
    const [px, py, pz] = TAIL_PATH[Math.min(TAIL_PATH.length - 1, Math.round(u * (TAIL_PATH.length - 1)) + 1)];
    return { geo: new TorusGeometry(0.066, 0.013, 4, 8), x: px, y: py, z: pz, rx: 0.6 };
  });
  tail.part([...tip, ...bands], m.hair);
  return tail.group;
}

export function createQuadrupedRig(hero, style, materials) {
  const ringColor = ROLE_RING[hero.role];
  if (ringColor === undefined) throw new Error(`missing appearance: role ring ${hero.role}`);
  const root = new Group();
  const body = new Group();
  root.add(body);
  const flashMeshes = [];

  const rear = layer(body, BODY_PIVOT);
  buildRearFur(rear, materials, flashMeshes);
  buildHarness(rear, materials, flashMeshes);
  const tail = buildTail(body, materials, flashMeshes);
  const chest = layer(body, CHEST_PIVOT);
  buildFrontFur(chest, materials, flashMeshes);
  buildFrontMarkings(chest, materials);
  buildEyes(chest);
  buildCollar(chest, materials, flashMeshes);
  const rightArm = buildForeleg(body, materials, flashMeshes, -1);
  const leftArm = buildForeleg(body, materials, flashMeshes, 1);
  keepLargestCasters(body, MAX_SHADOW_CASTERS);

  return {
    id: hero.id,
    side: 'hero',
    kind: 'hero',
    root,
    body,
    leftArm,
    rightArm,
    orbitals: [],
    flashMeshes,
    ranged: style.ranged,
    attackStyle: style.attackStyle,
    projColor: style.projColor,
    headHeight: HEAD_HEIGHT,
    idle: (t) => {
      tail.rotation.y = Math.sin(t * TAIL_SWAY_SPEED) * TAIL_SWAY;
      tail.rotation.x = Math.sin(t * TAIL_LIFT_SPEED) * TAIL_LIFT;
      const breath = Math.sin(t * BREATH_SPEED);
      chest.group.scale.y = 1 + breath * BREATH_SCALE;
      chest.group.rotation.x = breath * HEAD_NOD;
    },
    ...attachSharedOverlays(root, OVERLAY_RADIUS, OVERLAY_HEIGHT, ringColor),
  };
}
