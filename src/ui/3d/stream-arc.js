// The meadow stream, defined once. The painted ground (damp band, skipped flagstones) and the water mesh both
// read this arc. It is stored in canvas units: angles in radians (from +x through +z, the way z grows towards the
// camera) and `radius` as a fraction of the ground canvas side. `arcToWorld` converts it to world units.
import { ARENA_DISC_RADIUS } from './constants.js';

export const STREAM_ARC = Object.freeze({ from: -1.45, to: -0.12, radius: 0.43 });

// The canvas side spans the whole ground disc, so one canvas fraction is two disc radii.
const WORLD_PER_CANVAS = ARENA_DISC_RADIUS * 2;

export const canvasToWorld = (fraction) => fraction * WORLD_PER_CANVAS;

export const arcToWorld = (arc) => Object.freeze({ from: arc.from, to: arc.to, radius: canvasToWorld(arc.radius) });
