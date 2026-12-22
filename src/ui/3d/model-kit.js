// Sculpting helpers shared by the boss, minion and hero builders.
import {
  AdditiveBlending, BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, LatheGeometry,
  OctahedronGeometry, Shape, SphereGeometry, Sprite, SpriteMaterial, TubeGeometry, Vector2, Vector3,
} from './vendor/three-slim.js';
import { mat, addDetail, addPart } from './model-parts.js';
import { mergeParts } from './merge.js';
import { createGlowTexture, seededRand } from './textures/core.js';
import { createDetailTexture } from './textures/detail.js';

const LATHE_SEGMENTS = 16;
const TUBE_TUBULAR = 16;
const TUBE_RADIAL = 8;
const MEMBRANE_DEPTH = 0.04;
const POSITION_KEY_SCALE = 1e4;
const EYE_SEGMENTS = [8, 6];
const IRIS_SCALE = 0.62;
const IRIS_PUSH = 0.55;
const PUPIL_SCALE = 0.3;
const PUPIL_PUSH = 0.95;
const DETAIL_BUMP = 0.06;
const EYE_WHITE = 0xf4f4ee;
const EYE_PUPIL = 0x0a0a0e;

// Surface of revolution around the Y axis; profile is [radius, y] pairs.
export function lathe(profile, segments = LATHE_SEGMENTS) {
  return new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments);
}

// Averages normals over vertices at the same position (the duplicated seam column and a collapsed
// tip ring). A group whose normals cancel out falls back to `fallback`, so no normal is zero-length.
function weldNormals(geo, fallback) {
  const normal = geo.attributes.normal;
  const groups = new Map();
  for (let i = 0; i < normal.count; i += 1) {
    const key = positionKey(geo.attributes.position, i);
    if (!groups.has(key)) groups.set(key, { indices: [], sum: new Vector3() });
    const group = groups.get(key);
    group.indices.push(i);
    group.sum.add(new Vector3().fromBufferAttribute(normal, i));
  }
  for (const { indices, sum } of groups.values()) {
    const n = sum.lengthSq() > 0 ? sum.normalize() : fallback;
    for (const i of indices) normal.setXYZ(i, n.x, n.y, n.z);
  }
  normal.needsUpdate = true;
}

// Tube along a Catmull-Rom curve. Radius shrinks linearly to radius * endScale at the last point.
// Both ends are open (no caps): bury them inside another part, or taper to a small non-zero endScale.
export function tube(points, radius, { tubular = TUBE_TUBULAR, radial = TUBE_RADIAL, endScale = 1 } = {}) {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
  const geo = new TubeGeometry(curve, tubular, radius, radial, false);
  const pos = geo.attributes.position;
  const perRing = radial + 1;
  const v = new Vector3();
  for (let ring = 0; ring <= tubular; ring += 1) {
    const t = ring / tubular;
    const scale = 1 + (endScale - 1) * t;
    const centre = curve.getPointAt(t);
    for (let j = 0; j < perRing; j += 1) {
      const i = ring * perRing + j;
      v.fromBufferAttribute(pos, i).sub(centre).multiplyScalar(scale).add(centre);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  weldNormals(geo, curve.getTangentAt(1));
  return geo;
}

// Flat extruded outline ([x, y] pairs) for wings, cloaks, blades, fins and crests.
export function membrane(outline, depth = MEMBRANE_DEPTH) {
  const shape = new Shape(outline.map(([x, y]) => new Vector2(x, y)));
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

// Integer quantisation: "+ 0" folds -0 into 0, so a seam at -1e-16 and its twin at 0 share a key.
function quantise(n) {
  return Math.round(n * POSITION_KEY_SCALE) + 0;
}

function positionKey(pos, i) {
  return `${quantise(pos.getX(i))},${quantise(pos.getY(i))},${quantise(pos.getZ(i))}`;
}

// Groups vertex indices by position; a group's direction is the sum of its vertex normals.
function coincidentGroups(geo) {
  const pos = geo.attributes.position;
  const normal = geo.attributes.normal;
  const groups = new Map();
  for (let i = 0; i < pos.count; i += 1) {
    const key = positionKey(pos, i);
    if (!groups.has(key)) groups.set(key, { indices: [], dir: new Vector3() });
    const group = groups.get(key);
    group.indices.push(i);
    group.dir.add(new Vector3().fromBufferAttribute(normal, i));
  }
  return [...groups.values()];
}

// Returns a copy displaced along its normals by a seeded amount in [-amount, amount].
// Vertices at the same position share one direction and one amount, so seams never open.
export function jitter(geometry, amount, seed) {
  const geo = geometry.clone();
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const rand = seededRand(seed);
  const pos = geo.attributes.position;
  const v = new Vector3();
  for (const { indices, dir } of coincidentGroups(geo)) {
    const push = (rand() * 2 - 1) * amount;
    if (dir.lengthSq() === 0) continue;
    dir.normalize().multiplyScalar(push);
    for (const i of indices) {
      v.fromBufferAttribute(pos, i).add(dir);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// White, iris and pupil facing +Z. Never casts shadows; emissive iris when glow > 0.
export function eye(parent, { x, y, z, radius, iris, glow = 0 }) {
  const group = new Group();
  group.position.set(x, y, z);
  const ball = (r) => new SphereGeometry(r, ...EYE_SEGMENTS);
  addDetail(group, ball(radius), mat(EYE_WHITE, { roughness: 0.35, metalness: 0 }), 0, 0, 0);
  const irisMat = mat(iris, { roughness: 0.4, metalness: 0, emissive: glow > 0 ? iris : 0x000000, emissiveIntensity: glow });
  addDetail(group, ball(radius * IRIS_SCALE), irisMat, 0, 0, radius * IRIS_PUSH);
  addDetail(group, ball(radius * PUPIL_SCALE), mat(EYE_PUPIL, { roughness: 0.3, metalness: 0 }), 0, 0, radius * PUPIL_PUSH);
  group.userData.irisMaterial = irisMat; // bosses that change look (fallen angel) recolour it
  parent.add(group);
  return group;
}

// Soft additive halo. Sprites have no emissive, so dimLockedRig hides them via userData.isGlow.
export function glowSprite(colorHex, size) {
  const material = new SpriteMaterial({
    map: createGlowTexture(),
    color: colorHex,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const sprite = new Sprite(material);
  sprite.scale.set(size, size, 1);
  sprite.userData.isGlow = true;
  return sprite;
}

export const lerp = (a, b, u) => a + (b - a) * u;

// Radius of a [radius, y] outline at height y (the top radius above the outline).
export function radiusAt(profile, y) {
  for (let i = 1; i < profile.length; i += 1) {
    const [a, b] = [profile[i - 1], profile[i]];
    if (y <= b[1]) return lerp(a[0], b[0], (y - a[1]) / (b[1] - a[1]));
  }
  return profile[profile.length - 1][0];
}

// Point on a [radius, y] outline where the chosen axis (0 = radius, 1 = y) equals value.
export function sampleProfile(profile, axis, value) {
  for (let i = 1; i < profile.length; i += 1) {
    const [a, b] = [profile[i - 1], profile[i]];
    if (value <= b[axis]) {
      const u = (value - a[axis]) / (b[axis] - a[axis]);
      return [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
    }
  }
  return profile[profile.length - 1];
}

// Half-ellipse outline (bottom to top) for a boulder or belly lathe.
export function blobProfile(rx, ry, rings) {
  const points = [];
  for (let i = 0; i <= rings; i += 1) {
    const a = (Math.PI * i) / rings;
    points.push([Math.sin(a) * rx, -Math.cos(a) * ry]);
  }
  return points;
}

// Ellipsoid of revolution as a lathe, with a small seeded wobble.
export function blob(rx, ry, { rings = 10, segs = 18, amount = 0.04, seed = 1 } = {}) {
  return jitter(lathe(blobProfile(rx, ry, rings), segs), amount, seed);
}

// One mesh from many parts, coloured by its vertices and flashable like any addPart mesh.
// opts.baseColor is the colour the body mostly shows, so the hit flash can be damped by its brightness.
// opts.opacity below 1 makes it see-through and opts.side sets which faces are drawn (fins).
// opts.detail names a surface texture (textures/detail.js) laid over the vertex colours, raised by opts.bump.
export function vertexMesh(parent, parts, opts, flash = null) {
  const { baseColor, flat = false, roughness = 0.75, metalness = 0.05, emissive = 0x000000, emissiveIntensity = 0, detail = null, bump = DETAIL_BUMP, opacity = 1, side } = opts;
  const map = detail ? createDetailTexture(detail) : null;
  const material = mat(0xffffff, { roughness, metalness, flat, emissive, emissiveIntensity, map, bumpMap: map, bumpScale: bump, opacity, transparent: opacity < 1, side });
  material.vertexColors = true;
  material.userData.baseColor = baseColor;
  return addPart(parent, mergeParts(parts), material, 0, 0, 0, 0, 0, 0, flash);
}

// Rotation (rx, ry; use with rz = 0 and the merge order YXZ) that turns a part's +Y axis onto a direction.
export function aim(dx, dy, dz) {
  const length = Math.hypot(dx, dy, dz);
  return { rx: Math.acos(dy / length), ry: Math.atan2(dx, dz) };
}

// Merge part for a cone whose base sits at `base` and whose tip lies `length` along `dir`.
export function coneAlong(base, dir, length, radius, sides, color) {
  const norm = Math.hypot(...dir);
  const unit = dir.map((d) => d / norm);
  const [x, y, z] = base.map((b, i) => b + (unit[i] * length) / 2);
  return { geo: new ConeGeometry(radius, length, sides), x, y, z, ...aim(...unit), color };
}

const RING_STRETCH = 1.5;

// Octahedral crystals that float round the unit on a circle of radius `orbit`, each with a glow halo. `y` is only
// where they start: the battle loop and showcases (stepOrbitals) then set the height themselves (about 1.4 to 1.9),
// so clearance has to come from the radius. `offset` shifts the ring by a fraction of one step.
export function orbitRing(parent, orbitals, { count, orbit, y, size, material, halo, offset = 0 }) {
  for (let i = 0; i < count; i += 1) {
    const angle = ((i + offset) / count) * Math.PI * 2;
    const crystal = addDetail(parent, new OctahedronGeometry(size, 0), material, Math.cos(angle) * orbit, y, Math.sin(angle) * orbit);
    crystal.scale.y = RING_STRETCH;
    crystal.userData.orbitAngle = angle;
    crystal.userData.orbitRadius = orbit;
    crystal.add(glowSprite(...halo));
    orbitals.push(crystal);
  }
}

// ---- bat wing ---------------------------------------------------------------------------------------
// A wing is described in its own plane (x outward, y up) by `shape`:
//   outline     [x, y] points: root, tip, notch, tip, notch, tip, notch, tip, wrist, elbow, shoulder
//               (tips are finger ends from the body outward in the order the trailing edge visits them)
//   armBones    [x, y, z] points from the shoulder through the elbow to the wrist
//   fingerTips  [x, y] finger ends, leading finger first
// `web` tunes the membrane (edgeSteps, curveSteps, rings, boneSpan, billow, edgeDarken, and an optional cup);
// `colours` holds near (at a bone), far (between bones) and edge (the trailing edge). Mirror with side = -1.
// `cup` curls the outer wing backward (-z) by cup * (x / reach)^2, so a folded wing is not one flat plane;
// batWingBones takes the same `cup` so the bones stay on the web.
const FINGER_Z = -0.2;
const FINGER_MID_LIFT = 0.04;
const SCALLOP_CONTROLS = [1, 3, 5];
const BONE_TIP_RADIUS = { arm: 0.65, finger: 0.35 };
const BONE_CLAW = { radius: 0.045, length: 0.2, sides: 4, drop: 0.05, lean: 0.5 };
const WRIST_CLAW = { radius: 0.07, length: 0.34, sides: 5, lift: 0.1, lean: 0.8 };
const EDGE_POWER = 3;
const EDGE_WEIGHT = 2;

const quadratic = (a, c, b, u) => [0, 1].map((k) => (1 - u) ** 2 * a[k] + 2 * (1 - u) * u * c[k] + u * u * b[k]);

// Trailing edge from the body to the leading finger: straight to the first tip, then a curved scallop between tips.
function webEdge(outline, web) {
  const o = outline;
  const edge = Array.from({ length: web.edgeSteps }, (_, i) => [lerp(o[0][0], o[1][0], i / web.edgeSteps), lerp(o[0][1], o[1][1], i / web.edgeSteps)]);
  for (const i of SCALLOP_CONTROLS) {
    for (let step = 0; step < web.curveSteps; step += 1) edge.push(quadratic(o[i], o[i + 1], o[i + 2], step / web.curveSteps));
  }
  return [...edge, o[7]];
}

function segmentDistance([px, py], [ax, ay], [bx, by]) {
  const [dx, dy] = [bx - ax, by - ay];
  const u = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + u * dx), py - (ay + u * dy));
}

const wristOf = (shape) => shape.armBones[shape.armBones.length - 1];

// Backward displacement at wing-plane distance x: zero at the shoulder, `cup` at the outermost point.
function cupAt(shape, cup, x) {
  if (!cup) return 0;
  const reach = Math.max(...shape.outline.map(([px]) => px));
  return -cup * (x / reach) ** 2;
}

function webShade(shape, web, colours, point, ring) {
  const wrist = wristOf(shape);
  const [shoulder, elbow] = shape.armBones;
  const bones = [[shoulder, elbow], [elbow, wrist], ...shape.fingerTips.map((tip) => [wrist, tip])];
  const near = Math.min(1, Math.min(...bones.map(([a, b]) => segmentDistance(point, a, b))) / web.boneSpan);
  const colour = new Color(colours.near).lerp(new Color(colours.far), near);
  colour.lerp(new Color(colours.edge), (ring / web.rings) ** EDGE_POWER * web.edgeDarken * EDGE_WEIGHT);
  return { colour, near };
}

// Vertex-coloured membrane: a fan of rings from the wrist out to the scalloped edge, plus the small patch between
// wrist, elbow and body. Dark where it meets a bone, lighter between bones, darker toward the trailing edge, and
// bulging backward (-z) between the bones so the light changes across it.
export function batWingWeb(side, shape, web, colours) {
  const o = shape.outline;
  const wrist = wristOf(shape);
  const edge = webEdge(o, web);
  const positions = [];
  const shades = [];
  const index = [];
  const push = (point, ring) => {
    const { colour, near } = webShade(shape, web, colours, point, ring);
    positions.push(side * point[0], point[1], -web.billow * near + cupAt(shape, web.cup, point[0]));
    shades.push(colour.r, colour.g, colour.b);
    return positions.length / 3 - 1;
  };
  const hub = push(wrist, 0);
  let previous = edge.map(() => hub);
  for (let ring = 1; ring <= web.rings; ring += 1) {
    const f = ring / web.rings;
    const row = edge.map(([x, y]) => push([lerp(wrist[0], x, f), lerp(wrist[1], y, f)], ring));
    for (let k = 0; k < edge.length - 1; k += 1) index.push(previous[k], row[k], row[k + 1], previous[k], row[k + 1], previous[k + 1]);
    previous = row;
  }
  const [e, root, back] = [push(o[9], 1), push(o[10], 1), push(o[0], 1)];
  index.push(hub, e, root, hub, root, back, hub, back, previous[0]);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(shades, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Merge parts for the wing's skeleton: the arm bone, a bone and a claw tip per finger, and a claw at the wrist.
export function batWingBones(side, shape, {
  bone, claw, armRadius = 0.13, fingerRadius = 0.06, cup = 0,
}) {
  const flip = ([x, y, z = 0]) => [side * x, y, z + cupAt(shape, cup, x)];
  const wrist = wristOf(shape);
  const bones = [{ geo: tube(shape.armBones.map(flip), armRadius, { tubular: 10, radial: 6, endScale: BONE_TIP_RADIUS.arm }), x: 0, y: 0, z: 0, color: bone }];
  for (const [tx, ty] of shape.fingerTips) {
    const mid = [lerp(wrist[0], tx, 0.5), lerp(wrist[1], ty, 0.5) + FINGER_MID_LIFT, FINGER_Z];
    const path = [flip([wrist[0], wrist[1], FINGER_Z]), flip(mid), flip([tx, ty, FINGER_Z])];
    bones.push({ geo: tube(path, fingerRadius, { tubular: 6, radial: 5, endScale: BONE_TIP_RADIUS.finger }), x: 0, y: 0, z: 0, color: bone });
    bones.push({ geo: new ConeGeometry(BONE_CLAW.radius, BONE_CLAW.length, BONE_CLAW.sides), x: side * tx, y: ty - BONE_CLAW.drop, z: FINGER_Z + cupAt(shape, cup, tx), rz: -side * BONE_CLAW.lean, color: claw });
  }
  bones.push({ geo: new ConeGeometry(WRIST_CLAW.radius, WRIST_CLAW.length, WRIST_CLAW.sides), x: side * wrist[0], y: wrist[1] + WRIST_CLAW.lift, z: FINGER_Z + cupAt(shape, cup, wrist[0]), rz: -side * WRIST_CLAW.lean, color: claw });
  return bones;
}
