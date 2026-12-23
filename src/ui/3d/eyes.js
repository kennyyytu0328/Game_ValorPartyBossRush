// The big shining eye every boss has. It carries no glow sprite: a lit eye glows through its iris material, so the pupil always stays readable.
// It faces +Z, casts no shadow and is marked userData.eye.
import { BufferGeometry, Float32BufferAttribute, Group, SphereGeometry } from './vendor/three-slim.js';
import { addDetail, mat } from './model-parts.js';
import { mergeParts } from './merge.js';
import { smoothNormals } from './sculpt.js';
import { mixHex } from './palette.js';
import { BLACK, TAU, WHITE } from './constants.js';

const PATCH_COLUMNS = 4;
const PATCH_ROWS = 8;
const PUPIL_COLOR = 0x06060a;
const LID_DROP_MAX = 0.86; // where the upper lid meets the lower one: the eye is shut
const RING_DARK = 0.7;
// The layers of a cute eye stand well apart: they are wide, so their flat facets would cut through each other otherwise.
const CUTE = { iris: [0.74, 0.82], pupil: [0.44, 0.52], white: 0xfbfdff, rows: 12, lift: { ring: 1.03, iris: 1.055, shade: 1.08, pupil: 1.105, glint: 1.13, lid: 1.17 } };

// A thin patch hugging a ball of radius r at its +Z pole, with half width w and half height h; an ellipse.
function patch(r, w, h, at = [0, 0], rows = PATCH_ROWS, columns = PATCH_COLUMNS) {
  const positions = [];
  const index = [];
  for (let row = 0; row <= rows; row += 1) {
    const v = -Math.cos((row / rows) * Math.PI); // closer rows at the ends keep the outline round
    const half = w * Math.sqrt(Math.max(0, 1 - v * v));
    for (let col = 0; col <= columns; col += 1) {
      const x = at[0] + half * ((col / columns) * 2 - 1);
      const y = at[1] + v * h;
      positions.push(x, y, Math.sqrt(Math.max(0, r * r - x * x - y * y)));
    }
  }
  const stride = columns + 1;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < columns; col += 1) {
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

// Big shining eye of a cute monster: a white ball almost filled by a tall ringed iris that is lighter below, a large round
// pupil and two highlights. With a `lid` colour an upper lid covers `lidDrop` of it, slanted by `tilt` (positive lowers the +x end).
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
    { geo: disc(CUTE.lift.ring, CUTE.iris[0] + 0.07, CUTE.iris[1] + 0.07), color: mixHex(iris, BLACK, RING_DARK) },
    { geo: disc(CUTE.lift.shade, 0.42, 0.22, [0, -0.46]), color: mixHex(iris, WHITE, 0.55) },
    { geo: disc(CUTE.lift.pupil, ...CUTE.pupil, [0, 0.05]), color: PUPIL_COLOR },
    { geo: disc(CUTE.lift.glint, 0.2, 0.23, [-0.24, 0.3]), color: WHITE },
    { geo: disc(CUTE.lift.glint, 0.1, 0.11, [0.24, -0.24]), color: WHITE },
  ], 0.12);
  addDetail(gaze, detail, material, 0, 0, 0).userData.part = 'pupil';
  return group;
}

// The layers lie close together, so the pupil stays centred when the boss turns; more columns keep their facets apart.
const CALM = {
  outline: [0.88, 0.94], iris: [0.74, 0.8], pupil: [0.36, 0.47], focus: 0.1, dark: 0x1c1018, columns: 6, rows: 10, small: [2, 6], irisShade: [0.25, 1.7],
  lift: { outline: 1.015, iris: 1.03, pupil: 1.045, glint: 1.06, lid: 1.09 },
};

// Shades a geometry from dark at its top to light at its bottom with vertex colours, which multiply the colour of the material.
function shadeUp(geo, [top, bottom]) {
  const { position } = geo.attributes;
  const ys = Array.from({ length: position.count }, (_, i) => position.getY(i));
  const [low, high] = [Math.min(...ys), Math.max(...ys)];
  const colors = ys.flatMap((y) => Array(3).fill(bottom + (top - bottom) * ((y - low) / (high - low))));
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return geo;
}

// Big round monster eye painted like the eyes of the heroes: a thick dark outline, a deep iris that is dark above and light
// below, a tall pupil and two highlights. The ball behind it has the colour `socket` of the skin. `yaw` turns the eye along the
// curve of the face; the pupil sits towards the nose, so that both eyes look at the same point. Else as cuteEye.
export function calmEye(parent, { radius, iris, socket, lid = null, lidDrop = 0, tilt = 0, glow = 0, ...place }) {
  const { group, gaze } = eyeGroup(parent, place);
  group.userData.cute = true;
  group.userData.radius = radius;
  const upper = Math.acos(1 - 2 * Math.min(LID_DROP_MAX, Math.max(0, lidDrop)));
  const covers = lid === null || upper === 0 ? [] : [{ geo: new SphereGeometry(radius * CALM.lift.lid, 16, 5, 0, TAU, 0, upper), rz: -tilt, color: lid }];
  const [ball, ballMaterial] = painted([{ geo: new SphereGeometry(radius, 14, 10), color: socket }, ...covers], 0.4);
  addDetail(group, ball, ballMaterial, 0, 0, 0).userData.part = 'lid';
  const disc = (lift, w, h, at = [0, 0], [columns, rows] = [CALM.columns, CALM.rows]) => patch(radius * lift, radius * w, radius * h, at.map((n) => n * radius), rows, columns);
  const focus = -Math.sign(place.yaw ?? 0) * CALM.focus;
  addIris(group, gaze, shadeUp(disc(CALM.lift.iris, ...CALM.iris), CALM.irisShade), iris, glow);
  group.userData.irisMaterial.vertexColors = true;
  const [detail, material] = painted([
    { geo: disc(CALM.lift.outline, ...CALM.outline), color: CALM.dark },
    { geo: disc(CALM.lift.pupil, ...CALM.pupil, [focus, 0.06]), color: PUPIL_COLOR },
    { geo: disc(CALM.lift.glint, 0.19, 0.23, [focus - 0.22, 0.32], CALM.small), color: WHITE },
    { geo: disc(CALM.lift.glint, 0.09, 0.1, [focus + 0.22, -0.28], CALM.small), color: WHITE },
  ], 0.12);
  addDetail(gaze, detail, material, 0, 0, 0).userData.part = 'pupil';
  return group;
}
