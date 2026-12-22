// Props of the spore cave (stage 1-2): giant mushrooms with lathe-turned caps and gills, and shafts of daylight.
// Colours come from the scene recipe only.
import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
} from '../vendor/three-slim.js';
import { glowSprite, jitter, lathe } from '../model-kit.js';
import { mixHex } from '../palette.js';
import { roleColour } from '../scene-recipes.js';
import { BLACK, SEED_RANGE, TAU, WHITE } from '../constants.js';
import { cachedBuild, keyOf } from './geometry-cache.js';
import { mergedMesh, mergeParts, placed, propRand, vary } from '../merge.js';

// ---------------------------------------------------------------- mushrooms

// Profiles are [radius, y] pairs for a mushroom of scale 1, ordered so the outside faces out.
const STALK_PROFILE = [[0.34, 0], [0.24, 0.25], [0.2, 0.8], [0.23, 1.3], [0.3, 1.55]];
const CAP_PROFILE = [[0.28, 1.5], [0.9, 1.52], [1.3, 1.62], [1.28, 1.78], [1.0, 2.1], [0.55, 2.38], [0.001, 2.5]];
const GILL_PROFILE = [[0.3, 1.52], [0.78, 1.5], [1.24, 1.6]];
const GILL_SEGMENTS = 24;
const GILL_DROP = 0.06;
const STALK_SEGMENTS = 8;
const CAP_SEGMENTS = 12;
const CAP_JITTER = 0.035;
// Glowing warts on the cap: [distance from the middle, height, size, how many].
const WARTS = [[0, 2.52, 0.12, 1], [0.62, 2.34, 0.1, 4], [0.98, 2.14, 0.09, 3]];
const WART_DETAIL = 0;
const PALE = 0.8;
const GILL_PALE = 0.7;
const SHADE = 0.3;
const LIT = 0.2;
const CAP_VARIANTS = 3;
const VARIANT_BLEND = 0.5;
const HALO_MIN_SCALE = 1.5;
const HALO_SIZE = 2.6;
const HALO_OPACITY = 0.3;
const HALO_HEIGHT = 2.2;
const LEAN = 0.08;

// Every other column of the underside hangs a little lower, which reads as gill ridges under flat shading.
function gillDisc() {
  const geometry = lathe(GILL_PROFILE, GILL_SEGMENTS);
  const pos = geometry.attributes.position;
  const rings = GILL_PROFILE.length;
  for (let i = 0; i < pos.count; i += 1) {
    const column = Math.floor(i / rings);
    if (i % rings > 0 && column % 2) pos.setY(i, pos.getY(i) - GILL_DROP);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function capColours(recipe, role) {
  const main = roleColour(recipe, role);
  return [main, recipe.secondaryA, mixHex(recipe.secondaryA, recipe.accent, VARIANT_BLEND)];
}

function mushroomParts(rand, [x, z, scale], cap, recipe) {
  const pale = mixHex(recipe.secondaryA, WHITE, PALE);
  const place = { x, z, ry: rand() * TAU, rx: vary(rand, LEAN), sx: scale, sy: scale, sz: scale };
  const seed = Math.floor(rand() * SEED_RANGE);
  const body = [
    { ...place, geo: lathe(STALK_PROFILE, STALK_SEGMENTS), gradient: [mixHex(pale, BLACK, SHADE), pale] },
    { ...place, geo: jitter(lathe(CAP_PROFILE, CAP_SEGMENTS), CAP_JITTER, seed), gradient: [mixHex(cap, BLACK, SHADE), mixHex(cap, WHITE, LIT)] },
    { ...place, geo: gillDisc(), color: mixHex(pale, cap, 1 - GILL_PALE) },
  ];
  const warts = WARTS.flatMap(([reach, y, size, count]) => Array.from({ length: count }, (_, i) => {
    const heading = (i / count) * TAU + rand() * 0.6;
    return {
      geo: new IcosahedronGeometry(1, WART_DETAIL),
      x: x + Math.cos(heading) * reach * scale, y: y * scale, z: z + Math.sin(heading) * reach * scale,
      sx: size * scale, sy: size * scale * 0.7, sz: size * scale, color: recipe.secondaryB,
    };
  }));
  return { body, warts };
}

export function addMushrooms(root, params, _anim, recipe) {
  const { body, warts } = cachedBuild(recipe, keyOf('mushrooms', params), () => {
    const rand = propRand('mushrooms', params);
    const caps = capColours(recipe, params.color);
    const built = params.spots.map((spot, i) => mushroomParts(rand, spot, caps[i % CAP_VARIANTS], recipe));
    return { body: mergeParts(built.flatMap((b) => b.body)), warts: mergeParts(built.flatMap((b) => b.warts)) };
  });
  root.add(mergedMesh(body, { cast: true, roughness: 0.6 }));
  root.add(mergedMesh(warts, { roughness: 0.3, emissive: recipe.secondaryB, emissiveIntensity: 1.2 }));
  params.spots.filter(([, , scale]) => scale >= HALO_MIN_SCALE).forEach(([x, z, scale]) => {
    const halo = glowSprite(recipe.secondaryB, HALO_SIZE * scale);
    halo.material.opacity = HALO_OPACITY;
    halo.position.set(x, HALO_HEIGHT * scale, z);
    root.add(halo);
  });
}

// ---------------------------------------------------------------- light shafts

const SHAFT_HEIGHT = 12;
const SHAFT_TOP = 1.4; // top width over bottom width: a shaft widens as it rises
const SHAFT_WIDTH = 1.7; // half width of a sheet over the shaft radius: wide, because its sides fade away
const SHAFT_COLUMNS = 10;
const SHAFT_ROWS = 8;
const SHAFT_STRENGTH = 0.042; // faint: the sheets overlap and the sum stays well under the backdrop's own light
const SHAFT_FADE = 1.2;
const SHAFT_TURNS = [-0.45, 0.45];

// Two crossed, additive sheets. The light is a tent over the height and fades to nothing at both sides, so a shaft has
// no edge: it melts into the ground, into the dark above and into the air beside it.
function shaftGeometry(radius, recipe) {
  const [r, g, b] = new Color(recipe.key.color).toArray();
  const colours = [];
  const sheets = SHAFT_TURNS.map((turn) => placed(new PlaneGeometry(2, SHAFT_HEIGHT, SHAFT_COLUMNS, SHAFT_ROWS), { ry: turn }));
  const flat = new PlaneGeometry(2, SHAFT_HEIGHT, SHAFT_COLUMNS, SHAFT_ROWS).attributes.position;
  sheets.forEach(({ attributes: { position } }) => {
    for (let i = 0; i < position.count; i += 1) {
      const height = flat.getY(i) / SHAFT_HEIGHT + 0.5;
      const half = radius * SHAFT_WIDTH * (1 + (SHAFT_TOP - 1) * height);
      position.setXYZ(i, position.getX(i) * half, position.getY(i), position.getZ(i) * half);
      const side = Math.cos((flat.getX(i) * Math.PI) / 2) ** 2;
      const strength = SHAFT_STRENGTH * (1 - Math.abs(2 * height - 1)) ** SHAFT_FADE * side;
      colours.push(r * strength, g * strength, b * strength);
    }
  });
  const geometry = mergeParts(sheets.map((geo) => ({ geo })));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return geometry;
}

export function addShafts(root, { spots }, _anim, recipe) {
  spots.forEach(([x, z, radius]) => {
    const material = new MeshBasicMaterial({
      vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false,
    });
    const shaft = new Mesh(cachedBuild(recipe, keyOf('shaft', { radius }), () => shaftGeometry(radius, recipe)), material);
    shaft.position.set(x, SHAFT_HEIGHT / 2, z);
    root.add(shaft);
  });
}
