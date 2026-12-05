// Values several 3D modules must agree on. One definition here, imported everywhere else.

export const TAU = Math.PI * 2;
export const BLACK = 0x000000;
export const WHITE = 0xffffff;

// Radius of the arena ground disc in world units; the painted ground and the arena mesh must match.
export const ARENA_DISC_RADIUS = 14.5;
// The outer floor, the backdrop's feet and the painted shoreline sit this far below the ground disc.
export const FLOOR_Y = -0.04;
// Height at which a lantern's crystal floats.
export const CRYSTAL_HEIGHT = 1.95;
// Upper bound of the integer seeds handed to `jitter` by the prop builders.
export const SEED_RANGE = 1e6;
// Enemy hit-test cylinders as [radius, height]. Fixed per kind, so a boss rig's `radius` must not exceed
// the boss entry's radius or part of the model cannot be tapped.
export const BOSS_HITBOX = Object.freeze([2.1, 4.0]);
export const MINION_HITBOX = Object.freeze([0.9, 1.7]);
