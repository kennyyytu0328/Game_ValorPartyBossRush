// Geometry merging for repeated props. The vendored three has no InstancedMesh, so a builder that
// scatters many copies (grass, flowers, shards, boulders) bakes them into one BufferGeometry and
// draws one mesh. A part is { geo, x, y, z, rx, ry, rz, sx, sy, sz, color | gradient | paint }, where
// paint({ x, y, z }) gives the colour of the vertex that ends up at that place.
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial } from './vendor/three-slim.js';
import { seededRand } from './textures/core.js';

const POSITION_SIZE = 3;
const UV_SIZE = 2;
const HASH_MULTIPLIER = 31;
const HASH_START = 17;

// Scratch object used only to turn position / rotation / scale into a matrix.
const carrier = new Mesh();
// Tilt (x) and roll (z) happen in the part's own frame, the turn (y) last, so `ry` is always a compass heading.
carrier.rotation.order = 'YXZ';
const tint = new Color();
const mixed = new Color();

// Turns a piece built around the origin so the whole prop faces `rotation`, then moves it to (x, z).
export function settle(piece, x, z, rotation) {
  const { x: px = 0, z: pz = 0 } = piece;
  return {
    ...piece,
    x: x + px * Math.cos(rotation) + pz * Math.sin(rotation),
    z: z - px * Math.sin(rotation) + pz * Math.cos(rotation),
    ry: (piece.ry ?? 0) + rotation,
  };
}

// Plain copy of a geometry. geometry.clone() would first build the default shape of its class and then throw it away.
export const copyOf = (geometry) => new BufferGeometry().copy(geometry);

export function placed(geometry, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx } = {}) {
  carrier.position.set(x, y, z);
  carrier.rotation.set(rx, ry, rz);
  carrier.scale.set(sx, sy, sz);
  carrier.updateMatrix();
  return copyOf(geometry).applyMatrix4(carrier.matrix);
}

function hashString(text) {
  let hash = HASH_START;
  for (let i = 0; i < text.length; i += 1) hash = (Math.imul(hash, HASH_MULTIPLIER) + text.charCodeAt(i)) >>> 0;
  return hash;
}

// Seeded generator for one builder call: same kind and params always give the same props.
export function propRand(kind, params) {
  return seededRand(params.seed ?? hashString(`${kind}:${JSON.stringify(params.spots ?? params.shape ?? '')}`));
}

export const vary = (rand, amount) => (rand() * 2 - 1) * amount;

function vertexColours(geo, part) {
  const count = geo.attributes.position.count;
  const out = new Float32Array(count * POSITION_SIZE);
  if (part.paint) {
    const pos = geo.attributes.position;
    for (let i = 0; i < count; i += 1) {
      tint.set(part.paint({ x: pos.getX(i), y: pos.getY(i), z: pos.getZ(i) })).toArray(out, i * POSITION_SIZE);
    }
    return out;
  }
  if (part.gradient) {
    const pos = geo.attributes.position;
    let low = Infinity;
    let high = -Infinity;
    for (let i = 0; i < count; i += 1) {
      low = Math.min(low, pos.getY(i));
      high = Math.max(high, pos.getY(i));
    }
    const span = Math.max(high - low, 1e-6);
    const bottom = new Color(part.gradient[0]);
    const top = new Color(part.gradient[1]);
    for (let i = 0; i < count; i += 1) {
      mixed.copy(bottom).lerp(top, (pos.getY(i) - low) / span).toArray(out, i * POSITION_SIZE);
    }
    return out;
  }
  tint.set(part.color ?? 0xffffff);
  for (let i = 0; i < count; i += 1) tint.toArray(out, i * POSITION_SIZE);
  return out;
}

// Lists of numbers joined into one typed array, sized once: this runs for every part of every model.
function joined(lists) {
  const out = new Float32Array(lists.reduce((sum, list) => sum + list.length, 0));
  let at = 0;
  lists.forEach((list) => { out.set(list, at); at += list.length; });
  return out;
}

function piece(part) {
  const geo = placed(part.geo, part);
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const { position, normal, uv } = geo.attributes;
  const lists = { count: position.count, position: position.array, normal: normal.array, uv: uv?.array ?? new Float32Array(position.count * UV_SIZE), color: vertexColours(geo, part), index: geo.index?.array ?? null };
  geo.dispose();
  return lists;
}

function joinedIndex(pieces) {
  const out = [];
  let offset = 0;
  pieces.forEach(({ index, count }) => {
    const length = index ? index.length : count;
    for (let i = 0; i < length; i += 1) out.push((index ? index[i] : i) + offset);
    offset += count;
  });
  return out;
}

export function mergeParts(parts) {
  const pieces = parts.map(piece);
  const merged = new BufferGeometry();
  [['position', POSITION_SIZE], ['normal', POSITION_SIZE], ['uv', UV_SIZE], ['color', POSITION_SIZE]].forEach(([name, size]) => {
    merged.setAttribute(name, new Float32BufferAttribute(joined(pieces.map((lists) => lists[name])), size));
  });
  merged.setIndex(joinedIndex(pieces));
  return merged;
}

// One mesh from many parts (or an already merged geometry), lit by vertex colours.
// Only large pieces should cast shadows.
export function mergedMesh(source, opts = {}) {
  const { cast = false, roughness = 0.9, metalness = 0, flat = true, map = null, bump = 0.06, emissive = 0x000000, emissiveIntensity = 0, twoSided = false, opacity = 1 } = opts;
  const material = new MeshStandardMaterial({
    vertexColors: true, roughness, metalness, flatShading: flat, map, bumpMap: map, bumpScale: bump, emissive, emissiveIntensity, opacity, transparent: opacity < 1, ...(twoSided && { side: DoubleSide }),
  });
  const mesh = new Mesh(Array.isArray(source) ? mergeParts(source) : source, material);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}

// Keeps the faces of a non-indexed solid whose centre lies above minY (with a ragged edge), pushed out a
// hair so the piece sits on top of the original. Used for moss caps that follow the boulder's own shape.
export function topCap(geometry, minY, rand, grow = 1.04) {
  const pos = geometry.attributes.position;
  const kept = [];
  for (let face = 0; face + 2 < pos.count; face += 3) {
    const centreY = (pos.getY(face) + pos.getY(face + 1) + pos.getY(face + 2)) / 3;
    if (centreY + vary(rand, 0.18) > minY) kept.push(face, face + 1, face + 2);
  }
  const out = new Float32Array(kept.length * POSITION_SIZE);
  kept.forEach((vertex, i) => {
    out[i * POSITION_SIZE] = pos.getX(vertex) * grow;
    out[i * POSITION_SIZE + 1] = pos.getY(vertex) * grow;
    out[i * POSITION_SIZE + 2] = pos.getZ(vertex) * grow;
  });
  const cap = new BufferGeometry();
  cap.setAttribute('position', new Float32BufferAttribute(out, POSITION_SIZE));
  const uv = geometry.attributes.uv;
  if (uv) {
    const uvOut = new Float32Array(kept.length * UV_SIZE);
    kept.forEach((vertex, i) => {
      uvOut[i * UV_SIZE] = uv.getX(vertex);
      uvOut[i * UV_SIZE + 1] = uv.getY(vertex);
    });
    cap.setAttribute('uv', new Float32BufferAttribute(uvOut, UV_SIZE));
  }
  cap.computeVertexNormals();
  return cap;
}
