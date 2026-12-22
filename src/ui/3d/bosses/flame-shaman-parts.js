// Flame Shaman (2-2), parts: a small hunched priest under a carved mask far too big for it. Layers of fringed cloth, bare arms
// with bangles, beads and bones round its neck, a crown of feathers, a staff with a bowl of fire, and three little totems.
// Merge parts with vertex colours; it faces +z.
import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from '../vendor/three-slim.js';
import { glowSprite, vertexMesh } from '../model-kit.js';
import { limb, sculpt } from '../sculpt.js';
import { mergeParts, mergedMesh } from '../merge.js';
import { hideOnDeath } from '../model-parts.js';
import { mixHex } from '../palette.js';
import { TAU } from '../constants.js';
import { pivotAt } from './sea-ruins-parts.js';

export const SHAMAN = {
  cloth: 0xe23a3a, clothDark: 0x8a1626, trim: 0x1fc4b0, trimDark: 0x0e7f7c, gold: 0xffc23a, skin: 0xb8683c, skinDark: 0x7c3e24, mask: 0xf2542f, maskDark: 0xa82a22, paint: 0xfff1d6, dark: 0x3a1018, bone: 0xfff1d6, boneDark: 0xd8b888, wood: 0x7a3a1e,
  flame: 0xff8a1f, hot: 0xffe15a, glow: 0xff5a10, iris: 0x2fe0b8, feathers: [0xff4a2f, 0xffb02a, 0x1fc4b0],
};
const H = SHAMAN;

const MASK = { y: 2.3, z: 0.4, rx: 1.02, ry: 0.98, rz: 0.52 };
export const EYES = { x: 0.4, y: 2.42, z: 0.72, radius: 0.33 };
const SHOULDER = { x: 0.62, y: 1.36, z: 0.12 };
const HAND = [0.72, -0.42, 0.42];
const STAFF = { down: -0.78, up: 1.3, splay: 0.16 };
export const FEATHERS = { y: 2.95, z: 0.02, count: 7, spread: 1.15, length: 0.86 };
export const TOTEM = { count: 3, orbit: 2.55, y: 1.65, size: 0.3 };

const clamp01 = (n) => Math.min(1, Math.max(0, n));

// One layer of cloth: a bell with a fringe of points along its hem.
function clothLayer({ y, top, bottom, height, points, colours, trim }) {
  const cells = points * 2;
  const geo = sculpt(new CylinderGeometry(1, 1, 1, cells, 4, true), (v) => {
    const down = 0.5 - v.y;
    const turn = Math.atan2(v.x, v.z);
    const reach = top + (bottom - top) * down ** 0.8;
    const fringe = down > 0.95 ? 0.13 * Math.cos(turn * points) : 0;
    v.set(v.x * reach, -down * height + fringe, v.z * reach * 0.88);
  });
  return { geo, y, paint: (p) => { const down = clamp01((y - p.y) / height); return down > 0.9 ? trim : mixHex(colours[1], colours[0], 1 - down * 0.8); } };
}

export const clothParts = () => [
  clothLayer({ y: 1.12, top: 0.62, bottom: 0.98, height: 0.72, points: 13, colours: [H.trim, H.trimDark], trim: H.gold }), clothLayer({ y: 1.45, top: 0.5, bottom: 0.94, height: 0.68, points: 12, colours: [H.cloth, H.clothDark], trim: H.gold }), clothLayer({ y: 1.68, top: 0.36, bottom: 0.82, height: 0.5, points: 11, colours: [H.cloth, H.clothDark], trim: H.trim }),
];

export function bodyParts() {
  const belly = { geo: new SphereGeometry(1, 16, 11), y: 1.0, sx: 0.62, sy: 0.72, sz: 0.56, color: H.skinDark };
  const legs = [-1, 1].flatMap((side) => [
    { geo: limb([[side * 0.3, 0.6, 0.02], [side * 0.34, 0.2, 0.08]], [0.2, 0.16], { segs: 9, steps: 1 }), color: H.skin }, { geo: new SphereGeometry(1, 12, 8), x: side * 0.36, y: 0.14, z: 0.24, sx: 0.24, sy: 0.15, sz: 0.38, gradient: [H.skinDark, H.skin] },
    ...[-1, 0, 1].map((k) => ({ geo: new SphereGeometry(0.075, 7, 5), x: side * 0.36 + k * 0.14, y: 0.1, z: 0.58 - Math.abs(k) * 0.04, color: H.skin })),
  ]);
  return [belly, ...legs];
}

// The head behind the mask: a ball of dark hair.
export const hairPart = () => ({ geo: new SphereGeometry(1, 14, 9), y: 2.34, z: 0.0, sx: 0.86, sy: 0.82, sz: 0.66, gradient: [H.dark, mixHex(H.dark, H.cloth, 0.35)] });

export function maskParts() {
  const stripe = ({ x, y }) => {
    const side = Math.abs(x);
    if (side < 0.09 && y > 2.5) return H.paint;
    if (side > 0.5 && y < 2.24 && Math.sin((y - side * 0.5) * 22) > 0.25) return side > 0.76 ? H.trim : H.paint;
    return mixHex(H.maskDark, H.mask, clamp01((y - 1.4) * 0.9));
  };
  const board = { geo: sculpt(new SphereGeometry(1, 26, 16), (v) => { const low = Math.max(0, -v.y); v.set(v.x * MASK.rx * (1 - low * 0.2), v.y * MASK.ry, v.z * MASK.rz); }), y: MASK.y, z: MASK.z, paint: stripe };
  const nose = { geo: limb([[0, 2.5, 0.92], [0, 2.26, 1.06], [0, 2.1, 1.0]], [[0.07, 0.07], [0.14, 0.12], [0.1, 0.05]], { segs: 8, steps: 2 }), color: H.paint };
  const brows = [-1, 1].map((side) => ({ geo: limb([[side * 0.1, 2.68, 0.98], [side * 0.45, 2.88, 0.94], [side * 0.86, 2.92, 0.64]], [[0.08, 0.1], [0.12, 0.12], [0.03, 0.04]], { segs: 7, steps: 2, side: [0, 1, 0] }), color: H.maskDark }));
  return [board, nose, ...brows];
}

// Horns, teeth, beads and bangles: everything of bone and gold that does not move.
export function boneParts() {
  const horns = [-1, 1].map((side) => ({ geo: limb([[side * 0.76, 2.85, 0.3], [side * 1.2, 2.98, 0.26], [side * 1.36, 3.35, 0.3], [side * 1.18, 3.62, 0.38]], [0.18, 0.16, 0.1, 0.015], { segs: 8, steps: 3, side: [0, 0, 1] }), paint: ({ y }) => mixHex(H.boneDark, H.bone, clamp01((y - 2.85) * 1.6)) }));
  const mouth = { geo: new SphereGeometry(1, 14, 8), y: 1.78, z: 0.77, sx: 0.44, sy: 0.17, sz: 0.1, color: H.dark };
  const teeth = [-0.28, -0.1, 0.1, 0.28].flatMap((x, i) => [{ geo: new BoxGeometry(0.13, i % 3 ? 0.11 : 0.17, 0.07), x, y: 1.86, z: 0.86 - Math.abs(x) * 0.12, color: H.bone }]);
  const beads = Array.from({ length: 13 }, (_, i) => { const u = (i / 12) * 2 - 1; return { geo: new SphereGeometry(i === 6 ? 0.13 : 0.085, 7, 5), x: u * 0.52, y: 1.52 - (1 - u * u) * 0.38, z: 0.5 + (1 - u * u) * 0.3, color: i === 6 ? H.gold : i % 2 ? H.bone : H.trim }; });
  return [...horns, mouth, ...teeth, ...beads];
}

// A fan of feathers behind the mask. The group's origin is its foot, so it can sway.
export function buildFeathers(body, look, flash) {
  const group = pivotAt(body, [0, FEATHERS.y, FEATHERS.z]);
  const parts = Array.from({ length: FEATHERS.count }, (_, i) => {
    const a = (i / (FEATHERS.count - 1) - 0.5) * 2 * FEATHERS.spread;
    const long = FEATHERS.length * (1 - Math.abs(a) * 0.14);
    const at = (d, back) => [Math.sin(a) * d, Math.cos(a) * d - 0.08, -back - (i % 2) * 0.05];
    return { geo: limb([at(0, 0), at(long * 0.55, 0.03), at(long, 0.1)], [[0.06, 0.035], [0.17, 0.04], [0.02, 0.015]], { segs: 7, steps: 3, side: [Math.cos(a), -Math.sin(a), 0] }), gradient: [mixHex(H.feathers[i % 3], H.dark, 0.25), H.feathers[i % 3]] };
  });
  vertexMesh(group, parts, look, flash).castShadow = false;
  return group;
}

const flameParts = (x, y, z, size) => [[0, 0, 1, 0.3], [-0.16, 0.05, 0.62, 0.2], [0.17, 0.02, 0.7, 0.2]].map(([dx, dz, tall, wide]) => ({
  geo: limb([[x + dx * size, y, z + dz], [x + dx * 1.3 * size, y + 0.3 * tall * size, z + dz], [x + dx * size + 0.04 * size, y + 0.65 * tall * size, z + dz], [x + dx * 1.2 * size, y + tall * size, z + dz]], [wide * 0.7 * size, wide * size, wide * 0.5 * size, 0.012], { segs: 7, steps: 2 }), gradient: [H.hot, H.flame],
}));

// The fire has its origin at its foot, so `idle` can make it leap.
function buildFlame(arm, [x, y, z], size, look, halo) {
  const flame = hideOnDeath(pivotAt(arm, [x, y, z]));
  vertexMesh(flame, flameParts(0, 0, 0, size), look, null).castShadow = false;
  const glow = hideOnDeath(glowSprite(H.flame, halo));
  glow.position.set(x, y + size * 0.4, z);
  arm.add(glow);
  return flame;
}

export function buildArm(body, flash, side, looks) {
  const arm = pivotAt(body, [side * SHOULDER.x, SHOULDER.y, SHOULDER.z]);
  const [hx, hy, hz] = [side * HAND[0], HAND[1], HAND[2]];
  vertexMesh(arm, [
    { geo: limb([[-side * 0.12, 0.05, 0], [side * 0.34, -0.26, 0.1], [hx, hy, hz]], [0.17, 0.14, 0.13], { segs: 10, steps: 3, side: [0, 0.3, 1] }), gradient: [H.skinDark, H.skin] }, { geo: new SphereGeometry(0.17, 12, 9), x: hx, y: hy, z: hz, color: H.skin }, ...[-1, 0, 1].map((k) => ({ geo: new SphereGeometry(0.075, 7, 5), x: hx + k * 0.1, y: hy + 0.02, z: hz + 0.14, color: H.skin })),
  ], looks.skin, flash);
  const bangles = [0.45, 0.68].map((u) => ({ geo: new TorusGeometry(0.155, 0.045, 6, 14), x: side * (0.34 + 0.38 * u), y: -0.26 - 0.16 * u, z: 0.1 + 0.32 * u, ry: side * 0.85, color: u < 0.5 ? H.trim : H.gold }));
  vertexMesh(arm, bangles, looks.trim, null).castShadow = false;
  if (side > 0) return { arm, flame: buildFlame(arm, [hx, hy + 0.2, hz + 0.05], 0.55, looks.fire, 0.9) };
  const at = (d) => [hx - d * STAFF.splay, hy + d, hz + 0.1];
  const [bx, by, bz] = at(STAFF.up);
  const staff = [
    { geo: limb([at(STAFF.down), at(0), at(STAFF.up)], [0.05, 0.065, 0.06], { segs: 8, steps: 1 }), color: H.wood }, { geo: new CylinderGeometry(0.29, 0.1, 0.27, 12), x: bx, y: by + 0.1, z: bz, gradient: [H.clothDark, H.gold] }, { geo: new TorusGeometry(0.29, 0.045, 6, 16).rotateX(Math.PI / 2), x: bx, y: by + 0.23, z: bz, color: H.gold },
    ...[0.25, 0.95].map((d) => ({ geo: new TorusGeometry(0.08, 0.035, 6, 12).rotateX(Math.PI / 2), x: at(d)[0], y: at(d)[1], z: at(d)[2], color: H.trim })), { geo: new SphereGeometry(0.09, 8, 6), x: at(STAFF.down)[0], y: at(STAFF.down)[1], z: at(STAFF.down)[2], color: H.gold },
  ];
  vertexMesh(arm, staff, looks.trim, null).userData.part = 'held';
  return { arm, flame: buildFlame(arm, [bx, by + 0.2, bz], 0.72, looks.fire, 1.2) };
}

// Little carved faces with fire on their heads; one merged geometry is shared by all three.
export function addTotems(body, orbitals) {
  const s = TOTEM.size;
  const wood = mergeParts([
    { geo: new CylinderGeometry(s * 0.78, s * 0.7, s * 2, 10), gradient: [H.wood, H.mask] }, ...[-1, 1].map((k) => ({ geo: new CylinderGeometry(s * 0.88, s * 0.88, s * 0.24, 10), y: k * s, color: H.gold })), { geo: new BoxGeometry(s * 0.9, s * 0.3, s * 0.3), y: -s * 0.42, z: s * 0.62, color: H.dark },
    ...[-1, 1].flatMap((k) => [{ geo: new SphereGeometry(s * 0.27, 8, 6), x: k * s * 0.33, y: s * 0.24, z: s * 0.62, sz: 0.6, color: H.paint }, { geo: new SphereGeometry(s * 0.14, 7, 5), x: k * s * 0.31, y: s * 0.22, z: s * 0.78, sz: 0.5, color: H.dark }, { geo: new BoxGeometry(s * 0.16, s * 0.18, s * 0.1), x: k * s * 0.2, y: -s * 0.36, z: s * 0.78, color: H.bone }]),
  ]);
  const fire = mergeParts(flameParts(0, s * 1.1, 0, s * 1.7));
  for (let i = 0; i < TOTEM.count; i += 1) {
    const a = (i / TOTEM.count) * TAU;
    const totem = mergedMesh(wood, { flat: false, roughness: 0.7 });
    totem.position.set(Math.cos(a) * TOTEM.orbit, TOTEM.y, Math.sin(a) * TOTEM.orbit);
    Object.assign(totem.userData, { orbitAngle: a, orbitRadius: TOTEM.orbit });
    const flame = mergedMesh(fire, { flat: false, emissive: H.glow, emissiveIntensity: 1 });
    const halo = glowSprite(H.flame, 0.8);
    halo.position.y = s * 1.7;
    totem.add(flame, halo);
    body.add(totem);
    orbitals.push(totem);
  }
}
