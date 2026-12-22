// Head, face and hair of the hero rig (hero-cute.js). The head is one smooth skin, the face is painted flat
// on it, and the hair is one sculpted mass with a window cut out for the face. Authored in world units, facing +Z.
import { blend, carve, decal, ellipsoid, meshField, once, oval, taper } from './blend.js';
import { limb } from './sculpt.js';
import { mixHex } from './palette.js';
import { BLACK, WHITE } from './constants.js';

const SIDES = [-1, 1];
const BLUSH = 0xff7f8e;
const MOUTH = 0x9c3040;
const LASH = 0x2a1a24;
const SHADOW = 0xb98be0;

const HEAD = blend([
  ellipsoid([0, 1.21, 0.02], [0.4, 0.37, 0.36]),
  ...SIDES.map((s) => ellipsoid([s * 0.17, 1.06, 0.13], [0.2, 0.16, 0.2])),
  ...SIDES.map((s) => ellipsoid([s * 0.4, 1.14, 0.0], [0.05, 0.08, 0.06])),
], 0.08);
export const headSkin = once(() => meshField(HEAD, { min: [-0.56, 0.74, -0.46], max: [0.56, 1.68, 0.5], step: 0.138 }));

// ---- face -------------------------------------------------------------------------------------------

const EYE = [0.158, 1.145, 0.4];
const onFace = (at, outline, color, { lift = 0.008, rings = 1, up } = {}) => ({ geo: decal(HEAD, { at, outline, lift, rings, up }), color });

const LASHES = [[0.082, 0.062, 0.9], [0.09, 0.02, 0.5]];
// Over a mask the eyes have to carry the whole face: longer lashes, one more of them, and a wash of eye shadow.
const BOLD_LASHES = [[0.068, 0.092, 1.1], [0.096, 0.068, 0.75], [0.108, 0.024, 0.4]];

function eye(s, iris, lashes, masked) {
  const at = [s * EYE[0], EYE[1], EYE[2]];
  const disc = (w, h, color, lift, centre = [0, 0], points = 14) => onFace(at, oval(w, h, points, centre), color, { lift, rings: points > 12 ? 2 : 1 });
  const bold = lashes && masked;
  const parts = [
    ...(bold ? [disc(0.104, 0.1, SHADOW, 0.005, [s * 0.016, 0.042], 12)] : []),
    disc(0.082, 0.108, LASH, 0.008),
    disc(0.07, 0.094, mixHex(iris, BLACK, 0.25), 0.012, [0, -0.006]),
    disc(0.052, 0.042, mixHex(iris, WHITE, 0.5), 0.016, [0, -0.048], 10),
    disc(0.036, 0.052, 0x0c0a14, 0.02, [0, 0.012], 10),
  ];
  // Lashes at the outer corner.
  if (lashes) (bold ? BOLD_LASHES : LASHES).forEach(([x, y, rise]) => parts.push(onFace([s * (EYE[0] + x), EYE[1] + y, EYE[2] - 0.04], oval(bold ? 0.014 : 0.011, bold ? 0.055 : 0.036, 6), LASH, { up: [s, rise, 0], lift: 0.012 })));
  return parts;
}

// A small open smile: flat on top, round below.
const smile = (lift) => onFace([0, 1.005, 0.4], [[-0.054, 0.018], [-0.036, -0.018], [0, -0.034], [0.036, -0.018], [0.054, 0.018], [0, 0.008]], MOUTH, { lift });

// A cloth over nose, mouth and cheeks, painted on like the face: its upper edge runs right under the eyes and rises over the
// nose, its lower one goes under the chin. Scarf, hair or hood hide where it ends.
const MASK_AT = [0, 0.98, 0.4];
const MASK_HALF = [[0, 0.135], [0.05, 0.105], [0.1, 0.07], [0.2, 0.06], [0.32, 0.075], [0.46, 0.1], [0.6, 0.12], [0.6, -0.12], [0.4, -0.24], [0.2, -0.3]];
const MASK_OUTLINE = [...MASK_HALF.map(([x, y]) => [-x, y]), [0, -0.32], ...MASK_HALF.slice(1).reverse()];
const maskSkin = once(() => decal(HEAD, { at: MASK_AT, outline: MASK_OUTLINE, lift: 0.024, rings: 4 }));

// `brow` slants the brows: above 0 gentle, below 0 stern.
export function faceParts({ eye: iris, lashes, brow, masked, beard, trim, skin, hair }) {
  return [
    ...SIDES.flatMap((s) => [
      ...eye(s, iris, lashes, masked),
      onFace([s * 0.165, 1.302, 0.34], oval(0.062, 0.015, 8), mixHex(hair, BLACK, 0.35), { up: [s * brow, 1, 0] }),
      ...(masked || beard ? [] : [onFace([s * 0.262, 1.03, 0.34], oval(0.055, 0.032, 10), mixHex(skin, BLUSH, 0.5))]),
    ]),
    ...(masked ? [{ geo: maskSkin(), color: mixHex(trim, BLACK, 0.42) }] : [smile(beard ? 0.03 : 0.012)]),
  ];
}

// The two highlights of an eye, as one geometry each.
export const glints = SIDES.map((s) => once(() => decal(HEAD, { at: [s * EYE[0] - 0.026, EYE[1] + 0.042, EYE[2]], outline: oval(0.023, 0.028, 8), lift: 0.026 })));

// ---- hair -------------------------------------------------------------------------------------------

const lock = (points, radii) => points.slice(1).map((p, i) => taper(points[i], p, radii[i], radii[i + 1]));
const CAP = ellipsoid([0, 1.26, -0.04], [0.45, 0.41, 0.42]);
const FACE_WINDOW = blend([ellipsoid([0, 1.05, 0.44], [0.33, 0.29, 0.36]), ellipsoid([0, 0.8, 0.2], [0.36, 0.3, 0.3])], 0.06);

// Flat pointed strands over the forehead, swept to one side, and one in front of each ear: [root, bend, tip] and widths.
const strand = (points, width) => ({ geo: limb(points, [[width * 0.8, 0.05], [width, 0.045], [0.006, 0.006]], { segs: 5, steps: 2 }) });
const STRANDS = once(() => [
  strand([[0.12, 1.57, 0.22], [0.02, 1.43, 0.375], [-0.11, 1.28, 0.4]], 0.1),
  strand([[-0.1, 1.55, 0.2], [-0.21, 1.4, 0.32], [-0.31, 1.23, 0.29]], 0.095),
  strand([[0.17, 1.55, 0.2], [0.17, 1.42, 0.355], [0.1, 1.3, 0.405]], 0.085),
  strand([[0.24, 1.52, 0.14], [0.3, 1.38, 0.27], [0.33, 1.22, 0.27]], 0.09),
  ...SIDES.map((s) => strand([[s * 0.36, 1.38, 0.1], [s * 0.415, 1.15, 0.14], [s * 0.35, 0.9, 0.17]], 0.08)),
]);

const FRINGE = () => STRANDS().slice(0, 4);

// Hair parted in the middle, for long styles.
const PARTED = once(() => SIDES.flatMap((s) => [
  strand([[s * 0.05, 1.6, 0.2], [s * 0.15, 1.45, 0.35], [s * 0.29, 1.27, 0.32]], 0.1),
  strand([[s * 0.17, 1.56, 0.14], [s * 0.29, 1.4, 0.26], [s * 0.36, 1.18, 0.22]], 0.1),
  strand([[s * 0.36, 1.36, 0.1], [s * 0.43, 1.05, 0.14], [s * 0.36, 0.68, 0.2]], 0.085),
]));
const spike = (from, bend, to, radius) => ({ geo: limb([from, bend, to], [radius, radius * 0.75, 0.008], { segs: 5, steps: 1 }) });
const SPIKES = once(() => [
  spike([0, 1.56, 0.12], [0.03, 1.78, 0.1], [0.12, 1.96, -0.02], 0.14),
  spike([-0.17, 1.54, 0.04], [-0.27, 1.71, 0.0], [-0.33, 1.87, -0.12], 0.13),
  spike([0.2, 1.53, 0.0], [0.33, 1.67, -0.05], [0.45, 1.76, -0.16], 0.13),
  spike([-0.33, 1.38, -0.05], [-0.46, 1.46, -0.12], [-0.56, 1.48, -0.24], 0.12),
  spike([0.33, 1.32, -0.08], [0.46, 1.35, -0.18], [0.55, 1.32, -0.3], 0.12),
  spike([0, 1.5, -0.24], [0, 1.64, -0.42], [-0.04, 1.68, -0.62], 0.15),
  spike([0, 1.24, -0.32], [0, 1.24, -0.5], [0.02, 1.14, -0.64], 0.15),
]);
const PONYTAIL = once(() => [{ geo: limb([[0, 1.5, -0.36], [0, 1.6, -0.56], [0.03, 1.36, -0.74], [0.05, 1.02, -0.72], [0.02, 0.76, -0.58]], [0.07, 0.13, 0.15, 0.11, 0.01], { segs: 6, steps: 2 }) }]);

const NAPE = [ellipsoid([0, 1.1, -0.2], [0.37, 0.27, 0.24]), ...[-0.25, 0, 0.25].flatMap((x) => lock([[x, 1.0, -0.28], [x * 1.25, 0.82, -0.36]], [0.11, 0.03]))];
// `mass` joins the cap as one shape; `extra` lies on top as separate pieces.
const HAIR = {
  short: { mass: NAPE, extra: [STRANDS] },
  bob: { mass: [ellipsoid([0, 1.08, -0.18], [0.43, 0.27, 0.27]), ...SIDES.map((s) => ellipsoid([s * 0.37, 1.04, -0.02], [0.1, 0.2, 0.17]))], extra: [STRANDS] },
  ponytail: { mass: [ellipsoid([0, 1.16, -0.2], [0.38, 0.28, 0.24])], extra: [STRANDS, PONYTAIL] },
  spiky: { mass: [ellipsoid([0, 1.14, -0.18], [0.38, 0.26, 0.24])], extra: [STRANDS, SPIKES] },
  long: { mass: [ellipsoid([0, 1.0, -0.24], [0.4, 0.42, 0.2]), ellipsoid([0, 0.78, -0.33], [0.33, 0.3, 0.13]), ...[-0.2, 0, 0.2].flatMap((x) => lock([[x, 0.72, -0.35], [x * 1.25, 0.42 - (x ? 0 : 0.06), -0.42]], [0.13, 0.03]))], extra: [PARTED] },
};
const HAIR_BOX = { min: [-0.62, 0.28, -0.66], max: [0.62, 1.8, 0.52], step: 0.144 };
// Under a helmet, hat or hood the crown of the hair is cut off along this plane, [height, slope], so none of it comes through.
const HELMET_LINE = [1.4, 0.3];
const HAT_LINE = [1.47, 0.14];
const COVERED = { helm: HELMET_LINE, finHelm: HELMET_LINE, wizard: HAT_LINE, moonHat: HAT_LINE };
// A hood hides all but the front of the hair, and leaves no room for the locks before the ears.
const HOODED = new Set(['hood', 'crestHood', 'ninja']);
const FRONT = (x, y, z) => Math.min(z + 0.02, y - 1.12);
const above = ([height, slope]) => (x, y, z) => height + z * slope - y;

const hairShapes = new Map();
// Merge parts of a hairstyle as worn under `headgear`.
export function hairParts(style, headgear) {
  const hair = HAIR[style];
  if (!hair) throw new Error(`missing appearance: hair ${style}`);
  const line = COVERED[headgear];
  const hooded = HOODED.has(headgear);
  const cut = hooded ? FRONT : line && above(line);
  const key = `${style}:${hooded ? 'hood' : line ?? ''}`;
  if (!hairShapes.has(key)) {
    const mass = carve(blend([CAP, ...hair.mass], 0.07), FACE_WINDOW, 0.05);
    hairShapes.set(key, meshField(cut ? carve(mass, cut, 0.03) : mass, HAIR_BOX));
  }
  return [{ geo: hairShapes.get(key) }, ...hair.extra.flatMap((make) => (hooded && make === STRANDS ? FRINGE() : make()))];
}

// A short round beard along the jaw, leaving the mouth free.
const BEARD = carve(
  blend([ellipsoid([0, 0.94, 0.2], [0.3, 0.14, 0.24]), ...SIDES.map((s) => taper([s * 0.33, 1.12, 0.12], [s * 0.2, 0.93, 0.28], 0.07, 0.1))], 0.06),
  ellipsoid([0, 1.045, 0.42], [0.12, 0.07, 0.14]), 0.03,
);
export const beardSkin = once(() => meshField(BEARD, { min: [-0.5, 0.68, -0.1], max: [0.5, 1.28, 0.56], step: 0.12 }));
