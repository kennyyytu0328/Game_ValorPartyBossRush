import {
  BoxGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
  TorusGeometry,
} from '../vendor/three-slim.js';
import { glowSprite, jitter, lathe } from '../model-kit.js';
import { crystalHues, mixHex, stoneTint } from '../palette.js';
import { roleColour } from '../scene-recipes.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';
import { createSurfaceTexture } from '../textures.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, propRand, settle, topCap, vary } from '../merge.js';

// ---------------------------------------------------------------- rocks

const CAP_LEVEL = 0.5;
const ROCK_STRETCH = [1.25, 0.8, 1];
const ROCK_COMPANIONS = [
  { dx: 1.05, dz: 0.55, size: 0.6, lift: 0.3, capped: true },
  { dx: -0.9, dz: 0.75, size: 0.3, lift: 0.14, capped: false },
];

// A recipe row names a role; the rock is that role colour lightened towards white by the scene's tone.
const ROCK_LIGHTEN = Object.freeze({ bright: 0.45, mid: 0.54, dark: 0.63 });

// A rock row's `style` (absent means the tone's pastel rock). 'basalt' is dark rock that barely lightens, with a hot
// crest lit from secondaryB, so lava fields get black rock with glowing tops instead of lilac stone. 'frosted' keeps
// the row's own rock colour (warm rock) and lets the scene's snow settle on it, with no glow.
const BASALT_LIGHTEN = 0.14;
// The crest is a small dark crown (only the top of the boulder) that glows faintly, so the rock body stays dominant.
const BASALT_CAP_LEVEL = 0.78;
// The crest is the rock itself, a little darker, with a faint hint of lava and a muted glow (no saturated cap).
const BASALT_CREST_DARKEN = 0.25;
const BASALT_CREST_LAVA = 0.12;
const BASALT_CREST_GLOW_MIX = 0.6; // glow colour: lava pulled this far towards the rock colour
const BASALT_CREST_GLOW = 0.22;
const FROSTED_LIGHTEN = 0.1;
const FROSTED_CAP_LEVEL = 0.42;
const ROCK_STYLES = Object.freeze({
  basalt: Object.freeze({ lighten: BASALT_LIGHTEN, capLevel: BASALT_CAP_LEVEL, crest: true }),
  frosted: Object.freeze({ lighten: FROSTED_LIGHTEN, capLevel: FROSTED_CAP_LEVEL, crest: false }),
});

function rockStyleOf(name) {
  if (name === undefined) return null;
  const style = ROCK_STYLES[name];
  if (!style) throw new Error(`missing appearance: rock style ${name}`);
  return style;
}

function rockColourOf(recipe, color, style) {
  if (style) return mixHex(roleColour(recipe, color), WHITE, style.lighten);
  const lighten = ROCK_LIGHTEN[recipe.tone];
  if (lighten === undefined) throw new Error(`missing appearance: rock tone ${recipe.tone}`);
  return mixHex(roleColour(recipe, color), WHITE, lighten);
}

function boulderParts(rand, [x, z, scale], rockColour, capColour, capLevel) {
  const bodies = [];
  const caps = [];
  const pieces = [{ dx: 0, dz: 0, size: 1, lift: 0.5, capped: true }, ...ROCK_COMPANIONS];
  pieces.forEach((piece) => {
    const base = jitter(new IcosahedronGeometry(1, 1), 0.17, Math.floor(rand() * SEED_RANGE));
    const turn = rand() * TAU;
    const size = piece.size * scale;
    const place = {
      x: x + piece.dx * scale, y: piece.lift * scale, z: z + piece.dz * scale, ry: turn,
      sx: ROCK_STRETCH[0] * size, sy: ROCK_STRETCH[1] * size, sz: ROCK_STRETCH[2] * size,
    };
    bodies.push({ ...place, geo: base, color: mixHex(rockColour, rand() < 0.5 ? WHITE : BLACK, rand() * 0.18) });
    if (piece.capped) caps.push({ ...place, geo: topCap(base, capLevel, rand), color: mixHex(capColour, WHITE, rand() * 0.14) });
  });
  return { bodies, caps };
}

// Moss in a bright scene, softly glowing lichen in a dark one, a hot crest on basalt.
function capColourOf(recipe, rockColour, style) {
  if (style?.crest) return mixHex(mixHex(rockColour, BLACK, BASALT_CREST_DARKEN), recipe.secondaryB, BASALT_CREST_LAVA);
  return recipe.tone === 'dark' ? mixHex(recipe.dominant, WHITE, 0.12) : mixHex(recipe.dominant, BLACK, 0.08);
}

// What a cap glows with and how strongly: the recipe's lichen colour, or a basalt crest's lava.
function capGlowOf(recipe, capColour, style, glows, rockColour) {
  if (!glows) return { emissive: BLACK, emissiveIntensity: 0 };
  if (style?.crest) return { emissive: mixHex(recipe.secondaryB, rockColour, BASALT_CREST_GLOW_MIX), emissiveIntensity: BASALT_CREST_GLOW };
  return { emissive: capColour, emissiveIntensity: 0.25 };
}

export function addRocks(root, params, _anim, recipe) {
  const { spots, color, texture = 'moss-stone' } = params;
  const style = rockStyleOf(params.style);
  const rockColour = rockColourOf(recipe, color, style);
  const capColour = capColourOf(recipe, rockColour, style);
  const { bodies, caps } = cachedBuild(recipe, keyOf('rocks', params), () => {
    const rand = propRand('rocks', { spots });
    const built = spots.map(([x, z, scale]) => boulderParts(rand, [x, z, scale], rockColour, capColour, style?.capLevel ?? CAP_LEVEL));
    return { bodies: mergeParts(built.flatMap((b) => b.bodies)), caps: mergeParts(built.flatMap((b) => b.caps)) };
  });
  const rockTex = createSurfaceTexture(texture);
  root.add(mergedMesh(bodies, { cast: true, map: rockTex, bump: 0.1, roughness: 0.85 }));
  const glows = style ? style.crest : recipe.tone === 'dark';
  root.add(mergedMesh(caps, { roughness: 0.8, bump: 0.1, ...capGlowOf(recipe, capColour, style, glows, rockColour) }));
}

// ---------------------------------------------------------------- ruins

const BASE_HEIGHT = 0.28;
const ARCH_PILLAR = 1.9;
const ARCH_SPAN = 1.15;
const ARCH_ARC = 2.2;
const BREAK_DEPTH = 0.38;

// Lowers the top ring by an amount that depends only on position, so seam copies stay together.
function snapTop(geo, height) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    if (pos.getY(i) < height / 2 - 1e-4) continue;
    const wave = 0.5 + 0.5 * Math.sin(pos.getX(i) * 9.1 + pos.getZ(i) * 5.3);
    pos.setY(i, pos.getY(i) - wave * BREAK_DEPTH);
  }
  geo.computeVertexNormals();
  return geo;
}

function pillarPieces(rand, scale, height, stone, band) {
  const shaft = snapTop(new CylinderGeometry(0.34 * scale, 0.4 * scale, height * scale, 8, 3), height * scale);
  const stones = [
    { geo: new BoxGeometry(1.15 * scale, BASE_HEIGHT * scale, 1.15 * scale), y: BASE_HEIGHT * scale / 2, ry: vary(rand, 0.2), color: mixHex(stone, BLACK, 0.12) },
    { geo: shaft, y: (BASE_HEIGHT + height / 2) * scale, color: stone },
    { geo: new BoxGeometry(0.7 * scale, 0.32 * scale, 0.5 * scale), x: 0.85 * scale, y: 0.16 * scale, z: 0.5 * scale, ry: rand() * TAU, color: mixHex(stone, BLACK, 0.2) },
  ];
  const trim = [{ geo: new TorusGeometry(0.375 * scale, 0.026 * scale, 4, 12), y: (BASE_HEIGHT + height * 0.35) * scale, rx: Math.PI / 2, color: band }];
  return { stones, trim };
}

function archPieces(rand, scale, stone, band) {
  const left = pillarPieces(rand, scale, ARCH_PILLAR * 0.55, stone, band);
  const right = pillarPieces(rand, scale, ARCH_PILLAR, stone, band);
  const shift = (list, dx) => list.map((p) => ({ ...p, x: (p.x ?? 0) + dx * scale }));
  const arch = { geo: new TorusGeometry(ARCH_SPAN * scale, 0.27 * scale, 6, 14, ARCH_ARC), y: (BASE_HEIGHT + ARCH_PILLAR) * scale, color: mixHex(stone, WHITE, 0.08) };
  return {
    stones: [...shift(left.stones, -ARCH_SPAN), ...shift(right.stones, ARCH_SPAN), arch],
    trim: [...shift(left.trim, -ARCH_SPAN), ...shift(right.trim, ARCH_SPAN)],
  };
}

const PILLAR_MIN = 1.5;
const PILLAR_SPREAD = 1.4;

export function addRuins(root, params, _anim, recipe) {
  const { stones, trim } = cachedBuild(recipe, keyOf('ruins', params), () => {
    const rand = propRand('ruins', params);
    const stone = stoneTint(recipe);
    const built = params.spots.map(([x, z, scale, rotation = 0, kind = 'pillar']) => {
      const pieces = kind === 'arch'
        ? archPieces(rand, scale, stone, recipe.secondaryB)
        : pillarPieces(rand, scale, PILLAR_MIN + rand() * PILLAR_SPREAD, stone, recipe.secondaryB);
      return {
        stones: pieces.stones.map((p) => settle(p, x, z, rotation)),
        trim: pieces.trim.map((p) => settle(p, x, z, rotation)),
      };
    });
    return { stones: mergeParts(built.flatMap((b) => b.stones)), trim: mergeParts(built.flatMap((b) => b.trim)) };
  });
  root.add(mergedMesh(stones, { cast: true, map: createSurfaceTexture('stone'), roughness: 0.82 }));
  root.add(mergedMesh(trim, { emissive: recipe.secondaryB, emissiveIntensity: 1.1, roughness: 0.4 }));
}

// ---------------------------------------------------------------- crystals

const CRYSTAL_PROFILE = [[0.001, 0], [0.22, 0.06], [0.22, 0.68], [0.001, 1]];
const CRYSTAL_SIDES = 6;
const GLOW_OPACITY = 0.5;
const GLOW_SIZE = 2.6;
const CRYSTAL_ARMS = 4;

function crystalPart(rand, hue, [x, z], radius, height, lean, heading) {
  return {
    geo: lathe(CRYSTAL_PROFILE, CRYSTAL_SIDES),
    x, z, sx: radius, sy: height, sz: radius,
    rx: lean, ry: heading,
    color: mixHex(hue, WHITE, rand() * 0.3),
  };
}

function clusterParts(rand, [x, z, scale], hues, index) {
  const parts = [{ hue: index % hues.length, part: crystalPart(rand, hues[index % hues.length], [x, z], 0.34 * scale, 1.6 * scale, 0.06, rand() * TAU) }];
  for (let i = 0; i < CRYSTAL_ARMS; i += 1) {
    const heading = (i / CRYSTAL_ARMS) * TAU + vary(rand, 0.4);
    const reach = (0.3 + rand() * 0.15) * scale;
    const hue = (index + 1 + (i % 2)) % hues.length;
    const at = [x + Math.sin(heading) * reach, z + Math.cos(heading) * reach];
    parts.push({ hue, part: crystalPart(rand, hues[hue], at, 0.22 * scale, (0.6 + rand() * 0.5) * scale, 0.3 + rand() * 0.25, heading) });
  }
  return parts;
}

export function addCrystals(root, params, _anim, recipe) {
  const hues = crystalHues(recipe);
  const groups = cachedBuild(recipe, keyOf('crystals', params), () => {
    const rand = propRand('crystals', params);
    const all = params.spots.flatMap((spot, i) => clusterParts(rand, spot, hues, i));
    return hues.map((_hue, i) => {
      const parts = all.filter((p) => p.hue === i).map((p) => p.part);
      return parts.length ? mergeParts(parts) : null;
    });
  });
  groups.forEach((geometry, i) => {
    if (!geometry) return;
    root.add(mergedMesh(geometry, { roughness: 0.25, metalness: 0.1, emissive: hues[i], emissiveIntensity: 0.55 }));
  });
  params.spots.forEach(([x, z, scale], i) => {
    const halo = glowSprite(hues[i % hues.length], GLOW_SIZE * scale);
    halo.material.opacity = GLOW_OPACITY;
    halo.position.set(x, 0.8 * scale, z);
    root.add(halo);
  });
}

// ---------------------------------------------------------------- floating shards

const SHARD_HEIGHT = 2.6;
const SHARD_BOB = 0.2;

// A shard row's `style` (absent means glowing crystal shards). 'obsidian' is dark volcanic glass: the scene's dominant
// colour darkened but still violet, glossy, with a faint rim glow of the same dominant. (Glowing from the warm
// secondaryB and fully metallic, it mirrored the warm key light and read brown-orange against the void.)
const OBSIDIAN_DARKEN = 0.6;
const OBSIDIAN_RIM_GLOW = 0.18;
const CRYSTAL_SHARD_GLOW = 0.4;
// 'marble' is a pale stone fragment adrift in the sky temple: the scene's dominant, matte, with a warm gold glow.
const MARBLE_GLOW = 0.18;
export const SHARD_STYLES = Object.freeze({
  obsidian: Object.freeze({
    hues: (recipe) => [mixHex(recipe.dominant, BLACK, OBSIDIAN_DARKEN)],
    tint: 0.08,
    roughness: 0.2,
    metalness: 0.15,
    glow: (recipe) => ({ emissive: recipe.dominant, emissiveIntensity: OBSIDIAN_RIM_GLOW }),
  }),
  marble: Object.freeze({
    hues: (recipe) => [recipe.dominant, mixHex(recipe.dominant, recipe.secondaryB, 0.25)],
    tint: 0.05,
    roughness: 0.7,
    metalness: 0.05,
    glow: (recipe) => ({ emissive: recipe.secondaryB, emissiveIntensity: MARBLE_GLOW }),
  }),
});
const CRYSTAL_SHARDS = Object.freeze({
  hues: crystalHues,
  tint: 0.25,
  roughness: 0.3,
  metalness: 0.1,
  glow: (recipe) => ({ emissive: mixHex(recipe.dominant, WHITE, 0.25), emissiveIntensity: CRYSTAL_SHARD_GLOW }),
});

function shardStyleOf(name) {
  if (name === undefined) return CRYSTAL_SHARDS;
  const style = SHARD_STYLES[name];
  if (!style) throw new Error(`missing appearance: shard style ${name}`);
  return style;
}

export function addShards(root, params, anim, recipe) {
  const style = shardStyleOf(params.style);
  const hues = style.hues(recipe);
  const { geometry, phase } = cachedBuild(recipe, keyOf('shards', params), () => {
    const rand = propRand('shards', params);
    const parts = params.spots.map(([x, z, scale, height = SHARD_HEIGHT], i) => ({
      geo: new OctahedronGeometry(1, 0),
      x, y: height, z, sx: 0.3 * scale, sy: scale, sz: 0.3 * scale,
      rx: vary(rand, 0.5), ry: rand() * TAU, rz: vary(rand, 0.5),
      color: mixHex(hues[i % hues.length], WHITE, rand() * style.tint),
    }));
    return { geometry: mergeParts(parts), phase: rand() * TAU };
  });
  const shards = mergedMesh(geometry, { roughness: style.roughness, metalness: style.metalness, ...style.glow(recipe) });
  root.add(shards);
  anim.floaters.push({ object: shards, baseY: 0, phase, bob: SHARD_BOB });
}
