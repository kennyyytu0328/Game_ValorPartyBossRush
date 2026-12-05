import {
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from '../vendor/three-slim.js';
import { addShadowMesh } from '../model-parts.js';
import { jitter, lathe } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';
import { createSurfaceTexture } from '../textures.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, propRand, settle, vary } from '../merge.js';

const FALLBACK_GREEN = 0x4f9a3a;
const BARK = 0x6b4b38;
const BARK_DARKEN = 0.68;
const CUT_WOOD = 0xd2b283;
const CUT_WOOD_LIGHTEN = 0.08;
const RING_MIX = 0.5;

// Pale wood of flower centres, stump tops and log ends. A recipe scene takes it from its warm secondary;
// only the legacy path (no recipe) keeps the fixed colours.
function woodColours(recipe, bark) {
  if (!recipe) return { cut: CUT_WOOD, ring: mixHex(CUT_WOOD, BARK, RING_MIX) };
  const cut = mixHex(recipe.secondaryA, WHITE, CUT_WOOD_LIGHTEN);
  return { cut, ring: mixHex(cut, bark, RING_MIX) };
}

export function buildStylizedTree(x, z, scale = 1) {
  const g = new Group();
  g.position.set(x, 0, z);
  const leafTex = createSurfaceTexture('foliage');
  const trunkMat = new MeshStandardMaterial({ color: 0x6b4b38, roughness: 0.9, flatShading: true });
  const leafMatA = new MeshStandardMaterial({ color: 0xb8f0c8, map: leafTex, bumpMap: leafTex, bumpScale: 0.08, roughness: 0.78, flatShading: true });
  const leafMatB = new MeshStandardMaterial({ color: 0xd9ffe2, map: leafTex, bumpMap: leafTex, bumpScale: 0.08, roughness: 0.74, flatShading: true });
  addShadowMesh(g, new CylinderGeometry(0.18 * scale, 0.32 * scale, 1.8 * scale, 6), trunkMat, 0, 0.9 * scale, 0);
  addShadowMesh(g, new DodecahedronGeometry(1.15 * scale, 0), leafMatA, 0, 2.2 * scale, 0, 0.2, 0.4, 0.1);
  addShadowMesh(g, new DodecahedronGeometry(0.85 * scale, 0), leafMatB, 0.5 * scale, 2.75 * scale, 0.2 * scale, 0.5, 0.2, 0.3);
  addShadowMesh(g, new DodecahedronGeometry(0.75 * scale, 0), leafMatB, -0.55 * scale, 2.55 * scale, -0.2 * scale, 0.1, 0.9, 0.2);
  return g;
}

export function buildGiantMushroom(x, z, scale, capHex, glowHex) {
  const g = new Group();
  g.position.set(x, 0, z);
  const stalkMat = new MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.75, flatShading: true });
  const capMat = new MeshStandardMaterial({
    color: capHex, emissive: glowHex, emissiveIntensity: 0.35, roughness: 0.5, flatShading: true,
  });
  const spotMat = new MeshStandardMaterial({
    color: glowHex, emissive: glowHex, emissiveIntensity: 1.2, roughness: 0.3,
  });
  addShadowMesh(g, new CylinderGeometry(0.24 * scale, 0.38 * scale, 1.6 * scale, 7), stalkMat, 0, 0.8 * scale, 0);
  addShadowMesh(g, new ConeGeometry(1.25 * scale, 0.95 * scale, 9), capMat, 0, 1.85 * scale, 0);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const spot = new Mesh(new SphereGeometry(0.16 * scale, 6, 6), spotMat);
    spot.position.set(Math.cos(a) * 0.65 * scale, 1.75 * scale, Math.sin(a) * 0.65 * scale);
    g.add(spot);
  }
  return g;
}

// ---------------------------------------------------------------- shared helpers

const dominantOf = (recipe) => recipe?.dominant ?? FALLBACK_GREEN;

function leafColours(recipe) {
  const green = dominantOf(recipe);
  const warm = recipe ? recipe.secondaryA : green;
  return {
    deep: mixHex(green, BLACK, 0.5),
    dark: mixHex(green, BLACK, 0.25),
    mid: green,
    light: mixHex(mixHex(green, recipe?.key.color ?? WHITE, 0.35), WHITE, 0.12),
    sunny: mixHex(green, warm, 0.45),
  };
}

// ---------------------------------------------------------------- grass

// Unit blade: tapered, leaning towards +z, drawn from both sides with one upward-biased normal so it
// lights softly from every angle without a double-sided material.
const BLADE_RINGS = [[0.5, 0, 0], [0.42, 0.55, 0.12], [0, 1, 0.38]];
const BLADE_FRONT_NORMAL = [0, 0.8, 0.6];
let bladeCache = null;

function bladeGeometry() {
  if (bladeCache) return bladeCache;
  const [base, mid, tip] = BLADE_RINGS;
  const corners = [[-base[0], 0, 0], [base[0], 0, 0], [mid[0], mid[1], mid[2]], [-mid[0], mid[1], mid[2]], tip];
  const faces = [[0, 1, 2], [0, 2, 3], [3, 2, 4]];
  const positions = [];
  const normals = [];
  [1, -1].forEach((side) => {
    faces.forEach((face) => {
      (side > 0 ? face : [...face].reverse()).forEach((i) => {
        positions.push(...corners[i]);
        normals.push(BLADE_FRONT_NORMAL[0], BLADE_FRONT_NORMAL[1], BLADE_FRONT_NORMAL[2] * side);
      });
    });
  });
  bladeCache = new BufferGeometry();
  bladeCache.setAttribute('position', new Float32BufferAttribute(positions, 3));
  bladeCache.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  return bladeCache;
}

const BLADES_MIN = 11;
const BLADES_SPREAD = 6;
const CLUMP_RADIUS = 0.32;

function clumpParts(rand, [x, z, scale], colours) {
  const tips = [colours.light, colours.sunny, colours.mid];
  const count = BLADES_MIN + Math.floor(rand() * BLADES_SPREAD);
  return Array.from({ length: count }, () => {
    const angle = rand() * TAU;
    const dist = Math.sqrt(rand()) * CLUMP_RADIUS * scale;
    return {
      geo: bladeGeometry(),
      x: x + Math.cos(angle) * dist,
      z: z + Math.sin(angle) * dist,
      ry: Math.PI / 2 - angle + vary(rand, 0.5),
      rx: 0.12 + rand() * 0.32,
      sx: (0.08 + rand() * 0.05) * scale,
      sy: (0.6 + rand() * 0.7) * scale,
      sz: 1,
      gradient: [rand() < 0.5 ? colours.deep : colours.dark, tips[Math.floor(rand() * tips.length)]],
    };
  });
}

export function addGrass(root, params, _anim, recipe) {
  const geometry = cachedBuild(recipe, keyOf('grass', params), () => {
    const rand = propRand('grass', params);
    const colours = leafColours(recipe);
    return mergeParts(params.spots.flatMap((spot) => clumpParts(rand, spot, colours)));
  });
  root.add(mergedMesh(geometry, { roughness: 0.95, flat: false }));
}

// ---------------------------------------------------------------- flowers

const FLOWERS_MIN = 7;
const FLOWERS_SPREAD = 5;
const PATCH_RADIUS = 0.75;
const OFF_COLOUR_SHARE = 0.3;

function bloomPalette(recipe) {
  if (!recipe) return [0xff7a8a, 0xb36ae0, 0xf5e6c8];
  return [recipe.accent, recipe.particleColor, mixHex(recipe.secondaryA, WHITE, 0.65), recipe.secondaryB];
}

function flowerParts(rand, x, z, scale, bloom, stem, centre) {
  const height = (0.36 + rand() * 0.3) * scale;
  const radius = (0.15 + rand() * 0.07) * scale;
  const leaf = { geo: bladeGeometry(), x, z, sx: 0.09 * scale, sy: 0.3 * scale, sz: 1, gradient: [stem.deep, stem.mid] };
  return [
    { geo: new CylinderGeometry(0.012 * scale, 0.017 * scale, 1, 4, 1, true), x, y: height / 2, z, sx: 1, sy: height, sz: 1, color: stem.mid },
    { ...leaf, ry: rand() * TAU, rx: 0.3 },
    { ...leaf, ry: rand() * TAU, rx: 0.4, sy: 0.22 * scale },
    { geo: new IcosahedronGeometry(1, 0), x, y: height, z, sx: radius, sy: radius * 0.55, sz: radius, ry: rand() * TAU, color: bloom },
    { geo: new IcosahedronGeometry(1, 0), x, y: height + radius * 0.22, z, sx: radius * 0.45, sy: radius * 0.3, sz: radius * 0.45, color: centre },
  ];
}

function flowerPatches(params, recipe) {
  const rand = propRand('flowers', params);
  const stem = leafColours(recipe);
  const palette = bloomPalette(recipe);
  const { cut: centre } = woodColours(recipe, BARK);
  return params.spots.flatMap(([x, z, scale], patch) => {
    const patchBloom = palette[patch % palette.length];
    const count = FLOWERS_MIN + Math.floor(rand() * FLOWERS_SPREAD);
    return Array.from({ length: count }, () => {
      const angle = rand() * TAU;
      const dist = Math.sqrt(rand()) * PATCH_RADIUS * scale;
      const bloom = rand() < OFF_COLOUR_SHARE ? palette[Math.floor(rand() * palette.length)] : patchBloom;
      return flowerParts(rand, x + Math.cos(angle) * dist, z + Math.sin(angle) * dist, scale, bloom, stem, centre);
    }).flat();
  });
}

export function addFlowers(root, params, _anim, recipe) {
  const geometry = cachedBuild(recipe, keyOf('flowers', params), () => mergeParts(flowerPatches(params, recipe)));
  root.add(mergedMesh(geometry, { roughness: 0.8, flat: false }));
}

// ---------------------------------------------------------------- stumps and logs

const STUMP_PROFILE = [[0.62, 0], [0.46, 0.1], [0.38, 0.32], [0.36, 0.62], [0.32, 0.66]];
const STUMP_HEIGHT = 0.66;
const LOG_LENGTH = 2.4;
const LOG_RADIUS = 0.32;

function stumpPieces(rand, scale, bark, moss, wood) {
  const trunk = jitter(lathe(STUMP_PROFILE.map(([r, y]) => [r * scale, y * scale]), 10), 0.025 * scale, Math.floor(rand() * SEED_RANGE));
  return [
    { geo: trunk, color: bark },
    { geo: new CylinderGeometry(0.31 * scale, 0.31 * scale, 0.03 * scale, 14), y: STUMP_HEIGHT * scale, color: wood.cut },
    { geo: new TorusGeometry(0.19 * scale, 0.012 * scale, 4, 16), y: (STUMP_HEIGHT + 0.02) * scale, rx: Math.PI / 2, color: wood.ring },
    { geo: new IcosahedronGeometry(1, 0), x: 0.3 * scale, y: 0.18 * scale, z: 0.22 * scale, sx: 0.2 * scale, sy: 0.1 * scale, sz: 0.2 * scale, color: moss },
  ];
}

function logPieces(scale, bark, moss, wood) {
  const length = LOG_LENGTH * scale;
  const radius = LOG_RADIUS * scale;
  const lying = { y: radius * 0.9, rz: Math.PI / 2 };
  return [
    { geo: new CylinderGeometry(radius, radius * 1.08, length, 10), ...lying, color: bark },
    ...[-1, 1].map((end) => ({
      geo: new CylinderGeometry(radius * 0.92, radius * 0.92, 0.03 * scale, 12), ...lying, x: end * length * 0.5, color: wood.cut,
    })),
    { geo: new IcosahedronGeometry(1, 0), x: -0.2 * scale, y: radius * 1.75, sx: 0.55 * scale, sy: 0.14 * scale, sz: 0.26 * scale, color: moss },
  ];
}

export function addStumps(root, params, _anim, recipe) {
  const geometry = cachedBuild(recipe, keyOf('stumps', params), () => {
    const rand = propRand('stumps', params);
    const moss = leafColours(recipe).dark;
    const bark = mixHex(recipe ? recipe.secondaryA : BARK, BLACK, BARK_DARKEN);
    const wood = woodColours(recipe, bark);
    return mergeParts(params.spots.flatMap(([x, z, scale, rotation = 0, kind = 'stump']) => {
      const pieces = kind === 'log' ? logPieces(scale, bark, moss, wood) : stumpPieces(rand, scale, bark, moss, wood);
      return pieces.map((piece) => settle(piece, x, z, rotation));
    }));
  });
  root.add(mergedMesh(geometry, { cast: true, roughness: 0.95 }));
}

// ---------------------------------------------------------------- trees

const TRUNK_PROFILE = [[0.55, 0], [0.34, 0.25], [0.22, 0.9], [0.17, 1.9], [0.11, 2.7]];
const CROWN_BLOBS = [[0, 3.0, 0, 1.25], [0.85, 2.55, 0.35, 0.9], [-0.8, 2.65, -0.3, 0.95], [0.1, 3.7, -0.2, 0.8], [-0.15, 2.6, 0.9, 0.78]];

function treePieces(rand, [x, z, scale], colours, bark) {
  const trunkGeo = lathe(TRUNK_PROFILE.map(([r, y]) => [r * scale, y * scale]), 7);
  const trunk = [{ geo: trunkGeo, x, z, color: bark }];
  const lean = vary(rand, 0.3);
  const crown = CROWN_BLOBS.map(([bx, by, bz, radius], i) => {
    const hue = i % 2 ? colours.sunny : colours.mid;
    return {
      geo: jitter(new IcosahedronGeometry(1, 1), 0.13, Math.floor(rand() * SEED_RANGE)),
      x: x + (bx + lean) * scale, y: by * scale, z: z + bz * scale,
      sx: radius * scale, sy: radius * scale * 0.88, sz: radius * scale,
      gradient: [mixHex(colours.dark, hue, 0.3), mixHex(colours.light, hue, 0.35)],
    };
  });
  return { trunk, crown };
}

export function addTrees(root, params, _anim, recipe) {
  if (!recipe) {
    for (const [x, z, s] of params.spots) root.add(buildStylizedTree(x, z, s));
    return;
  }
  const { trunk, crown } = cachedBuild(recipe, keyOf('trees', params), () => {
    const rand = propRand('trees', params);
    const colours = leafColours(recipe);
    const bark = mixHex(recipe.secondaryA, BLACK, BARK_DARKEN);
    const pieces = params.spots.map((spot) => treePieces(rand, spot, colours, bark));
    return { trunk: mergeParts(pieces.flatMap((p) => p.trunk)), crown: mergeParts(pieces.flatMap((p) => p.crown)) };
  });
  root.add(mergedMesh(trunk, { roughness: 0.95 }));
  root.add(mergedMesh(crown, { cast: true, roughness: 0.82 }));
}
