// Shaped liquids with a shoreline (spec 5.4): a river bending round the back-right edge of the ground disc
// (where the painted damp band lies) or a pond with a wobbling outline. Each is a water ribbon, a soft
// shore ribbon that fades into the ground, and a scatter of pebbles merged into one mesh.
import {
  BufferGeometry,
  Color,
  DodecahedronGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
} from '../vendor/three-slim.js';
import { mixHex, stoneTint } from '../palette.js';
import { liquidStyle, recipeLiquidTexture } from '../textures.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { arcToWorld, riverArc } from '../stream-arc.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, propRand } from '../merge.js';

const WATER_Y = 0.03;
const SHORE_Y = 0.012;
const SEGMENTS = 44;
// Angles run from +x through +z, the same convention as the painted ground (z grows towards the camera).
const RIVER_HALF_WIDTH = 1.5;
const POND_RADIUS = 3;
const SHORE_REACH = 1.25;
const PEBBLES = 40;
const BOULDERS = 6;

// Linear channels, the same colour handling as the merged props' vertex colours.
const colourChannels = (hex) => new Color(hex).toArray();

// ---------------------------------------------------------------- outlines

// The river follows the arc in its liquid record, the same one the painted bank reads, in world units.
function riverFrames(liquid) {
  const arc = arcToWorld(riverArc(liquid));
  return Array.from({ length: SEGMENTS + 1 }, (_, i) => {
    const t = i / SEGMENTS;
    const angle = arc.from + (arc.to - arc.from) * t;
    const half = RIVER_HALF_WIDTH * (0.82 + 0.18 * Math.sin(t * 7 + 1)) * (0.62 + 0.38 * Math.sin(Math.PI * t));
    return { t, x: Math.cos(angle) * arc.radius, z: Math.sin(angle) * arc.radius, nx: Math.cos(angle), nz: Math.sin(angle), half };
  });
}

function pondFrames([cx, cz], size) {
  return Array.from({ length: SEGMENTS + 1 }, (_, i) => {
    const t = i / SEGMENTS;
    const angle = t * TAU;
    const half = size * (1 + 0.13 * Math.sin(2 * angle + 0.7) + 0.09 * Math.sin(3 * angle + 2.1) + 0.05 * Math.sin(5 * angle + 4));
    return { t, x: cx, z: cz, nx: Math.cos(angle), nz: Math.sin(angle), half };
  });
}

// ---------------------------------------------------------------- ribbons

// Builds a strip between cross-section lines. A line places a vertex at centre + normal * (k * half + extra).
function ribbon(frames, lines, uvOf, y) {
  const positions = [];
  const colours = [];
  const uvs = [];
  frames.forEach((f) => {
    lines.forEach((line) => {
      const reach = line.k * f.half + line.extra;
      const x = f.x + f.nx * reach;
      const z = f.z + f.nz * reach;
      positions.push(x, y, z);
      colours.push(...colourChannels(line.colour), line.alpha);
      uvs.push(...uvOf(x, z, f.t, line));
    });
  });
  const indices = [];
  const stride = lines.length;
  for (let i = 0; i < frames.length - 1; i += 1) {
    for (let j = 0; j < stride - 1; j += 1) {
      const a = i * stride + j;
      const b = a + stride;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new Float32BufferAttribute(colours, 4));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Lava scorches its banks: a glowing wet edge fading into dark rock instead of a pale dry shore.
const SCORCH_WET = 0.3;
const SCORCH_DRY = 0.35;
// Ice frosts them instead: a pale rim of the pond's own colour fading into snow as dark as the painted ground.
const FROST_WET = 0.4;
const FROST_DRY = 0.3;

function shoreColours(recipe, style) {
  if (style.scorched) {
    return [mixHex(recipe.liquidColor, BLACK, SCORCH_WET), mixHex(recipe.dominant, BLACK, SCORCH_DRY)];
  }
  if (style.frosted) {
    return [mixHex(recipe.liquidColor, WHITE, FROST_WET), mixHex(recipe.dominant, BLACK, FROST_DRY)];
  }
  if (recipe.tone === 'dark') {
    return [mixHex(recipe.liquidColor, BLACK, 0.55), mixHex(recipe.dominant, WHITE, 0.3)];
  }
  return [mixHex(recipe.secondaryA, BLACK, 0.5), mixHex(recipe.secondaryA, recipe.dominant, 0.15)];
}

function shoreLines(shape, recipe, style) {
  const [wet, dry] = shoreColours(recipe, style);
  const sides = shape === 'river' ? [-1, 1] : [1];
  const ordered = (side) => [
    { k: side, extra: SHORE_REACH * side, colour: dry, alpha: 0 },
    { k: side, extra: SHORE_REACH * 0.4 * side, colour: dry, alpha: 0.9 },
    { k: side, extra: -0.3 * side, colour: wet, alpha: 1 },
  ];
  return sides.flatMap((side) => (side < 0 ? ordered(side) : ordered(side).reverse()));
}

function waterLines(shape) {
  return shape === 'river'
    ? [{ k: -1, extra: 0, colour: WHITE, alpha: 1 }, { k: 1, extra: 0, colour: WHITE, alpha: 1 }]
    : [{ k: 0, extra: 0, colour: WHITE, alpha: 1 }, { k: 1, extra: 0, colour: WHITE, alpha: 1 }];
}

// ---------------------------------------------------------------- pebbles

function pebbleParts(rand, frames, recipe, shape) {
  const stone = stoneTint(recipe);
  return Array.from({ length: PEBBLES + BOULDERS }, (_, i) => {
    const f = frames[Math.floor(rand() * (frames.length - 1))];
    const side = shape === 'river' && rand() < 0.5 ? -1 : 1;
    const size = i >= PEBBLES ? 0.26 + rand() * 0.2 : 0.07 + rand() * 0.1;
    const reach = side * (f.half + 0.15 + rand() * 0.95);
    return {
      geo: new DodecahedronGeometry(1, 0),
      x: f.x + f.nx * reach, y: size * 0.3, z: f.z + f.nz * reach,
      sx: size * 1.2, sy: size * 0.6, sz: size, ry: rand() * TAU,
      color: mixHex(stone, rand() < 0.5 ? BLACK : WHITE, 0.1 + rand() * 0.25),
    };
  });
}

// ---------------------------------------------------------------- assembly

function waterMaterial(liquid, recipe, tex) {
  const style = liquidStyle(liquid.style);
  return new MeshStandardMaterial({
    color: WHITE,
    map: tex,
    emissive: recipe.liquidColor,
    emissiveMap: tex,
    emissiveIntensity: liquid.emissiveIntensity,
    roughness: style.roughness,
    metalness: style.metalness,
    transparent: true,
    opacity: style.opacity,
    depthWrite: false,
  });
}

function shoreMaterial(recipe, styleName) {
  const glows = recipe.tone === 'dark';
  return new MeshStandardMaterial({
    vertexColors: true, transparent: true, depthWrite: false, roughness: 0.9, metalness: 0,
    emissive: glows ? recipe.liquidColor : 0x000000, emissiveIntensity: glows ? liquidStyle(styleName).shoreGlow : 0,
  });
}

export function buildLiquidShape(liquid, recipe) {
  const frames = liquid.shape === 'river' ? riverFrames(liquid) : pondFrames(liquid.at, POND_RADIUS);
  const tex = recipeLiquidTexture(recipe, liquid.style);
  const planar = (x, z) => [(x - frames[0].x) / (2 * POND_RADIUS) + 0.5, (z - frames[0].z) / (2 * POND_RADIUS) + 0.5];
  const along = (_x, _z, t, line) => [t, line.k > 0 ? 1 : 0];
  const shore = new Mesh(ribbon(frames, shoreLines(liquid.shape, recipe, liquidStyle(liquid.style)), along, SHORE_Y), shoreMaterial(recipe, liquid.style));
  const water = new Mesh(ribbon(frames, waterLines(liquid.shape), liquid.shape === 'river' ? along : planar, WATER_Y), waterMaterial(liquid, recipe, tex));
  shore.receiveShadow = true;
  water.receiveShadow = true;
  shore.renderOrder = -1;
  const pebbles = cachedBuild(recipe, keyOf('pebbles', liquid), () => {
    // The seed names the scene's own placement (pond spot or river arc), so no two liquids share pebbles.
    const rand = propRand('liquid', { spots: [liquid.shape, liquid.at, liquid.arc] });
    return mergeParts(pebbleParts(rand, frames, recipe, liquid.shape));
  });
  const stones = mergedMesh(pebbles, { roughness: 0.9 });
  const group = new Group();
  group.add(shore, water, stones);
  return { group, tex };
}

