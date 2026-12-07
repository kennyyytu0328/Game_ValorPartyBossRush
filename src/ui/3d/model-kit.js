// Sculpting helpers shared by the boss, minion and hero builders.
import {
  AdditiveBlending, CatmullRomCurve3, ConeGeometry, ExtrudeGeometry, Group, LatheGeometry, OctahedronGeometry, Shape, SphereGeometry,
  Sprite, SpriteMaterial, TubeGeometry, Vector2, Vector3,
} from './vendor/three-slim.js';
import { mat, addDetail, addPart } from './model-parts.js';
import { mergeParts } from './merge.js';
import { createGlowTexture, seededRand } from './textures/core.js';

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
export function vertexMesh(parent, parts, opts, flash = null) {
  const { baseColor, flat = false, roughness = 0.75, metalness = 0.05, emissive = 0x000000, emissiveIntensity = 0 } = opts;
  const material = mat(0xffffff, { roughness, metalness, flat, emissive, emissiveIntensity });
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

// Octahedral crystals that float round the unit on a circle of radius `orbit` at height `y` (the battle loop
// moves them in x / z only), each with a glow halo. `offset` shifts the ring by a fraction of one step.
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
