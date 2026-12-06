// A detailed showcase pedestal (spec 5.8): a stepped plinth, the tapered body, a trim band in the recipe's accent and a
// curb of alternating stone blocks round the rim. Colours come from the scene recipe; nothing is random, and the whole
// thing costs four meshes. The group's top face sits at y = 0, where the old plain cylinder's did.
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from '../vendor/three-slim.js';
import { mixHex, stoneTint } from '../palette.js';
import { BLACK, TAU } from '../constants.js';
import { mergedMesh, mergeParts } from '../merge.js';

const SIDES = 32;
const BODY_FLARE = 1.08;
const PLINTH_HEIGHT = 0.12;
const PLINTH_FLARE = 1.06;
const PLINTH_DARKEN = 0.4;
const TRIM_HEIGHT = 0.06;
const TRIM_INSET = 1.012;
const TRIM_BELOW_TOP = 0.05;
const CURB_RADIUS = 1.03;
const CURB_DEPTH = 0.2;
const CURB_FILL = 0.78;
const CURB_HEIGHTS = [0.1, 0.16];
const CURB_PER_UNIT = 4;
const MIN_CURB = 8;
const ROUGH_STONE = 0.85;
const ROUGH_TRIM = 0.45;
const TRIM_METAL = 0.3;

const mesh = (geometry, color, extra = {}) => {
  const m = new Mesh(geometry, new MeshStandardMaterial({ color, roughness: ROUGH_STONE, flatShading: true, ...extra }));
  m.receiveShadow = true;
  return m;
};

function curbStones(radius, color) {
  const count = Math.max(MIN_CURB, Math.round(radius * CURB_PER_UNIT));
  const width = ((TAU * radius * CURB_RADIUS) / count) * CURB_FILL;
  const parts = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * TAU;
    const height = CURB_HEIGHTS[i % CURB_HEIGHTS.length];
    return {
      geo: new BoxGeometry(width, height, CURB_DEPTH),
      x: Math.cos(angle) * radius * CURB_RADIUS,
      y: height / 2 - TRIM_BELOW_TOP / 2,
      z: Math.sin(angle) * radius * CURB_RADIUS,
      ry: -(angle + Math.PI / 2),
      color,
    };
  });
  return mergedMesh(mergeParts(parts), { roughness: ROUGH_STONE });
}

// How far the pedestal reaches below its top face: the body and the plinth.
export const pedestalDepth = (height) => height + PLINTH_HEIGHT;

// `bodyColor` is the platform's own colour; the trim and curb come from the recipe (secondaryB, stone tint).
export function makePedestal({ radius, height, bodyColor, recipe }) {
  const group = new Group();
  const body = mesh(new CylinderGeometry(radius, radius * BODY_FLARE, height, SIDES), bodyColor);
  body.position.y = -height / 2;
  const plinth = mesh(
    new CylinderGeometry(radius * BODY_FLARE, radius * PLINTH_FLARE, PLINTH_HEIGHT, SIDES),
    mixHex(bodyColor, BLACK, PLINTH_DARKEN),
  );
  plinth.position.y = -height - PLINTH_HEIGHT / 2;
  const trim = mesh(
    new CylinderGeometry(radius * TRIM_INSET, radius * TRIM_INSET, TRIM_HEIGHT, SIDES),
    recipe.secondaryB,
    { roughness: ROUGH_TRIM, metalness: TRIM_METAL },
  );
  trim.position.y = -TRIM_HEIGHT / 2 - TRIM_BELOW_TOP / 2;
  group.add(body, plinth, trim, curbStones(radius, stoneTint(recipe)));
  return group;
}
