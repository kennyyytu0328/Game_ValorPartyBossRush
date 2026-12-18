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

const BODY_SCALE = 1.5;
const HEAD_HEIGHT = 2.15;
const OVERLAY_RADIUS = 0.85;
const OVERLAY_HEIGHT = 1.9;
const MAX_SHADOW_CASTERS = 4;

const HALF_PI = Math.PI / 2;
const TORSO_Y = 0.5;
const TORSO_RADIUS = 0.2;
const TORSO_LENGTH = 0.52;
const SHOULDER_Y = 0.52;
const SHOULDER_X = 0.18;
const SHOULDER_Z = 0.3;
const CHEST_PIVOT = [0, 0.5, 0.3];
const TAIL_PIVOT = [0, 0.55, -0.42];
const BODY_PIVOT = [0, 0, 0];

const EYE_GLOW = 0x9bff7a;
const HIGHLIGHT_COLOR = 0xffffff;
const EYE_POSITIONS = [[-0.09, 0.77, 0.82], [0.09, 0.77, 0.82]];
const EYE_RADIUS = 0.034;
const HIGHLIGHT_RADIUS = 0.013;
const HIGHLIGHT_OFFSET = [0.01, 0.012, 0.022];

const SPOT_ROWS = [-0.34, -0.2, -0.06, 0.08, 0.22, 0.34];
const SPOT_ANGLES = [-0.2, 0.5];

const TAIL_SWAY_SPEED = 1.9;
const TAIL_SWAY = 0.22;
const TAIL_LIFT_SPEED = 1.1;
const TAIL_LIFT = 0.06;
const BREATH_SPEED = 2.4;
const BREATH_SCALE = 0.016;
const HEAD_NOD = 0.025;

const TAIL_PATH = [[0, 0.55, -0.4], [0, 0.5, -0.68], [0, 0.3, -0.86], [0.14, 0.14, -0.92], [0.3, 0.1, -0.76]];
const TAIL_TIP_PATH = [[0.14, 0.14, -0.92], [0.3, 0.1, -0.76]];
const TAIL_BAND_INDEXES = [1, 2, 3];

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

// A flat solid spot lying on a side surface (faces +-X).
const flatSpot = (side, x, y, z, size = 0.04) => ({
  geo: new SphereGeometry(size, 5, 3), x: side * x, y, z, sx: 0.35, sy: 1, sz: 1.25,
});

function flankSpots() {
  const parts = [];
  for (const side of [-1, 1]) {
    for (const z of SPOT_ROWS) {
      for (const angle of SPOT_ANGLES) {
        const a = angle + (z > 0.2 ? 0.15 : 0);
        parts.push(flatSpot(side, Math.cos(a) * TORSO_RADIUS * 1.0, TORSO_Y + Math.sin(a) * TORSO_RADIUS * 0.96, z));
      }
    }
    parts.push(flatSpot(side, 0.3, 0.5, -0.3, 0.05), flatSpot(side, 0.18, 0.2, -0.33, 0.032));
  }
  return parts;
}

function buildRearFur(rear, m, flash) {
  const parts = [
    { geo: new CapsuleGeometry(TORSO_RADIUS, TORSO_LENGTH, 4, 8), y: TORSO_Y, z: 0, rx: HALF_PI },
  ];
  for (const sx of [-1, 1]) {
    parts.push(
      { geo: new SphereGeometry(0.2, 8, 6), x: sx * 0.17, y: 0.44, z: -0.3, sy: 1.0, sz: 1.2 },
      { geo: new CapsuleGeometry(0.085, 0.1, 3, 7), x: sx * 0.17, y: 0.22, z: -0.34 },
      { geo: new SphereGeometry(0.125, 7, 5), x: sx * 0.17, y: 0.075, z: -0.28, sx: 1.2, sy: 0.6, sz: 1.5 },
    );
  }
  rear.part(parts, m.skin, flash);
  rear.part(flankSpots(), m.hair);
}

function buildHarness(rear, m, flash) {
  // A broken ring over the shoulders (open under the belly), a diagonal vine and moss tufts: no full hoops.
  const parts = [
    { geo: new TorusGeometry(0.215, 0.034, 4, 12, Math.PI * 1.5), y: TORSO_Y, z: 0.24, rz: -Math.PI / 4 },
    { geo: tube([[-0.2, 0.6, 0.2], [-0.08, 0.72, 0.04], [0.1, 0.7, -0.06], [0.2, 0.58, -0.12]], 0.026, { tubular: 8, radial: 4, endScale: 0.8 }) },
    { geo: tube([[0.2, 0.6, 0.22], [0.25, 0.4, 0.2], [0.2, 0.28, 0.26]], 0.022, { tubular: 5, radial: 4, endScale: 0.4 }) },
    { geo: new SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, HALF_PI * 0.7), y: 0.64, z: 0.2, sy: 0.7 },
  ];
  for (const [x, y, z] of [[-0.2, 0.4, 0.2], [0.17, 0.28, 0.26], [-0.12, 0.66, -0.12]]) {
    parts.push({ geo: new OctahedronGeometry(0.05, 0), x, y, z });
  }
  rear.part(parts, m.cape, flash);
}

function buildFrontFur(chest, m, flash) {
  const parts = [
    { geo: new SphereGeometry(0.22, 9, 7), y: 0.5, z: 0.36, sy: 0.95 },
    { geo: new CapsuleGeometry(0.11, 0.12, 4, 8), y: 0.6, z: 0.5, rx: 1.15 },
    // Broad, flat head with whisker-pad cheeks and a short wide muzzle.
    { geo: new SphereGeometry(0.17, 10, 8), y: 0.74, z: 0.66, sx: 1.2, sy: 0.85, sz: 1.1 },
    { geo: new SphereGeometry(0.075, 8, 6), y: 0.69, z: 0.82, sx: 1.3, sy: 0.75 },
    { geo: new SphereGeometry(0.075, 7, 5), x: -0.13, y: 0.69, z: 0.74 },
    { geo: new SphereGeometry(0.075, 7, 5), x: 0.13, y: 0.69, z: 0.74 },
  ];
  // Short, rounded ears set wide on the head.
  for (const sx of [-1, 1]) parts.push({ geo: new SphereGeometry(0.06, 6, 5), x: sx * 0.15, y: 0.86, z: 0.6, sx: 0.9, sy: 0.9, sz: 0.5 });
  chest.part(parts, m.skin, flash);
}

function buildFrontMarkings(chest, m) {
  const parts = [
    { geo: new SphereGeometry(0.03, 6, 5), y: 0.715, z: 0.9, sx: 1.4, sy: 0.8 },
    { geo: new SphereGeometry(0.022, 5, 4), x: 0, y: 0.88, z: 0.7, sx: 1.5 },
    { geo: new SphereGeometry(0.02, 5, 4), x: -0.06, y: 0.87, z: 0.68, sx: 1.5 },
    { geo: new SphereGeometry(0.02, 5, 4), x: 0.06, y: 0.87, z: 0.68, sx: 1.5 },
  ];
  for (const sx of [-1, 1]) {
    parts.push(
      { geo: new SphereGeometry(0.043, 6, 5), x: sx * 0.15, y: 0.865, z: 0.575, sx: 0.9, sy: 0.9, sz: 0.4 },
      flatSpot(sx, 0.2, 0.74, 0.7, 0.03),
      flatSpot(sx, 0.17, 0.66, 0.78, 0.024),
      flatSpot(sx, 0.2, 0.52, 0.42, 0.045),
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

// A loose strand of bone beads hanging across the chest, not a collar.
function buildBeadStrand(chest, m, flash) {
  const beads = [];
  const count = 6;
  for (let i = 0; i < count; i += 1) {
    const u = i / (count - 1);
    beads.push({ geo: new SphereGeometry(0.034, 5, 4), x: -0.16 + u * 0.2, y: 0.56 - Math.sin(u * Math.PI) * 0.1 - u * 0.1, z: 0.5 + u * 0.1 });
  }
  beads.push({ geo: new ConeGeometry(0.03, 0.09, 5), x: 0.04, y: 0.36, z: 0.6, rx: Math.PI });
  chest.part(beads, m.trim, flash);
}

function buildForeleg(parent, m, flash, side) {
  const pivot = [side * SHOULDER_X, SHOULDER_Y, SHOULDER_Z];
  const leg = layer(parent, pivot);
  const [x, y, z] = pivot;
  const fur = [
    { geo: new SphereGeometry(0.13, 7, 5), x, y, z },
    { geo: new CapsuleGeometry(0.09, 0.2, 3, 7), x, y: y - 0.2, z },
    { geo: new SphereGeometry(0.13, 6, 5), x, y: y - 0.44, z: z + 0.04, sx: 1.2, sy: 0.6, sz: 1.5 },
  ];
  leg.part(fur, m.skin, flash);
  leg.part([flatSpot(side, 0.04, y - 0.12, z, 0.03), flatSpot(side, 0.04, y - 0.28, z + 0.01, 0.026)].map((p) => ({ ...p, x: x + p.x })), m.hair);
  const claws = [-0.05, 0, 0.05].map((dx) => ({ geo: new ConeGeometry(0.019, 0.08, 4), x: x + dx, y: y - 0.46, z: z + 0.18, rx: HALF_PI }));
  leg.part(claws, m.armor, flash);
  return leg.group;
}

function buildTail(parent, m, flash) {
  const tail = layer(parent, TAIL_PIVOT);
  tail.part([{ geo: tube(TAIL_PATH, 0.07, { tubular: 12, radial: 6, endScale: 0.6 }) }], m.skin, flash);
  const tip = [{ geo: tube(TAIL_TIP_PATH, 0.044, { tubular: 5, radial: 6, endScale: 0.85 }) }];
  const bands = TAIL_BAND_INDEXES.map((i) => {
    const [px, py, pz] = TAIL_PATH[i];
    return { geo: new TorusGeometry(0.07, 0.014, 4, 8), x: px, y: py, z: pz, rx: 0.9 };
  });
  tail.part([...tip, ...bands], m.hair);
  return tail.group;
}

// Builds the whole cat under `body` (also what a static trapped-jaguar prop needs).
// Returns the pivots a rig animates: the tail, the chest group and the two front legs.
export function buildJaguarBody(body, materials, flashMeshes = []) {
  const rear = layer(body, BODY_PIVOT);
  buildRearFur(rear, materials, flashMeshes);
  buildHarness(rear, materials, flashMeshes);
  const tail = buildTail(body, materials, flashMeshes);
  const chest = layer(body, CHEST_PIVOT);
  buildFrontFur(chest, materials, flashMeshes);
  buildFrontMarkings(chest, materials);
  buildEyes(chest);
  buildBeadStrand(chest, materials, flashMeshes);
  const rightArm = buildForeleg(body, materials, flashMeshes, -1);
  const leftArm = buildForeleg(body, materials, flashMeshes, 1);
  return { tail, chest: chest.group, rightArm, leftArm };
}

export function createQuadrupedRig(hero, style, materials) {
  const ringColor = ROLE_RING[hero.role];
  if (ringColor === undefined) throw new Error(`missing appearance: role ring ${hero.role}`);
  const root = new Group();
  const body = new Group();
  root.add(body);
  const flashMeshes = [];
  const { tail, chest, rightArm, leftArm } = buildJaguarBody(body, materials, flashMeshes);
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
      chest.scale.y = 1 + breath * BREATH_SCALE;
      chest.rotation.x = breath * HEAD_NOD;
    },
    ...attachSharedOverlays(root, OVERLAY_RADIUS, OVERLAY_HEIGHT, ringColor),
  };
}
