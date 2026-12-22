// Eyes with a shape of their own instead of a white ball: a lidded beast eye, a human-like eye and a glossy bead.
// None carries a glow sprite: a lit eye glows through its iris material, so the pupil always stays readable.
// Every eye faces +Z, casts no shadow and is marked userData.eye.
import { BufferGeometry, Float32BufferAttribute, Group, SphereGeometry } from './vendor/three-slim.js';
import { addDetail, mat } from './model-parts.js';
import { mergeParts } from './merge.js';
import { smoothNormals } from './sculpt.js';
import { mixHex } from './palette.js';
import { BLACK, TAU, WHITE } from './constants.js';

const BALL = [14, 10];
const PATCH_COLUMNS = 4;
const PATCH_ROWS = 8;
const PUPIL_COLOR = 0x06060a;
// Half width and half height of a pupil, as fractions of the eye radius.
const PUPILS = Object.freeze({ round: [0.36, 0.36], slit: [0.13, 0.62] });
const LIFT = { limbus: 1.01, iris: 1.02, pupil: 1.05, glint: 1.12, lid: 1.12 };
const LOWER_LID = 0.72;
const LID_DROP_MAX = 0.86; // where the upper lid meets the lower one: the eye is shut
const LIMBUS = { edge: 0.9, dark: 0.7 };
// The layers of a cute eye stand well apart: they are wide, so their flat facets would cut through each other otherwise.
const CUTE = { iris: [0.74, 0.82], pupil: [0.44, 0.52], white: 0xfbfdff, rows: 12, lift: { ring: 1.03, iris: 1.055, shade: 1.08, pupil: 1.105, glint: 1.13, lid: 1.17 } };
const HUMAN = { iris: 0.56, pupil: 0.27, stretch: 1.3, squash: 0.86, ball: [12, 8], lidDrop: 0.29, lash: 0.16, white: 0xeef2f4 };

// A thin patch hugging a ball of radius r at its +Z pole, with half width w and half height h; pointed at both ends
// when it is a slit, an ellipse otherwise.
function patch(r, w, h, at = [0, 0], rows = PATCH_ROWS) {
  const positions = [];
  const index = [];
  for (let row = 0; row <= rows; row += 1) {
    const v = -Math.cos((row / rows) * Math.PI); // closer rows at the ends keep the outline round
    const half = w * Math.sqrt(Math.max(0, 1 - v * v));
    for (let col = 0; col <= PATCH_COLUMNS; col += 1) {
      const x = at[0] + half * ((col / PATCH_COLUMNS) * 2 - 1);
      const y = at[1] + v * h;
      positions.push(x, y, Math.sqrt(Math.max(0, r * r - x * x - y * y)));
    }
  }
  const stride = PATCH_COLUMNS + 1;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < PATCH_COLUMNS; col += 1) {
      const a = row * stride + col;
      index.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geo.setIndex(index);
  return smoothNormals(geo);
}

function eyeGroup(parent, { x, y, z, yaw = 0, pitch = 0 }) {
  const group = new Group();
  group.position.set(x, y, z);
  group.userData.eye = true;
  parent.add(group);
  const gaze = new Group();
  gaze.rotation.set(pitch, yaw, 0);
  group.add(gaze);
  return { group, gaze };
}

const glossy = (color, extra = {}) => mat(color, { roughness: 0.18, metalness: 0, flat: false, ...extra });

function painted(parts, roughness) {
  const material = mat(0xffffff, { roughness, metalness: 0, flat: false });
  material.vertexColors = true;
  return [mergeParts(parts), material];
}

function addIris(group, gaze, geometry, iris, glow) {
  const material = glossy(iris, { emissive: glow > 0 ? iris : BLACK, emissiveIntensity: glow });
  addDetail(gaze, geometry, material, 0, 0, 0);
  group.userData.irisMaterial = material; // bosses that change look recolour it
}

function addPupil(gaze, radius, w, h) {
  addDetail(gaze, patch(radius * LIFT.pupil, w * radius, h * radius), glossy(PUPIL_COLOR), 0, 0, 0).userData.part = 'pupil';
}

// Beast eye: a coloured ball under a heavy upper lid and a thin lower one. `lidDrop` (0 open to 0.86 shut) is how much of the eye
// the upper lid hides, `tilt` slants the lids (positive lowers the +x end), `lid` is their colour.
export function lidEye(parent, { radius, iris, pupil = 'round', lid, lidDrop = 0.35, tilt = 0, glow = 0, ...place }) {
  const shape = PUPILS[pupil];
  if (!shape) throw new Error(`unknown pupil: ${pupil}`);
  const { group, gaze } = eyeGroup(parent, place);
  addIris(group, gaze, new SphereGeometry(radius, ...BALL), iris, glow);
  addPupil(gaze, radius, ...shape);
  const cover = radius * LIFT.lid;
  const drop = Math.min(LID_DROP_MAX, Math.max(0, lidDrop));
  const upper = Math.acos(1 - 2 * drop);
  const lower = Math.acos(LOWER_LID);
  const [geometry, material] = painted([
    { geo: new SphereGeometry(cover, 14, 6, 0, TAU, 0, upper), color: lid },
    { geo: new SphereGeometry(cover, 14, 4, 0, TAU, Math.PI - lower, lower), color: mixHex(lid, BLACK, 0.25) },
    { geo: patch(radius * LIFT.glint, radius * 0.1, radius * 0.1, [-radius * 0.3, radius * Math.min(0.28, 0.8 - 2 * drop)]), color: WHITE },
  ], 0.45);
  const lids = addDetail(group, geometry, material, 0, 0, 0, 0, 0, -tilt);
  lids.userData.part = 'lid';
  return group;
}

// Human-like eye: an almond white with a ringed iris, an upper lid edged by a dark lash line, and a glint. `lidDrop` is how
// much of the eye the lid hides; without a `lid` colour the lid is all lash.
export function humanEye(parent, { radius, iris, lash, lid = lash, lidDrop = HUMAN.lidDrop, glow = 0, ...place }) {
  const { group, gaze } = eyeGroup(parent, place);
  group.scale.set(HUMAN.stretch, HUMAN.squash, 1);
  const cover = radius * LIFT.lid;
  const upper = Math.max(HUMAN.lash, Math.acos(1 - 2 * Math.min(LID_DROP_MAX, Math.max(0, lidDrop))));
  const [geometry, material] = painted([
    { geo: new SphereGeometry(radius, ...HUMAN.ball), color: HUMAN.white },
    { geo: new SphereGeometry(cover, 12, 2, 0, TAU, upper - HUMAN.lash, HUMAN.lash), color: lash },
    { geo: new SphereGeometry(cover, 12, 4, 0, TAU, 0, upper - HUMAN.lash), color: lid },
    { geo: patch(radius * LIFT.glint, radius * 0.12, radius * 0.12, [-radius * 0.2, radius * 0.2]), color: WHITE },
  ], 0.25);
  addDetail(group, geometry, material, 0, 0, 0);
  addIris(group, gaze, patch(radius * LIFT.iris, radius * HUMAN.iris, radius * HUMAN.iris), iris, glow);
  const ring = (radius * HUMAN.iris) / LIMBUS.edge;
  const [dark, darkMaterial] = painted([
    { geo: patch(radius * LIFT.pupil, HUMAN.pupil * radius, HUMAN.pupil * radius), color: PUPIL_COLOR },
    { geo: patch(radius * LIFT.limbus, ring, ring), color: mixHex(iris, BLACK, LIMBUS.dark) },
  ], 0.18);
  addDetail(gaze, dark, darkMaterial, 0, 0, 0).userData.part = 'pupil'; // the ring turns with the gaze too
  return group;
}

// Big shining eye of a cute monster: a white ball almost filled by a tall ringed iris that is lighter below, a large round
// pupil and two highlights. With a `lid` colour an upper lid covers `lidDrop` of it, slanted by `tilt` as in lidEye.
export function cuteEye(parent, { radius, iris, lid = null, lidDrop = 0, tilt = 0, glow = 0, ...place }) {
  const { group, gaze } = eyeGroup(parent, place);
  group.userData.cute = true;
  group.userData.radius = radius;
  const upper = Math.acos(1 - 2 * Math.min(LID_DROP_MAX, Math.max(0, lidDrop)));
  const covers = lid === null || upper === 0 ? [] : [{ geo: new SphereGeometry(radius * CUTE.lift.lid, 16, 5, 0, TAU, 0, upper), rz: -tilt, color: lid }];
  const [ball, ballMaterial] = painted([{ geo: new SphereGeometry(radius, 14, 10), color: CUTE.white }, ...covers], 0.25);
  addDetail(group, ball, ballMaterial, 0, 0, 0).userData.part = 'lid';
  const disc = (lift, w, h, at = [0, 0]) => patch(radius * lift, radius * w, radius * h, at.map((n) => n * radius), CUTE.rows);
  addIris(group, gaze, disc(CUTE.lift.iris, ...CUTE.iris), iris, glow);
  const [detail, material] = painted([
    { geo: disc(CUTE.lift.ring, CUTE.iris[0] + 0.07, CUTE.iris[1] + 0.07), color: mixHex(iris, BLACK, LIMBUS.dark) },
    { geo: disc(CUTE.lift.shade, 0.42, 0.22, [0, -0.46]), color: mixHex(iris, WHITE, 0.55) },
    { geo: disc(CUTE.lift.pupil, ...CUTE.pupil, [0, 0.05]), color: PUPIL_COLOR },
    { geo: disc(CUTE.lift.glint, 0.2, 0.23, [-0.24, 0.3]), color: WHITE },
    { geo: disc(CUTE.lift.glint, 0.1, 0.11, [0.24, -0.24]), color: WHITE },
  ], 0.12);
  addDetail(gaze, detail, material, 0, 0, 0).userData.part = 'pupil';
  return group;
}

// Glossy dark bead with a glint, for a crab's stalk or an insect.
export function beadEye(parent, { radius, color, glint = WHITE, ...place }) {
  const { group, gaze } = eyeGroup(parent, place);
  addDetail(gaze, new SphereGeometry(radius, ...BALL), glossy(color, { roughness: 0.08 }), 0, 0, 0);
  const shine = mat(glint, { roughness: 0.2, metalness: 0, flat: false, emissive: glint, emissiveIntensity: 0.5 });
  addDetail(group, patch(radius * LIFT.iris, radius * 0.2, radius * 0.24, [-radius * 0.34, radius * 0.4]), shine, 0, 0, 0);
  return group;
}
