// Abyss Assassin (4-2), cloth and steel: the open, layered cloaks with torn hems, the flowing scarf ribbon
// and the curved blades. Pure geometry and materials; the body, head and arms are in abyss-assassin.js.
import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, Shape, Vector2, Vector3,
} from '../vendor/three-slim.js';
import { mat } from '../model-parts.js';
import { jitter, lerp } from '../model-kit.js';
import { seededRand } from '../textures/core.js';
import { createSkinTexture } from '../textures.js';
import { TAU } from '../constants.js';

export const ASSASSIN_COLORS = {
  cloth: 0x4a1d80, clothDark: 0x1e0b3a, clothLight: 0x7e3fc4, trim: 0xa855f7, trimGlow: 0xc026d3, mask: 0x0b0614, eye: 0xf0abfc, blade: 0xe9d5ff,
  bladeGlow: 0xd946ef, leather: 0x1e1233, scarfNear: 0x7e22ce, scarfFar: 0xd946ef, wrap: 0x2a1650,
};
const C = ASSASSIN_COLORS;
const CLOAK_SEGMENTS = 20;
const HEM_ZIG = [1, 0.3, 0.75, 0.15];

export function clothMaterial(seed, opts = {}) {
  const map = createSkinTexture({ top: '#7a35c0', bottom: '#1e0b3a', pattern: 'none', seed });
  return mat(0xffffff, { map, roughness: 0.8, metalness: 0.05, flat: false, emissive: C.clothDark, emissiveIntensity: 0.3, side: DoubleSide, ...opts });
}

// Open-fronted cloak shell: a lathe whose bottom ring is torn into teeth of different depths.
// Teeth depend on the segment index modulo the ring, so the seam stays closed.
export function cloakShell({ profile, open, drop, seed }) {
  const points = profile.map(([r, y]) => new Vector2(r, y));
  const geo = new LatheGeometry(points, CLOAK_SEGMENTS, open / 2, TAU - open);
  const rand = seededRand(seed);
  const jag = Array.from({ length: CLOAK_SEGMENTS }, (_, i) => HEM_ZIG[i % HEM_ZIG.length] * (0.7 + rand() * 0.6));
  const pos = geo.attributes.position;
  for (let i = 0; i <= CLOAK_SEGMENTS; i += 1) {
    const at = i * points.length;
    pos.setY(at, pos.getY(at) - drop * jag[i % CLOAK_SEGMENTS]);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return jitter(geo, 0.02, seed);
}

// ---- scarf -----------------------------------------------------------------------------------------

const RIBBON_STEPS = 26;
const UP = new Vector3(0, 1, 0);

// Flat ribbon along a path: lies flat (its width runs sideways), tapers from `width` to `width * tip`, and its
// colour runs from `near` to `far`. Double-sided material expected.
export function ribbon(path, { width, tip = 0.3, near, far }) {
  const curve = new CatmullRomCurve3(path.map(([x, y, z]) => new Vector3(x, y, z)));
  const positions = [];
  const colours = [];
  const index = [];
  const [a, b] = [new Color(near), new Color(far)];
  for (let i = 0; i <= RIBBON_STEPS; i += 1) {
    const u = i / RIBBON_STEPS;
    const centre = curve.getPoint(u);
    const side = new Vector3().crossVectors(curve.getTangent(u), UP).normalize().multiplyScalar((width * lerp(1, tip, u)) / 2);
    positions.push(centre.x - side.x, centre.y - side.y, centre.z - side.z, centre.x + side.x, centre.y + side.y, centre.z + side.z);
    const shade = a.clone().lerp(b, u);
    colours.push(shade.r, shade.g, shade.b, shade.r, shade.g, shade.b);
    if (i > 0) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// ---- blades ----------------------------------------------------------------------------------------

const BLADE = { length: 1.2, bend: 0.38, width: 0.24, steps: 9, depth: 0.05, edge: 0.07, edgeDepth: 0.075 };

const bladeSpine = (u) => BLADE.bend * u * u;
const bladeWidth = (u) => BLADE.width * (1 - u ** 2.2) + 0.01;

// Outline of a curved blade in the x / y plane: the spine arcs upward, the cutting edge below it.
// Extrude turns it into a thin plate; rotate it -90 degrees about y to point it along +z.
export function bladeGeometry() {
  const spine = Array.from({ length: BLADE.steps + 1 }, (_, i) => [(i / BLADE.steps) * BLADE.length, bladeSpine(i / BLADE.steps)]);
  const edge = spine.map(([x, y], i) => [x, y - bladeWidth(i / BLADE.steps)]).reverse();
  const shape = new Shape([...spine, ...edge].map(([x, y]) => new Vector2(x, y)));
  return new ExtrudeGeometry(shape, { depth: BLADE.depth, bevelEnabled: false });
}

// Glowing strip along the cutting edge, slightly thicker than the blade so it shows on both faces.
export function bladeEdgeGeometry() {
  const lower = Array.from({ length: BLADE.steps }, (_, i) => [(i / BLADE.steps) * BLADE.length, bladeSpine(i / BLADE.steps) - bladeWidth(i / BLADE.steps)]);
  const upper = lower.map(([x, y]) => [x, y + BLADE.edge]).reverse();
  const shape = new Shape([...lower, ...upper].map(([x, y]) => new Vector2(x, y)));
  return new ExtrudeGeometry(shape, { depth: BLADE.edgeDepth, bevelEnabled: false });
}

export const BLADE_DEPTH = BLADE.depth;
export const BLADE_EDGE_DEPTH = BLADE.edgeDepth;
