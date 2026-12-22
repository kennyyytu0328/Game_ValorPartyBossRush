// Shapes for bodies that are not round: lofted torsos, limbs of changing thickness and free vertex sculpting.
// All of them but `fan` are closed; all are smooth-shaded and carry uv, so they take a detail texture and can be buried in each other.
import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, PlaneGeometry, Vector3 } from './vendor/three-slim.js';
import { TAU } from './constants.js';
import { copyOf } from './merge.js';

const POSITION_KEY_SCALE = 1e4;
const LOFT_SEGMENTS = 20;
const LOFT_STEPS = 4;
const LIMB_SEGMENTS = 10;
const LIMB_STEPS = 5;
const SQUARE_EXPONENT = 6;

// For each vertex, the number of the first vertex at the same (rounded) position. A small hash table of numbers, since
// this runs for every part of every model and text keys took most of the time.
function firstAtSamePlace(pos) {
  const mask = 2 ** Math.ceil(Math.log2(pos.count * 2 + 1)) - 1;
  const slots = new Int32Array(mask + 1).fill(-1);
  const grid = Int32Array.from(pos.array, (n) => Math.round(n * POSITION_KEY_SCALE));
  const same = (a, b) => grid[a * 3] === grid[b * 3] && grid[a * 3 + 1] === grid[b * 3 + 1] && grid[a * 3 + 2] === grid[b * 3 + 2];
  return Int32Array.from({ length: pos.count }, (_, i) => {
    let slot = (Math.imul(grid[i * 3], 73856093) ^ Math.imul(grid[i * 3 + 1], 19349663) ^ Math.imul(grid[i * 3 + 2], 83492791)) & mask;
    while (slots[slot] !== -1 && !same(slots[slot], i)) slot = (slot + 1) & mask;
    if (slots[slot] === -1) slots[slot] = i;
    return slots[slot];
  });
}

// Smooth normals shared by every vertex at the same position, weighted by face area, so uv seams never show.
export function smoothNormals(geo) {
  const pos = geo.attributes.position;
  const first = firstAtSamePlace(pos);
  const sums = new Float64Array(pos.count * 3);
  const index = geo.index ? geo.index.array : first.map((_, i) => i);
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(pos, index[i]);
    b.fromBufferAttribute(pos, index[i + 1]).sub(a);
    c.fromBufferAttribute(pos, index[i + 2]).sub(a);
    b.cross(c);
    for (let k = 0; k < 3; k += 1) {
      const at = first[index[i + k]] * 3;
      sums[at] += b.x;
      sums[at + 1] += b.y;
      sums[at + 2] += b.z;
    }
  }
  const normals = new Float32Array(pos.count * 3);
  first.forEach((from, i) => {
    a.fromArray(sums, from * 3);
    if (a.lengthSq() > 0) a.normalize(); else a.set(0, 1, 0);
    a.toArray(normals, i * 3);
  });
  geo.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  return geo;
}

// Copy of a geometry with move(v) applied to every vertex. move must depend on the position only, so seams stay shut.
export function sculpt(geometry, move) {
  const geo = copyOf(geometry);
  const pos = geo.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    move(v);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.boundingBox = null; // a copy also carries the source's bounds, which no longer fit
  geo.boundingSphere = null;
  return smoothNormals(geo);
}

// Skins a list of rings ([Vector3], all the same length, the last point repeating the first) and closes both ends.
function skin(rings) {
  const segs = rings[0].length - 1;
  const middle = (ring) => ring.slice(0, segs).reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(segs);
  const flat = (centre) => Array.from({ length: segs + 1 }, () => centre);
  const all = [flat(middle(rings[0])), ...rings, flat(middle(rings[rings.length - 1]))];
  const uv = all.flatMap((ring, r) => ring.map((_, i) => [i / segs, r / (all.length - 1)])).flat();
  const index = [];
  for (let r = 0; r < all.length - 1; r += 1) {
    for (let i = 0; i < segs; i += 1) {
      const p = r * (segs + 1) + i;
      const q = p + segs + 1;
      if (r > 0) index.push(p, p + 1, q);
      if (r < all.length - 2) index.push(p + 1, q + 1, q);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(all.flat().flatMap((p) => p.toArray()), 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return smoothNormals(geo);
}

// Smooth curve through evenly spaced values, read at u in [0, list.length - 1]. The slope at a value is the harmonic
// mean of the steps either side, or 0 at a peak, so the curve never overshoots what the list says.
function eased(list, u) {
  const step = (i) => list[i + 1] - list[i];
  const slope = (i) => {
    if (i === 0) return step(0);
    if (i === list.length - 1) return step(i - 1);
    const [before, after] = [step(i - 1), step(i)];
    return before * after > 0 ? (2 * before * after) / (before + after) : 0;
  };
  const i = Math.min(list.length - 2, Math.floor(u));
  const t = u - i;
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * list[i] + (t3 - 2 * t2 + t) * slope(i) + (3 * t2 - 2 * t3) * list[i + 1] + (t3 - t2) * slope(i + 1);
}

const superellipse = (angle, squareness) => {
  const power = 2 / (2 + squareness * SQUARE_EXPONENT);
  const bend = (n) => Math.sign(n) * Math.abs(n) ** power;
  return [bend(Math.cos(angle)), bend(Math.sin(angle))];
};

// Body from horizontal sections, bottom to top: { y, rx, rz, x, z, squareness }. x and z move the section's centre,
// squareness 0 is an ellipse and 1 almost a box. Sections are eased into each other.
export function loft(sections, { segs = LOFT_SEGMENTS, steps = LOFT_STEPS } = {}) {
  const column = (name, fallback = 0) => sections.map((s) => s[name] ?? fallback);
  const [ys, rxs, rzs, xs, zs, squares] = [column('y'), column('rx'), column('rz'), column('x'), column('z'), column('squareness')];
  const rings = Array.from({ length: (sections.length - 1) * steps + 1 }, (_, r) => {
    const u = r / steps;
    const i = Math.min(sections.length - 2, Math.floor(u));
    const y = ys[i] + (ys[i + 1] - ys[i]) * (u - i);
    const [rx, rz, x, z, square] = [rxs, rzs, xs, zs, squares].map((list) => eased(list, u));
    return Array.from({ length: segs + 1 }, (_unused, k) => {
      const [c, s] = superellipse(-((k % segs) / segs) * TAU, square);
      return new Vector3(x + c * rx, y, z + s * rz);
    });
  });
  return skin(rings);
}

// Fan hinged at the origin, opening upwards (+Y) over `sweep` radians and facing +Z: a fish fin, a scallop, a shoulder
// guard. u runs from -1 to 1 across it and `out` from 0 at the hinge to 1 at the rim; radiusAt(u) shapes the rim and
// liftAt(u, out) moves the surface along z. It is one sheet: draw it double-sided or back it with another part.
export function fan({ sweep, radiusAt, liftAt = () => 0, segs = 16, rows = 4 }) {
  return sculpt(new PlaneGeometry(2, 1, segs, rows), (v) => {
    const [u, out] = [v.x, v.y + 0.5];
    const reach = radiusAt(u) * out;
    v.set(Math.sin((u * sweep) / 2) * reach, Math.cos((u * sweep) / 2) * reach, liftAt(u, out));
  });
}

// Limb along [x, y, z] points with one radius per point: a number, or [along `side`, across it] for a flattened limb.
// `side` must not be parallel to the path.
export function limb(points, radii, { segs = LIMB_SEGMENTS, steps = LIMB_STEPS, side = [1, 0, 0] } = {}) {
  if (radii.length !== points.length) throw new Error('limb needs one radius per point');
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const wide = radii.map((r) => (Array.isArray(r) ? r[0] : r));
  const deep = radii.map((r) => (Array.isArray(r) ? r[1] : r));
  const count = (points.length - 1) * steps;
  const rings = Array.from({ length: count + 1 }, (_, r) => {
    const t = r / count;
    const [centre, forward] = [curve.getPoint(t), curve.getTangent(t)];
    const across = new Vector3(...side).addScaledVector(forward, -forward.dot(new Vector3(...side))).normalize();
    const up = new Vector3().crossVectors(forward, across);
    const [a, b] = [eased(wide, r / steps), eased(deep, r / steps)];
    return Array.from({ length: segs + 1 }, (_unused, k) => {
      const angle = ((k % segs) / segs) * TAU;
      return centre.clone().addScaledVector(across, Math.cos(angle) * a).addScaledVector(up, Math.sin(angle) * b);
    });
  });
  return skin(rings);
}
