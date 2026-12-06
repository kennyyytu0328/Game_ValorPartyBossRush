// Battle markers (rings and discs) that read on bright and dark ground: the coloured shape sits
// on a dark, normally blended backing. The backing follows the coloured material's opacity, so
// code that fades or hides a marker through `mat.opacity` keeps working.
// A marker is drawn additively with a 0.6 backing until `styleMarker` gives it another style:
// bright scenes (see `markerStyleFor`) switch the coloured part to normal blending, because an
// additive red cannot stay red on pale ground.
import {
  AdditiveBlending,
  CircleGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
} from './vendor/three-slim.js';
import { requireRecipe } from './scene-recipes.js';

const BACKING_MARGIN = 0.12; // of the ring width, on each side
const BACKING_DROP = 0.005; // backing sits this far under the coloured shape
const BACKING_RENDER_ORDER = -1; // every backing draws before every coloured mark
// A normally blended fill must not paint over the unit rings standing on it: it draws after the
// backings and before the rings. (Additive fills are order independent and keep order 0.)
const FILL_RENDER_ORDER = -0.5;
const NORMAL_BLENDING = new MeshBasicMaterial().blending;
const RING_SEGMENTS = 32;
const DISC_SEGMENTS = 40;

// Drawing style per scene tone. `ring` / `disc` are backing opacity relative to the coloured
// shape; `opacityScale` multiplies the opacity every caller writes.
export const MARKER_STYLES = Object.freeze({
  default: Object.freeze({ additive: true, ring: 0.6, disc: 0.6, opacityScale: 1 }),
  dark: Object.freeze({ additive: true, ring: 0.6, disc: 0.6, opacityScale: 1 }),
  mid: Object.freeze({ additive: false, ring: 0.4, disc: 0, opacityScale: 1.35 }),
  bright: Object.freeze({ additive: false, ring: 0.4, disc: 0, opacityScale: 1.35 }),
});

// The scene recipe's tone picks the row; a missing recipe or an unknown tone throws.
export function markerStyleFor(recipe) {
  const { tone } = requireRecipe(recipe, 'marker styles');
  const style = MARKER_STYLES[tone];
  if (!style) throw new Error(`missing appearance: marker style for tone ${tone}`);
  return style;
}

function colouredMaterial(color, opacity) {
  return new MeshBasicMaterial({
    color, transparent: true, opacity, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
  });
}

// The marker's opacity is a pure function of the value written to `mat.opacity`: every write
// updates the coloured shape and its backing at once, so no render hook (and no late frame) is involved.
function linkOpacity(mat, backMat) {
  const state = { written: mat.opacity, style: MARKER_STYLES.default };
  const effective = () => Math.min(1, state.written * state.style.opacityScale);
  const apply = (strength) => {
    backMat.opacity = effective() * strength;
  };
  Object.defineProperty(mat, 'opacity', {
    configurable: true,
    get: effective,
    set: (next) => {
      state.written = next;
      apply(state.strength);
    },
  });
  return {
    restyle(next, strength) {
      state.style = next;
      state.strength = strength;
      apply(strength);
    },
  };
}

function backingMesh(geometry, mat, style, strength) {
  const backMat = new MeshBasicMaterial({
    color: 0x000000, transparent: true, depthWrite: false, // default blending (normal), front side only
  });
  const link = linkOpacity(mat, backMat);
  link.restyle(style, strength);
  const back = new Mesh(geometry, backMat);
  back.rotation.x = -Math.PI / 2;
  back.position.y = -BACKING_DROP;
  back.renderOrder = BACKING_RENDER_ORDER;
  back.visible = strength > 0;
  return { back, link };
}

function flatMesh(geometry, mat) {
  const mesh = new Mesh(geometry, mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function assemble(kind, backGeometry, frontGeometry, mat) {
  const style = MARKER_STYLES.default;
  const { back, link } = backingMesh(backGeometry, mat, style, style[kind]);
  const group = new Group();
  const front = flatMesh(frontGeometry, mat);
  group.add(back, front);
  group.userData.marker = { kind, mat, back, front, link };
  return { group, mat };
}

// Re-draws a marker made by makeGroundRing / makeGroundDisc in the given style.
export function styleMarker(group, style) {
  const { kind, mat, back, front, link } = group.userData.marker;
  mat.blending = style.additive ? AdditiveBlending : NORMAL_BLENDING;
  front.renderOrder = kind === 'disc' && !style.additive ? FILL_RENDER_ORDER : 0;
  mat.needsUpdate = true;
  link.restyle(style, style[kind]);
  back.visible = style[kind] > 0;
}

export function makeGroundRing({ inner, outer, color, opacity, segments = RING_SEGMENTS }) {
  const margin = (outer - inner) * BACKING_MARGIN;
  return assemble(
    'ring',
    new RingGeometry(inner - margin, outer + margin, segments),
    new RingGeometry(inner, outer, segments),
    colouredMaterial(color, opacity),
  );
}

export function makeGroundDisc({ radius, color, opacity, segments = DISC_SEGMENTS }) {
  const geometry = new CircleGeometry(radius, segments);
  return assemble('disc', geometry, geometry, colouredMaterial(color, opacity));
}

// The red danger circle the battle draws under a boss cast: a ring and a fill, both styled for the scene's tone.
const TELEGRAPH_COLOR = 0xff2d2d;
const TELEGRAPH_SEGMENTS = 40;
const TELEGRAPH_RING_Y = 0.05;
const TELEGRAPH_FILL_Y = 0.045;

export function createTelegraph(recipe) {
  const group = new Group();
  group.visible = false;
  const { group: border } = makeGroundRing({
    inner: 0.92, outer: 1.0, color: TELEGRAPH_COLOR, opacity: 0.9, segments: TELEGRAPH_SEGMENTS,
  });
  border.position.y = TELEGRAPH_RING_Y;
  const { group: fill, mat: fillMat } = makeGroundDisc({
    radius: 0.96, color: TELEGRAPH_COLOR, opacity: 0.34, segments: TELEGRAPH_SEGMENTS,
  });
  fill.position.y = TELEGRAPH_FILL_Y;
  const style = markerStyleFor(recipe);
  styleMarker(border, style);
  styleMarker(fill, style);
  group.add(border, fill);
  return { group, border, fill, fillMat };
}
