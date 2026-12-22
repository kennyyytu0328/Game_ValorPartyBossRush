// One smooth skin over several overlapping shapes. The shapes are signed distance fields (negative inside) joined with a
// soft fillet, so a haunch flows into the belly instead of sitting on it like a ball. `meshField` turns the field into a
// geometry; `decal` lays a flat marking (a spot, an iris) exactly on that surface. Everything is deterministic.
import { BufferGeometry, Float32BufferAttribute, Vector3 } from './vendor/three-slim.js';
import { TAU } from './constants.js';

const GRADIENT_STEP = 1e-3;
// Shapes that never change are worked out on first use and kept: every rig merges copies of them.
export const once = (build) => {
  let made = null;
  return () => { made ??= build(); return made; };
};

const PROJECT_STEPS = 4;
const SEAM_STEPS = 12;
const CELL_CORNERS = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1, (i >> 1) & 1, i >> 2]);
const CELL_EDGES = CELL_CORNERS.flatMap((_, a) => [1, 2, 4].filter((bit) => !(a & bit)).map((bit) => [a, a | bit]));

export function ellipsoid([cx, cy, cz], [rx, ry, rz]) {
  return (x, y, z) => {
    const [dx, dy, dz] = [(x - cx) / rx, (y - cy) / ry, (z - cz) / rz];
    const k = Math.hypot(dx, dy, dz);
    const slope = Math.hypot(dx / rx, dy / ry, dz / rz);
    return slope === 0 ? -Math.min(rx, ry, rz) : (k * (k - 1)) / slope;
  };
}

// A round limb from a to b whose radius goes from ra to rb.
export function taper(a, b, ra, rb) {
  const d = b.map((n, i) => n - a[i]);
  const lengthSq = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
  return (x, y, z) => {
    const p = [x - a[0], y - a[1], z - a[2]];
    const u = Math.min(1, Math.max(0, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / lengthSq));
    return Math.hypot(p[0] - d[0] * u, p[1] - d[1] * u, p[2] - d[2] * u) - (ra + (rb - ra) * u);
  };
}

// Joins fields with a fillet about `soft` wide.
export function blend(fields, soft) {
  return (x, y, z) => fields.reduce((near, field) => {
    const d = field(x, y, z);
    const h = Math.max(soft - Math.abs(near - d), 0) / soft;
    return Math.min(near, d) - (h * h * soft) / 4;
  }, Infinity);
}

// Cuts `hole` out of a field, rounding the rim by about `soft`.
export function carve(field, hole, soft) {
  return (x, y, z) => {
    const [a, b] = [field(x, y, z), -hole(x, y, z)];
    const h = Math.max(soft - Math.abs(a - b), 0) / soft;
    return Math.max(a, b) + (h * h * soft) / 4;
  };
}

function normalAt(field, p) {
  const e = GRADIENT_STEP;
  return new Vector3(
    field(p.x + e, p.y, p.z) - field(p.x - e, p.y, p.z),
    field(p.x, p.y + e, p.z) - field(p.x, p.y - e, p.z),
    field(p.x, p.y, p.z + e) - field(p.x, p.y, p.z - e),
  ).normalize();
}

// The surface point near `from`, with the normal there.
function onSurface(field, from) {
  const point = from.clone();
  for (let i = 0; i < PROJECT_STEPS; i += 1) point.addScaledVector(normalAt(field, point), -field(point.x, point.y, point.z));
  return { point, normal: normalAt(field, point) };
}

function toGeometry(surface, uv, index) {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(surface.flatMap(({ point }) => point.toArray()), 3));
  geo.setAttribute('normal', new Float32BufferAttribute(surface.flatMap(({ normal }) => normal.toArray()), 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

// Meshes the zero surface inside the box min..max with cells about `step` wide (surface nets: one vertex per crossed cell,
// then moved onto the true surface). The box must hold the whole shape. uv.y runs from 0 at the bottom to 1 at the top.
export function meshField(field, { min, max, step }) {
  const cells = max.map((n, i) => Math.ceil((n - min[i]) / step));
  const size = max.map((n, i) => (n - min[i]) / cells[i]);
  const [nx, ny, nz] = cells.map((n) => n + 1);
  const at = (i, j, k) => i + nx * (j + ny * k);
  const place = (i, axis) => min[axis] + i * size[axis];
  const values = new Float64Array(nx * ny * nz);
  for (let k = 0; k < nz; k += 1) for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) values[at(i, j, k)] = field(place(i, 0), place(j, 1), place(k, 2));

  const ids = new Int32Array(values.length).fill(-1);
  const surface = [];
  for (let k = 0; k < cells[2]; k += 1) for (let j = 0; j < cells[1]; j += 1) for (let i = 0; i < cells[0]; i += 1) {
    const corner = CELL_CORNERS.map(([a, b, c]) => values[at(i + a, j + b, k + c)]);
    const crossed = CELL_EDGES.filter(([a, b]) => (corner[a] < 0) !== (corner[b] < 0));
    if (crossed.length === 0) continue;
    const sum = [0, 0, 0];
    crossed.forEach(([a, b]) => {
      const t = corner[a] / (corner[a] - corner[b]);
      sum.forEach((_, n) => { sum[n] += CELL_CORNERS[a][n] + (CELL_CORNERS[b][n] - CELL_CORNERS[a][n]) * t; });
    });
    const [x, y, z] = sum.map((n) => n / crossed.length);
    ids[at(i, j, k)] = surface.length;
    surface.push(onSurface(field, new Vector3(place(i + x, 0), place(j + y, 1), place(k + z, 2))));
  }

  // Every grid edge that crosses the surface gets a quad between the four cells round it, facing outwards.
  const index = [];
  const stride = [1, nx, nx * ny];
  for (let k = 1; k < cells[2]; k += 1) for (let j = 1; j < cells[1]; j += 1) for (let i = 1; i < cells[0]; i += 1) {
    const here = at(i, j, k);
    for (let axis = 0; axis < 3; axis += 1) {
      const inside = values[here] < 0;
      if (inside === (values[here + stride[axis]] < 0)) continue;
      const [u, v] = [stride[(axis + 1) % 3], stride[(axis + 2) % 3]];
      const quad = [ids[here - u - v], ids[here - v], ids[here], ids[here - u]];
      const [a, b, c, d] = inside ? quad : [...quad].reverse();
      index.push(a, b, c, a, c, d);
    }
  }
  return toGeometry(surface, surface.flatMap(({ point }) => [0.5, (point.y - min[1]) / (max[1] - min[1])]), index);
}

// A flat marking on the surface near `at`. `outline` holds [right, up] points, anticlockwise and star-shaped round the
// origin, seen from outside with `up` pointing up. `rings` adds inner rings where a big marking bends round the body.
export function decal(field, { at, up = [0, 1, 0], outline, lift = 0.008, rings = 1 }) {
  const centre = onSurface(field, new Vector3(...at));
  const right = new Vector3(...up).cross(centre.normal).normalize();
  const upward = new Vector3().crossVectors(centre.normal, right);
  const place = (x, y) => {
    const { point, normal } = onSurface(field, centre.point.clone().addScaledVector(right, x).addScaledVector(upward, y));
    return { point: point.addScaledVector(normal, lift), normal };
  };
  const surface = [place(0, 0)];
  const index = [];
  const n = outline.length;
  for (let ring = 1; ring <= rings; ring += 1) {
    outline.forEach(([x, y], i) => {
      surface.push(place((x * ring) / rings, (y * ring) / rings));
      const next = (i + 1) % n;
      const [a, b] = [1 + (ring - 1) * n + i, 1 + (ring - 1) * n + next];
      if (ring === 1) index.push(0, a, b);
      else index.push(a - n, a, b, a - n, b, b - n);
    });
  }
  return toGeometry(surface, surface.flatMap(() => [0.5, 0.5]), index);
}

export const oval = (w, h, points = 12, [x, y] = [0, 0]) => Array.from({ length: points }, (_, i) => {
  const a = (i / points) * TAU;
  return [x + Math.cos(a) * w, y + Math.sin(a) * h];
});

export const starOutline = (radius, inner = 0.5) => Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI / 2 + (i / 10) * TAU;
  const reach = i % 2 ? radius * inner : radius;
  return [Math.cos(a) * reach, Math.sin(a) * reach];
});

// The point near `from` where two surfaces cross: a hood's rim, for example.
export function seam(a, b, from) {
  const point = new Vector3(...from);
  for (let i = 0; i < SEAM_STEPS; i += 1) [a, b].forEach((field) => point.addScaledVector(normalAt(field, point), -field(point.x, point.y, point.z)));
  return point.toArray();
}
