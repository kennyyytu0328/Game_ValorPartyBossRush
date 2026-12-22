// Flat emblem outlines ([x, y] points, `size` is about the half height) worn on chest, hem and headgear.
import { starOutline } from './blend.js';
import { TAU } from './constants.js';

const scaled = (points) => (size) => points.map(([x, y]) => [x * size, y * size]);
const sun = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * TAU;
  const reach = i % 2 ? 0.62 : 1;
  return [Math.cos(a) * reach, Math.sin(a) * reach];
});
const crescent = [
  ...Array.from({ length: 8 }, (_, i) => { const a = 0.7 + (i / 7) * (TAU - 1.4); return [Math.cos(a), Math.sin(a)]; }),
  ...Array.from({ length: 5 }, (_, i) => { const a = TAU - 0.95 - ((i + 0.5) / 5) * (TAU - 1.9); return [0.36 + Math.cos(a) * 0.7, Math.sin(a) * 0.7]; }),
];

export const MOTIFS = {
  star: (size) => starOutline(size),
  diamond: scaled([[0, 1], [-0.62, 0], [0, -1], [0.62, 0]]),
  leaf: scaled([[0, 1], [-0.36, 0.5], [-0.5, 0], [-0.32, -0.55], [0, -1], [0.32, -0.55], [0.5, 0], [0.36, 0.5]]),
  bolt: scaled([[0.35, 1], [-0.6, -0.12], [-0.08, -0.12], [-0.35, -1], [0.6, 0.2], [0.08, 0.2]]),
  heart: scaled([[0, 0.5], [-0.3, 0.85], [-0.72, 0.8], [-0.95, 0.4], [-0.75, -0.1], [0, -0.9], [0.75, -0.1], [0.95, 0.4], [0.72, 0.8], [0.3, 0.85]]),
  drop: scaled([[0, 1], [-0.4, 0.25], [-0.6, -0.3], [-0.4, -0.8], [0, -1], [0.4, -0.8], [0.6, -0.3], [0.4, 0.25]]),
  flame: scaled([[0.05, 1.1], [-0.2, 0.4], [-0.45, 0.55], [-0.65, -0.2], [-0.45, -0.75], [0, -1], [0.45, -0.75], [0.65, -0.1], [0.4, 0.45], [0.2, 0.35]]),
  sun: scaled(sun),
  moon: scaled(crescent),
};
