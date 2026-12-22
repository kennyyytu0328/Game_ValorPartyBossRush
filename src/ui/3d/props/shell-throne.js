// Shell throne: a giant open scallop, its fluted fan standing behind the seat, a pearl set in the back, coral arms and a
// harp with glowing strings on one side.
import { PlaneGeometry, SphereGeometry } from '../vendor/three-slim.js';
import { limb, sculpt } from '../sculpt.js';
import { mixHex } from '../palette.js';
import { BLACK, TAU, WHITE } from '../constants.js';
import { addLandmark } from './landmark.js';

const FLUTES = 11;
const FAN_SEGMENTS = 66;
const FAN_ROWS = 7;
const COARSE = [44, 3]; // the back of the fan and the seat shell
const FAN_SWEEP = 2.5; // radians the fan covers, centred on straight up
const FAN_RADIUS = 4.5;
const FAN_CUP = 1.25;
const FLUTE_DEPTH = 0.2;
const STRINGS = 9;

// One face of a scallop valve, hinged at the origin and opening upwards; `back` turns the face round and moves it a
// little behind, so the pair is a shell with a thickness.
function valve(back, segments = FAN_SEGMENTS, rows = FAN_ROWS) {
  const flat = new PlaneGeometry(back ? -1 : 1, 1, segments, rows);
  return sculpt(flat, (v) => {
    const across = v.x * 2;
    const out = v.y + 0.5;
    const angle = across * (FAN_SWEEP / 2);
    const flute = Math.cos(across * FLUTES * Math.PI);
    const radius = FAN_RADIUS * (0.05 + 0.95 * out) * (1 - 0.12 * across * across) * (1 + 0.035 * flute * out);
    const rim = back ? 0.16 * (1 - out ** 6) : 0;
    v.set(Math.sin(angle) * radius, Math.cos(angle) * radius, FAN_CUP * out ** 2.2 - 0.35 * out + FLUTE_DEPTH * flute * out - rim);
  });
}

function shellParts(colours) {
  const fan = [valve(false), valve(true, ...COARSE)].map((geo) => ({ geo, y: 0.35, z: -0.6, rx: -0.12, gradient: [colours.deep, colours.lip] }));
  const base = { geo: valve(true, ...COARSE), y: 0.5, z: -0.5, rx: 1.42, sx: 0.62, sy: 0.62, sz: 0.5, gradient: [colours.deep, colours.lip] };
  const hinge = { geo: limb([[-1.5, 0.35, -0.7], [0, 0.62, -0.75], [1.5, 0.35, -0.7]], [0.16, 0.42, 0.16], { segs: 8, steps: 4, side: [0, 0, 1] }), gradient: [colours.deep, colours.mid] };
  return [...fan, base, hinge];
}

function branch(points, radii, colours) {
  return { geo: limb(points, radii, { segs: 6, steps: 3, side: [0.2, 0.1, 1] }), gradient: [colours.coral, colours.coralTip] };
}

// Coral growing up either side of the seat as arm rests.
function armParts(colours) {
  return [-1, 1].flatMap((side) => [
    branch([[side * 1.5, 0.1, -0.3], [side * 1.75, 0.9, 0.2], [side * 1.6, 1.35, 1.0], [side * 1.75, 1.5, 1.6]], [0.24, 0.2, 0.17, 0.09], colours),
    branch([[side * 1.7, 0.7, 0.1], [side * 2.2, 1.3, 0.3], [side * 2.35, 2.0, 0.2]], [0.15, 0.12, 0.06], colours),
    branch([[side * 1.65, 1.2, 0.7], [side * 2.05, 1.7, 0.9], [side * 2.1, 2.15, 1.0]], [0.12, 0.09, 0.05], colours),
    branch([[side * 1.6, 0.1, 0.6], [side * 1.68, 0.8, 0.9], [side * 1.6, 1.35, 1.1]], [0.14, 0.12, 0.1], colours),
  ]);
}

const HARP_AT = { x: 5.0, z: 0.5, ry: -0.35, sx: 1.05 };
const NECK = [[-0.95, 2.35, 0], [-0.3, 2.35, 0], [0.45, 2.75, 0], [1.15, 3.25, 0]];
const neckHeight = (t) => 2.35 + 0.9 * t * t;

function harpParts(colours) {
  const gold = [colours.goldDark, colours.gold];
  const piece = (points, radii) => ({ geo: limb(points, radii, { segs: 7, steps: 3, side: [0, 0, 1] }), ...HARP_AT, gradient: gold });
  return [
    piece([[-0.9, 2.45, 0], [-0.35, 1.2, 0], [0.7, 0.1, 0]], [0.14, 0.2, 0.3]), // sound box
    piece(NECK, [0.12, 0.14, 0.13, 0.17]),
    piece([[1.15, 3.35, 0], [1.42, 1.8, 0], [0.85, 0.1, 0]], [0.17, 0.12, 0.2]), // pillar
    piece([[0.1, 0.1, 0], [0.8, 0.14, 0], [1.4, 0.1, 0]], [0.12, 0.3, 0.12]),
  ];
}

function stringParts(colours) {
  return Array.from({ length: STRINGS }, (_, i) => {
    const t = (i + 0.7) / STRINGS;
    const x = -0.75 + t * 1.75;
    const foot = Math.max(0.25, 2.1 - t * 2.3);
    return { geo: limb([[x, foot, 0], [x, neckHeight(t), 0]], [0.024, 0.024], { segs: 4, steps: 1 }), ...HARP_AT, color: colours.string };
  });
}

function pearlParts(colours) {
  const small = Array.from({ length: 7 }, (_, i) => {
    const angle = ((i - 3) / 3) * 0.95;
    return { geo: new SphereGeometry(0.15, 7, 5), x: Math.sin(angle) * 2.9, y: 0.35 + Math.cos(angle) * 2.9, z: -0.42, color: colours.pearl };
  });
  return [
    { geo: new SphereGeometry(0.62, 16, 12), y: 2.45, z: -0.28, gradient: [colours.pearlShade, colours.pearl] },
    ...small,
  ];
}

export function addShellThrone(root, params, anim, recipe) {
  const shell = recipe.secondaryA;
  const colours = {
    deep: mixHex(shell, BLACK, 0.55), mid: mixHex(shell, BLACK, 0.2), lip: mixHex(shell, WHITE, 0.5),
    coral: mixHex(recipe.accent, BLACK, 0.35), coralTip: mixHex(recipe.accent, WHITE, 0.3),
    gold: mixHex(shell, WHITE, 0.62), goldDark: mixHex(shell, BLACK, 0.35),
    string: mixHex(recipe.secondaryB, WHITE, 0.4), pearl: mixHex(recipe.key.color, WHITE, 0.5), pearlShade: mixHex(shell, WHITE, 0.3),
  };
  const meshes = addLandmark(root, 'shellThrone', params, recipe, [
    { name: 'shell', parts: () => shellParts(colours), mesh: { cast: true, flat: false, roughness: 0.45 } },
    { name: 'frame', parts: () => [...armParts(colours), ...harpParts(colours)], mesh: { cast: true, flat: false, roughness: 0.5 } },
    { name: 'pearls', parts: () => pearlParts(colours), mesh: { flat: false, roughness: 0.15, emissive: recipe.key.color, emissiveIntensity: 0.16 } },
    { name: 'strings', parts: () => stringParts(colours), mesh: { flat: false, roughness: 0.4, emissive: recipe.secondaryB, emissiveIntensity: 0.8 } },
  ]);
  const strings = meshes.filter((_, i) => i % 4 === 3);
  anim.tickers?.push((t) => strings.forEach(({ material }) => { material.emissiveIntensity = 0.8 + 0.35 * Math.sin((t * TAU) / 5); }));
}
