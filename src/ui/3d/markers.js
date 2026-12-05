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

const BACKING_MARGIN = 0.12; // of the ring width, on each side
const BACKING_DROP = 0.005; // backing sits this far under the coloured shape
const BACKING_RENDER_ORDER = -1; // every backing draws before every coloured mark
const RING_SEGMENTS = 32;
const DISC_SEGMENTS = 40;

// Drawing style per scene tone. `ring` / `disc` are backing opacity relative to the coloured
// shape; `opacityScale` multiplies the opacity every caller writes.
export const MARKER_STYLES = Object.freeze({
  legacy: Object.freeze({ additive: true, ring: 0.6, disc: 0.6, opacityScale: 1 }),
  dark: Object.freeze({ additive: true, ring: 0.6, disc: 0.6, opacityScale: 1 }),
  bright: Object.freeze({ additive: false, ring: 0.4, disc: 0, opacityScale: 1.35 }),
});

// Scenes without a recipe keep the legacy look; only the dark tone and the legacy look are additive.
export function markerStyleFor(recipe) {
  if (!recipe) return MARKER_STYLES.legacy;
  return recipe.tone === 'dark' ? MARKER_STYLES.dark : MARKER_STYLES.bright;
}

function colouredMaterial(color, opacity) {
  return new MeshBasicMaterial({
    color, transparent: true, opacity, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
  });
}

// The marker's opacity is a pure function of the value written to `mat.opacity`: every write
// updates the coloured shape and its backing at once, so no render hook (and no late frame) is involved.
function linkOpacity(mat, backMat, style) {
  const state = { written: mat.opacity, style };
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
  const link = linkOpacity(mat, backMat, style);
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
  const style = MARKER_STYLES.legacy;
  const { back, link } = backingMesh(backGeometry, mat, style, style[kind]);
  const group = new Group();
  group.add(back, flatMesh(frontGeometry, mat));
  group.userData.marker = { kind, mat, back, link };
  return { group, mat };
}

// Re-draws a marker made by makeGroundRing / makeGroundDisc in the given style.
export function styleMarker(group, style) {
  const { kind, mat, back, link } = group.userData.marker;
  mat.blending = style.additive ? AdditiveBlending : new MeshBasicMaterial().blending;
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
