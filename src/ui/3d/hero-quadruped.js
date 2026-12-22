// The swamp jaguar's four-legged rig. Same contract as the two-legged hero rig (hero-cute.js): the front
// legs are the `leftArm` / `rightArm` pivots the attack loop swings, `idle` moves only the tail and head.
// Cute like the bosses: a big head on a small body, one smooth coat (blend.js) and every marking painted flat on it.
// Authored in world units, facing +Z.
import { ConeGeometry, Group, MeshBasicMaterial, OctahedronGeometry, SphereGeometry, TorusGeometry } from './vendor/three-slim.js';
import { addDetail, addPart, keepLargestCasters } from './model-parts.js';
import { vertexMesh } from './model-kit.js';
import { limb } from './sculpt.js';
import { blend, decal, ellipsoid, meshField, once, oval, taper } from './blend.js';
import { mergeParts } from './merge.js';
import { mixHex } from './palette.js';
import { BLACK, TAU, WHITE } from './constants.js';
import { attachSharedOverlays, ROLE_RING } from './shared-overlays.js';

const HEAD_HEIGHT = 2.15;
const OVERLAY_RADIUS = 0.85;
const OVERLAY_HEIGHT = 1.9;
const MAX_SHADOW_CASTERS = 4;
const HALF_PI = Math.PI / 2;
const SIDES = [-1, 1];

const CREAM = 0xfff0cf;
const FANG = 0xfffaf0;
const NOSE = 0xd9607a;
const MOUTH = 0x4a2418;
const INNER_EAR = 0xf0a58c;
const PETAL = 0xff9ec4;
const PETAL_HEART = 0xffe27a;
const EYE_IRIS = 0x5fd84e;
const EYE_PUPIL = 0x07120a;

const BODY_PIVOT = [0, 0, 0];
const HEAD_PIVOT = [0, 0.9, 0.34];
const TAIL_PIVOT = [0, 0.7, -0.56];
const SHOULDER = [0.22, 0.62, 0.33];

const TAIL_SWAY_SPEED = 1.9;
const TAIL_SWAY = 0.22;
const TAIL_LIFT_SPEED = 1.1;
const TAIL_LIFT = 0.06;
const HEAD_NOD_SPEED = 2.4;
const HEAD_NOD = 0.025;
const HEAD_TILT_SPEED = 0.8;
const HEAD_TILT = 0.05;

// ---- shapes -----------------------------------------------------------------------------------------

const BODY = blend([
  taper([0, 0.63, 0.24], [0, 0.6, -0.36], 0.29, 0.27),
  ellipsoid([0, 0.66, 0.3], [0.28, 0.3, 0.24]),
  taper([0, 0.8, 0.28], [0, 0.98, 0.38], 0.2, 0.18),
  ...SIDES.flatMap((s) => [
    ellipsoid([s * 0.18, 0.5, -0.38], [0.17, 0.27, 0.25]),
    taper([s * 0.23, 0.36, -0.44], [s * 0.24, 0.13, -0.44], 0.12, 0.095),
    ellipsoid([s * 0.24, 0.1, -0.36], [0.12, 0.085, 0.16]),
  ]),
], 0.14);
const BODY_BOX = { min: [-0.5, -0.1, -0.86], max: [0.5, 1.3, 0.74], step: 0.108 };

const HEAD = blend([
  ellipsoid([0, 1.2, 0.5], [0.41, 0.34, 0.35]),
  ...SIDES.flatMap((s) => [
    ellipsoid([s * 0.21, 1.08, 0.6], [0.18, 0.16, 0.17]),
    ellipsoid([s * 0.07, 1.055, 0.84], [0.105, 0.085, 0.1]),
    ellipsoid([s * 0.29, 1.51, 0.44], [0.14, 0.145, 0.09]),
  ]),
  ellipsoid([0, 0.97, 0.79], [0.1, 0.06, 0.08]),
], 0.09);
const HEAD_BOX = { min: [-0.56, 0.74, 0.04], max: [0.56, 1.8, 1.08], step: 0.089 };

const legField = (s) => blend([
  ellipsoid([s * SHOULDER[0], 0.58, 0.32], [0.13, 0.21, 0.16]),
  taper([s * 0.225, 0.46, 0.35], [s * 0.235, 0.14, 0.38], 0.115, 0.095),
  ellipsoid([s * 0.24, 0.1, 0.45], [0.125, 0.085, 0.16]),
], 0.12);
const legBox = (s) => ({ min: [s * 0.23 - 0.24, -0.1, 0.04], max: [s * 0.23 + 0.24, 0.9, 0.74], step: 0.096 });

// The coat and its markings never change, so they are worked out once and every cat is merged from the same shapes.
const bySide = (build) => { const [right, left] = SIDES.map((s) => once(() => build(s))); return (side) => (side < 0 ? right() : left()); };
const bodySkin = once(() => meshField(BODY, BODY_BOX));
const headSkin = once(() => meshField(HEAD, HEAD_BOX));
const legSkin = bySide((s) => meshField(legField(s), legBox(s)));

// ---- markings ---------------------------------------------------------------------------------------

// A rosette's outline: a rounded blob with uneven edges, `turn` makes each one different.
const blotch = (r, turn, points = 10) => Array.from({ length: points }, (_, i) => {
  const a = (i / points) * TAU;
  const reach = r * (1 + 0.16 * Math.sin(a * 2 + turn) + 0.1 * Math.sin(a * 3 + turn * 2.3));
  return [Math.cos(a) * reach, Math.sin(a) * reach];
});

// [angle round the body (0 = flank, 90 = spine), z, radius], mirrored left and right with a small shift.
const ROSETTES = [
  [68, 0.1, 0.078], [66, -0.12, 0.084], [64, -0.34, 0.078], [28, 0.02, 0.082], [24, -0.18, 0.088], [30, -0.42, 0.092], [-8, -0.3, 0.076], [-12, -0.02, 0.066],
];
const BODY_DOTS = [[90, 0.02, 0.036], [90, -0.24, 0.04], [90, -0.46, 0.036], [48, -0.56, 0.036], [0, -0.52, 0.04], [-38, -0.42, 0.036]];
const BODY_AXIS_Y = 0.62;
const AROUND_REACH = 0.34;

const onBody = (side, degrees, z) => {
  const a = (degrees * Math.PI) / 180;
  return [side * Math.cos(a) * AROUND_REACH, BODY_AXIS_Y + Math.sin(a) * AROUND_REACH, z];
};
const dot = (field, at, r, turn = 0) => ({ geo: decal(field, { at, up: [0, 0.3, 1], outline: blotch(r, turn, 7) }) });

const bodyMarkings = once(() => {
  const dark = [];
  const hearts = [];
  SIDES.forEach((side) => ROSETTES.forEach(([degrees, z, r], i) => {
    const turn = i * 1.7 + side;
    const spot = { at: onBody(side, degrees, z + side * 0.015), up: [0, 0.3, 1] };
    dark.push({ geo: decal(BODY, { ...spot, outline: blotch(r, turn) }) });
    hearts.push({ geo: decal(BODY, { ...spot, outline: blotch(r * 0.52, turn + 1, 7), lift: 0.014 }) });
  }));
  BODY_DOTS.forEach(([degrees, z, r], i) => (degrees === 90 ? [1] : SIDES).forEach((side) => dark.push(dot(BODY, onBody(side, degrees, z), r, i))));
  dark.push(...SIDES.flatMap((s) => toes(BODY, s * 0.24, 0.085, -0.18)));
  return { dark, hearts, bib: decal(BODY, { at: [0, 0.62, 0.6], outline: oval(0.15, 0.22, 12), rings: 2 }) };
});

// Short lines that split a paw into toes.
const toes = (field, x, y, z) => [-0.042, 0.042].map((dx) => ({ geo: decal(field, { at: [x + dx, y, z], outline: oval(0.009, 0.04, 6) }) }));

// ---- parts ------------------------------------------------------------------------------------------

// A group at `pivot` whose parts are authored in world coordinates and baked relative to the pivot.
function layer(parent, pivot) {
  const group = new Group();
  group.position.set(...pivot);
  parent.add(group);
  const shift = (part) => ({ ...part, x: (part.x ?? 0) - pivot[0], y: (part.y ?? 0) - pivot[1], z: (part.z ?? 0) - pivot[2] });
  return {
    group,
    part: (parts, material, flash) => addPart(group, mergeParts(parts.map(shift)), material, 0, 0, 0, 0, 0, 0, flash),
    painted: (parts, baseColor, flash, roughness = 0.7) => vertexMesh(group, parts.map(shift), { baseColor, roughness, metalness: 0 }, flash),
    detail: (geo, material) => addDetail(group, geo.translate(...pivot.map((n) => -n)), material, 0, 0, 0),
  };
}

function buildTorso(body, m, flash) {
  const torso = layer(body, BODY_PIVOT);
  const coat = m.skin.map.userData.baseColor;
  const { dark, hearts, bib } = bodyMarkings();
  const heartColor = mixHex(coat, BLACK, 0.22);
  torso.part([{ geo: bodySkin() }], m.skin, flash);
  torso.part(dark, m.hair, flash);
  torso.painted([...hearts.map((part) => ({ ...part, color: heartColor })), { geo: bib, color: CREAM }], coat, flash);
}

// A wreath of leaves round the neck, with one fang hanging from it.
const WREATH = { y: 0.9, z: 0.32, rx: 0.235, tilt: 0.42, leaves: 10 };
function buildWreath(body, m, flash) {
  const wreath = layer(body, BODY_PIVOT);
  const onRing = (a, reach) => {
    const [x, flat] = [Math.sin(a) * reach, Math.cos(a) * reach];
    return { x, y: WREATH.y - flat * Math.sin(WREATH.tilt), z: WREATH.z + flat * Math.cos(WREATH.tilt) };
  };
  const leaves = Array.from({ length: WREATH.leaves }, (_, i) => {
    const a = ((i + 0.5) / WREATH.leaves) * TAU; // a gap at the front for the fang
    return { geo: new OctahedronGeometry(1, 0), ...onRing(a, WREATH.rx + 0.055), ry: a, rx: 0.75 + (i % 2) * 0.25, sx: 0.06, sy: 0.022, sz: 0.12 };
  });
  wreath.part([{ geo: new TorusGeometry(WREATH.rx, 0.035, 4, 11), y: WREATH.y, z: WREATH.z, rx: HALF_PI + WREATH.tilt }, ...leaves], m.cape, flash);
  const front = onRing(0, WREATH.rx + 0.09);
  wreath.painted([{ geo: new ConeGeometry(0.04, 0.14, 6), ...front, y: front.y - 0.07, rx: Math.PI, color: FANG }], FANG, flash);
}

const headMarkings = once(() => {
  const parts = [
    // A dark rim round each eye.
    ...SIDES.map((s) => ({ geo: decal(HEAD, { at: [s * 0.176, 1.205, 0.82], outline: oval(0.128, 0.144, 12), rings: 2, lift: 0.02 }) })),
    // Three forehead stripes.
    { geo: decal(HEAD, { at: [0, 1.48, 0.72], outline: oval(0.022, 0.075, 8) }) },
    ...SIDES.map((s) => ({ geo: decal(HEAD, { at: [s * 0.085, 1.46, 0.72], up: [s * 0.35, 1, 0], outline: oval(0.019, 0.058, 8) }) })),
  ];
  SIDES.forEach((s) => {
    parts.push(
      // Cheek stripes, spots on the back of the head and dark backs to the ears.
      { geo: decal(HEAD, { at: [s * 0.4, 1.17, 0.62], up: [0, 0.25, 1], outline: oval(0.017, 0.07, 7) }) },
      { geo: decal(HEAD, { at: [s * 0.38, 1.07, 0.62], up: [0, -0.15, 1], outline: oval(0.016, 0.06, 7) }) },
      { geo: decal(HEAD, { at: [s * 0.3, 1.53, 0.34], outline: oval(0.078, 0.07, 8) }) },
      dot(HEAD, [s * 0.13, 1.42, 0.2], 0.048, s), dot(HEAD, [s * 0.27, 1.25, 0.18], 0.052, s + 2), dot(HEAD, [s * 0.1, 1.2, 0.1], 0.05, s + 4),
      dot(HEAD, [s * 0.42, 1.3, 0.42], 0.045, s + 1),
    );
  });
  return parts;
});

const faceDetails = once(() => {
  const parts = [
    { geo: decal(HEAD, { at: [0, 0.98, 0.9], outline: oval(0.09, 0.05, 8) }), color: CREAM },
    { geo: new SphereGeometry(0.05, 8, 5), y: 1.115, z: 0.935, sx: 1.15, sy: 0.72, sz: 0.6, color: NOSE },
    { geo: decal(HEAD, { at: [0, 1.05, 0.95], outline: oval(0.009, 0.04, 6), lift: 0.016 }), color: MOUTH },
  ];
  SIDES.forEach((s) => {
    parts.push(
      { geo: decal(HEAD, { at: [s * 0.075, 1.05, 0.95], outline: oval(0.095, 0.072, 10), rings: 2 }), color: CREAM },
      { geo: decal(HEAD, { at: [s * 0.055, 0.995, 0.93], up: [s * 0.9, 0.5, 0], outline: oval(0.009, 0.048, 6), lift: 0.016 }), color: MOUTH },
      { geo: new ConeGeometry(0.015, 0.05, 5), x: s * 0.075, y: 0.965, z: 0.905, rx: Math.PI, color: WHITE },
      { geo: decal(HEAD, { at: [s * 0.3, 1.52, 0.54], outline: oval(0.07, 0.075, 8) }), color: INNER_EAR },
    );
  });
  return parts;
});

// A pink marsh lily tucked beside one ear.
function lily() {
  const at = { x: 0.2, y: 1.53, z: 0.53 };
  const petals = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * TAU;
    return { geo: new OctahedronGeometry(1, 0), x: at.x + Math.sin(a) * 0.055, y: at.y + Math.cos(a) * 0.055, z: at.z + 0.03, rz: -a, sx: 0.036, sy: 0.065, sz: 0.02, color: PETAL };
  });
  return [...petals, { geo: new OctahedronGeometry(0.03, 0), ...at, z: at.z + 0.05, color: PETAL_HEART }];
}

const EYE = { x: 0.172, y: 1.215, z: 0.8, r: [0.118, 0.135, 0.07] };
const eyeField = (s) => ellipsoid([s * EYE.x, EYE.y, EYE.z], EYE.r);

// Big shining cat eyes: white, dark rim, iris lighter below, tall pupil, and a slanted lid for the hunter's look.
function eyeParts(s, coat) {
  const ball = eyeField(s);
  const front = [s * (EYE.x + 0.012), EYE.y, EYE.z + EYE.r[2]];
  const disc = (outline, lift, color, rings = 2) => ({ geo: decal(ball, { at: front, outline, lift, rings }), color });
  return [
    { geo: new SphereGeometry(1, 12, 4, 0, TAU, 0, HALF_PI), x: s * EYE.x, y: EYE.y, z: EYE.z, rx: HALF_PI, sx: EYE.r[0], sy: EYE.r[2], sz: EYE.r[1], color: 0xfbfdff },
    disc(oval(0.1, 0.118), 0.004, mixHex(EYE_IRIS, BLACK, 0.7)),
    disc(oval(0.088, 0.106), 0.008, EYE_IRIS),
    disc(oval(0.052, 0.032, 8, [0, -0.06]), 0.012, mixHex(EYE_IRIS, WHITE, 0.55), 1),
    disc(oval(0.05, 0.078, 10), 0.016, EYE_PUPIL),
    { geo: new SphereGeometry(1, 10, 2, 0, TAU, 0, 0.92), x: s * EYE.x, y: EYE.y, z: EYE.z, rz: s * 0.26, sx: EYE.r[0] * 1.2, sy: EYE.r[1] * 1.14, sz: EYE.r[2] * 1.6, color: mixHex(coat, BLACK, 0.3) },
  ];
}

function buildHead(body, m, flash) {
  const head = layer(body, HEAD_PIVOT);
  const coat = m.skin.map.userData.baseColor;
  head.part([{ geo: headSkin() }], m.skin, flash);
  head.part(headMarkings(), m.hair, flash);
  head.painted([...faceDetails(), ...lily()], coat, flash);
  head.painted(SIDES.flatMap((s) => eyeParts(s, coat)), EYE_IRIS, null, 0.2).castShadow = false;
  const glint = new MeshBasicMaterial({ color: WHITE });
  SIDES.forEach((s) => {
    const at = [s * EYE.x - 0.028, EYE.y + 0.032, EYE.z + EYE.r[2]];
    head.detail(decal(eyeField(s), { at, outline: oval(0.022, 0.026, 8), lift: 0.022 }), glint).userData.eyeHighlight = true;
  });
  return head.group;
}

const LEG_DOTS = [[0.36, 0.62, 0.34, 0.05], [0.34, 0.44, 0.4, 0.04], [0.34, 0.45, 0.27, 0.036], [0.34, 0.28, 0.36, 0.036]];
const legMarkings = bySide((side) => {
  const field = legField(side);
  return [...LEG_DOTS.map(([x, y, z, r], i) => dot(field, [side * x, y, z], r, i + side)), ...toes(field, side * 0.24, 0.085, 0.63)];
});

function buildForeleg(body, m, flash, side) {
  const leg = layer(body, [side * SHOULDER[0], SHOULDER[1], SHOULDER[2]]);
  leg.part([{ geo: legSkin(side) }], m.skin, flash);
  leg.part(legMarkings(side), m.hair, flash);
  return leg.group;
}

// The tail rises behind the back in an S and ends in a dark tip; bands are short sleeves round the same path.
const TAIL_PATH = [[0, 0.66, -0.46], [0, 0.73, -0.72], [0.03, 0.88, -0.87], [0.05, 1.08, -0.88], [0.03, 1.27, -0.96], [0, 1.33, -1.1]];
const TAIL_RADII = [0.085, 0.075, 0.07, 0.068, 0.07, 0.05];
const TAIL_SLEEVES = [[1, 0.35], [2, 0.1], [2, 0.6]];
function buildTail(body, m, flash) {
  const tail = layer(body, TAIL_PIVOT);
  tail.part([{ geo: limb(TAIL_PATH.slice(0, 5), TAIL_RADII.slice(0, 5), { segs: 8, steps: 2 }) }], m.skin, flash);
  const along = (i, u) => TAIL_PATH[i].map((n, axis) => n + (TAIL_PATH[i + 1][axis] - n) * u);
  const sleeves = TAIL_SLEEVES.map(([i, u]) => ({ geo: limb([along(i, u), along(i, u + 0.25)], [0.083, 0.083], { segs: 8, steps: 1 }) }));
  const tip = { geo: limb(TAIL_PATH.slice(3), [0.076, 0.092, 0.05], { segs: 8, steps: 2 }) };
  tail.part([...sleeves, tip], m.hair, flash);
  return tail.group;
}

// Builds the whole cat under `body` (also what a static trapped-jaguar prop needs).
// Returns the pivots a rig animates: the tail, the head and the two front legs.
export function buildJaguarBody(body, materials, flashMeshes = []) {
  buildTorso(body, materials, flashMeshes);
  buildWreath(body, materials, flashMeshes);
  const tail = buildTail(body, materials, flashMeshes);
  const head = buildHead(body, materials, flashMeshes);
  const rightArm = buildForeleg(body, materials, flashMeshes, -1);
  const leftArm = buildForeleg(body, materials, flashMeshes, 1);
  return { tail, head, rightArm, leftArm };
}

export function createQuadrupedRig(hero, style, materials) {
  const ringColor = ROLE_RING[hero.role];
  const root = new Group();
  const body = new Group();
  root.add(body);
  const flashMeshes = [];
  const { tail, head, rightArm, leftArm } = buildJaguarBody(body, materials, flashMeshes);
  keepLargestCasters(body, MAX_SHADOW_CASTERS);

  return {
    id: hero.id,
    side: 'hero',
    kind: 'hero',
    root,
    body,
    leftArm,
    rightArm,
    orbitals: [],
    flashMeshes,
    ranged: style.ranged,
    attackStyle: style.attackStyle,
    projColor: style.projColor,
    headHeight: HEAD_HEIGHT,
    idle: (t) => {
      tail.rotation.y = Math.sin(t * TAIL_SWAY_SPEED) * TAIL_SWAY;
      tail.rotation.x = Math.sin(t * TAIL_LIFT_SPEED) * TAIL_LIFT;
      head.rotation.x = Math.sin(t * HEAD_NOD_SPEED) * HEAD_NOD;
      head.rotation.z = Math.sin(t * HEAD_TILT_SPEED) * HEAD_TILT;
    },
    ...attachSharedOverlays(root, OVERLAY_RADIUS, OVERLAY_HEIGHT, ringColor),
  };
}
