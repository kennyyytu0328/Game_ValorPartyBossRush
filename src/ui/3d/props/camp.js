// Props of the goblin camp (stage 1-3): war banners and scattered bones. Colours come from the scene recipe only.
import {
  BoxGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  OctahedronGeometry,
  TorusGeometry,
} from '../vendor/three-slim.js';
import { mixHex, stoneTint } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, propRand, settle, vary } from '../merge.js';

// ---------------------------------------------------------------- banners

const WOOD_DARKEN = 0.6;
const CLOTH_SHADE = 0.25;
const BASE_STONES = 3;
const BASE_STONE_RADIUS = 0.3;

// Pole, crossbar, cloth with an amber hem and emblem, a finial and a few stones at the foot; standing at the origin.
function bannerPieces(rand, recipe) {
  const wood = mixHex(recipe.secondaryA, BLACK, WOOD_DARKEN);
  const cloth = recipe.accent;
  const trim = recipe.secondaryB;
  const foot = Array.from({ length: BASE_STONES }, (_, i) => {
    const heading = (i / BASE_STONES) * TAU + rand();
    return {
      geo: new IcosahedronGeometry(1, 0), x: Math.cos(heading) * BASE_STONE_RADIUS, y: 0.08, z: Math.sin(heading) * BASE_STONE_RADIUS,
      sx: 0.18, sy: 0.12, sz: 0.16, ry: rand() * TAU, color: mixHex(stoneTint(recipe), BLACK, 0.2),
    };
  });
  return [
    { geo: new CylinderGeometry(0.08, 0.1, 3.6, 6), y: 1.8, color: wood },
    { geo: new BoxGeometry(1.1, 0.1, 0.1), y: 3.3, color: wood },
    { geo: new BoxGeometry(0.95, 1.7, 0.04), y: 2.4, z: 0.06, gradient: [mixHex(cloth, BLACK, CLOTH_SHADE), cloth] },
    { geo: new BoxGeometry(0.97, 0.14, 0.06), y: 3.17, z: 0.06, color: trim },
    { geo: new BoxGeometry(0.97, 0.14, 0.06), y: 1.63, z: 0.06, color: trim },
    { geo: new OctahedronGeometry(0.22, 0), y: 2.4, z: 0.09, sz: 0.35, color: trim },
    { geo: new OctahedronGeometry(0.18, 0), y: 3.7, color: trim },
    ...foot,
  ];
}

export function addBanners(root, params, _anim, recipe) {
  const geometry = cachedBuild(recipe, keyOf('banners', params), () => {
    const rand = propRand('banners', params);
    return mergeParts(params.spots.flatMap(([x, z, rotation = 0]) => bannerPieces(rand, recipe).map((piece) => settle(piece, x, z, rotation))));
  });
  root.add(mergedMesh(geometry, { cast: true, roughness: 0.85 }));
}

// ---------------------------------------------------------------- bones

const BONE_LIGHTEN = 0.72;
const SOCKET_DARKEN = 0.75;
const SHAFT_LENGTH = 0.9;
const SHAFT_RADIUS = 0.06;
const KNOB_RADIUS = 0.1;
const RIB_COUNT = 5;
const RIB_SPACING = 0.22;
const SKULL_LIFT = 0.24;
const CROSS_TURN = 0.9;
const CROSS_SHIFT = 0.18;

const boneBlock = (geo, spec) => ({ geo, ...spec });

// One long bone lying on the ground, a shaft with a knob pair at each end (turned `turn` about the vertical).
function longBone(bone, scale, turn) {
  const shaft = boneBlock(new CylinderGeometry(SHAFT_RADIUS * scale, SHAFT_RADIUS * scale, SHAFT_LENGTH * scale, 6), {
    y: SHAFT_RADIUS * scale, rz: Math.PI / 2, ry: turn, color: bone,
  });
  const knobs = [-1, 1].flatMap((end) => [-1, 1].map((side) => boneBlock(new IcosahedronGeometry(KNOB_RADIUS * scale, 0), {
    x: Math.cos(turn) * end * SHAFT_LENGTH * 0.5 * scale + Math.sin(turn) * side * 0.06 * scale,
    y: KNOB_RADIUS * scale * 0.8,
    z: -Math.sin(turn) * end * SHAFT_LENGTH * 0.5 * scale + Math.cos(turn) * side * 0.06 * scale,
    color: bone,
  })));
  return [shaft, ...knobs];
}

function skull(bone, scale) {
  const socket = mixHex(bone, BLACK, SOCKET_DARKEN);
  return [
    boneBlock(new IcosahedronGeometry(0.3 * scale, 1), { y: SKULL_LIFT * scale, sy: 0.86, sz: 1.05, color: bone }),
    boneBlock(new BoxGeometry(0.3 * scale, 0.09 * scale, 0.22 * scale), { y: 0.08 * scale, z: 0.2 * scale, color: mixHex(bone, BLACK, 0.12) }),
    ...[-1, 1].map((side) => boneBlock(new IcosahedronGeometry(0.07 * scale, 0), { x: side * 0.11 * scale, y: (SKULL_LIFT + 0.04) * scale, z: 0.25 * scale, color: socket })),
    boneBlock(new OctahedronGeometry(0.05 * scale, 0), { y: (SKULL_LIFT - 0.04) * scale, z: 0.3 * scale, color: socket }),
  ];
}

// A spine on the ground with half-ring ribs standing over it.
function ribs(bone, scale) {
  const spine = boneBlock(new CylinderGeometry(0.045 * scale, 0.045 * scale, RIB_COUNT * RIB_SPACING * scale, 5), {
    y: 0.05 * scale, rz: Math.PI / 2, color: bone,
  });
  const arches = Array.from({ length: RIB_COUNT }, (_, i) => {
    const size = scale * (1 - 0.1 * Math.abs(i - (RIB_COUNT - 1) / 2));
    return boneBlock(new TorusGeometry(0.32 * size, 0.035 * size, 4, 8, Math.PI), {
      x: (i - (RIB_COUNT - 1) / 2) * RIB_SPACING * scale, y: 0.05 * scale, ry: Math.PI / 2, color: bone,
    });
  });
  return [spine, ...arches];
}

const BONE_KINDS = {
  long: (bone, scale) => [...longBone(bone, scale, 0), ...longBone(bone, scale, CROSS_TURN).map((p) => ({ ...p, z: (p.z ?? 0) + CROSS_SHIFT * scale }))],
  skull,
  ribs,
};

export function addBones(root, params, _anim, recipe) {
  const geometry = cachedBuild(recipe, keyOf('bones', params), () => {
    const rand = propRand('bones', params);
    const bone = mixHex(recipe.secondaryA, WHITE, BONE_LIGHTEN);
    const parts = params.spots.flatMap(([x, z, scale, rotation = 0, kind = 'long']) => {
      const build = BONE_KINDS[kind];
      if (!build) throw new Error(`unknown bone kind: ${kind}`);
      return build(bone, scale).map((piece) => settle(piece, x, z, rotation + vary(rand, 0.2)));
    });
    return mergeParts(parts);
  });
  root.add(mergedMesh(geometry, { roughness: 0.8 }));
}
