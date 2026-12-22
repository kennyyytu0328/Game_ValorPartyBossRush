// Between the painted ground and the world: the canvas side spans the whole ground disc, so one canvas fraction is two disc
// radii. Painters use these to put a mark under something that stands in the world.
import { ARENA_DISC_RADIUS } from './constants.js';

const WORLD_PER_CANVAS = ARENA_DISC_RADIUS * 2;
const CANVAS_CENTRE = 0.5;

// Lengths (a radius).
export const worldLengthToCanvas = (length) => length / WORLD_PER_CANVAS;

// Points: world (x, z) from the disc centre to a canvas fraction pair.
export const worldToCanvas = (x, z) => [CANVAS_CENTRE + x / WORLD_PER_CANVAS, CANVAS_CENTRE + z / WORLD_PER_CANVAS];
