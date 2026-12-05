// Placing a liquid on the ground. A river is an arc stored in its scene's liquid record (`liquid.arc`) in canvas
// units: angles in radians (from +x through +z, the way z grows towards the camera) and `radius` as a fraction of
// the ground canvas side. The painted bank, the skipped flagstones and the water mesh all read that one record,
// converting with the functions here. A pool is placed in world units (`liquid.at`); `worldToCanvas` puts it on
// the canvas.
import { ARENA_DISC_RADIUS } from './constants.js';

// The meadow stream of stage 1-1, the value its liquid record carries.
export const STREAM_ARC = Object.freeze({ from: -1.45, to: -0.12, radius: 0.43 });

// The canvas side spans the whole ground disc, so one canvas fraction is two disc radii.
const WORLD_PER_CANVAS = ARENA_DISC_RADIUS * 2;
const CANVAS_CENTRE = 0.5;

// Lengths (a radius).
export const canvasToWorld = (fraction) => fraction * WORLD_PER_CANVAS;
export const worldLengthToCanvas = (length) => length / WORLD_PER_CANVAS;

// Points: world (x, z) from the disc centre to a canvas fraction pair.
export const worldToCanvas = (x, z) => [CANVAS_CENTRE + x / WORLD_PER_CANVAS, CANVAS_CENTRE + z / WORLD_PER_CANVAS];

export const arcToWorld = (arc) => Object.freeze({ from: arc.from, to: arc.to, radius: canvasToWorld(arc.radius) });

// The arc of a river liquid; a record that is not a river with an arc is a data error.
export function riverArc(liquid) {
  if (liquid?.shape !== 'river' || !liquid.arc) {
    throw new Error(`missing appearance: river arc on liquid ${liquid?.kind ?? 'none'}`);
  }
  return liquid.arc;
}
