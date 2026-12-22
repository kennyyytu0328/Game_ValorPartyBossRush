// Looks of chapter 3 (the frozen lake): three lakes between ice cliffs and the chapter map, in the BOSS_LOOK / CHAPTER_LOOK
// row format of appearance.js. Spots are [x, z, scale]; a landmark's spot is [x, z, scale, rotation, lift]. The water,
// floes, banks and cliffs are built by terrain/ice-lake.js.

// cliffs: [x, z, width, height]; falls: which of them carry a frozen waterfall.
const lake = (seed, cliffs, falls) => Object.freeze({ kind: 'iceLake', seed, discRadius: 9.0, cliffs, falls });

// 3-1: a wide bay; high walls left and right with a frozen fall.
export const YETI_LAKE = lake(31, [[-13.6, -10.2, 6.5, 7.0], [13.2, -11.4, 7.0, 7.8], [-18.4, -2.0, 6.0, 5.0], [18.6, -2.6, 6.0, 5.4], [-4.6, -23, 11, 8.5], [9.4, -23, 10, 9.5]], [0, 1]);
// 3-2: a narrow gorge: tall cliffs close behind the throne.
export const LICH_LAKE = lake(38, [[-10.6, -13.6, 6.0, 9.0], [10.6, -13.6, 6.0, 9.0], [-16.2, -6.8, 6.0, 7.4], [16.2, -6.8, 6.0, 7.4], [0, -21, 12, 10.5], [-19.4, 2.0, 5.0, 4.0], [19.4, 2.0, 5.0, 4.0]], [2, 3]);
// 3-3: an open lake with one great wall on the left and low ice on the right.
export const WYRM_LAKE = lake(45, [[-10.8, -13.4, 8.0, 8.6], [-17.0, -5.6, 6.5, 6.2], [15.6, -9.0, 5.0, 3.8], [19.0, -1.0, 5.0, 3.2], [6.0, -24, 12, 7.0]], [0]);

const landmark = (kind, ...spots) => ({ kind, spots });
const pines = (spots, lift = 0) => ({ kind: 'pines', spots, color: 'accent', lift });
const icicles = (spots) => ({ kind: 'icicles', spots, color: 'secondaryA' });
const iceLanterns = (spots) => ({ kind: 'lanterns', spots, color: 'secondaryA' });

export const yetiProps = () => [
  landmark('snowCave', [-4.8, -12.9, 0.85, 0.3, -0.5]),
  pines([[3.4, -14.8, 1.3], [7.4, -14.4, 1.2], [-10.4, -15.4, 1.4]], 0.6),
  pines([[14.6, 3.4, 1.0], [-14.8, 4.2, 1.1]], 0.25),
  icicles([[2.6, -12.8, 0.9], [8.6, -10.6, 1.0]]),
  iceLanterns([[6.6, -4.2], [-6.6, -4.2]]),
];

export const lichProps = () => [
  landmark('frozenThrone', [4.4, -12.9, 0.8, -0.3, -0.5]),
  { kind: 'ruins', spots: [[-7.4, -11.4, 1.0, 0.4, 'pillar'], [-3.8, -12.6, 0.9, 0.8, 'pillar'], [13.4, 2.4, 0.9, 0.3, 'pillar']], lift: 0.1 },
  icicles([[-13.6, 1.4, 1.0], [12.8, -4.4, 1.1], [-12.6, -5.0, 1.2]]),
  iceLanterns([[-5.2, -6.6], [5.6, -6.2]]),
];

export const wyrmProps = () => [
  landmark('iceNest', [4.8, -12.8, 0.85, -0.2, -0.3]),
  { kind: 'bones', spots: [[12.6, -5.4, 1.4, 0.6, 'ribs'], [-13.2, 2.2, 1.2, 0.5, 'skull']], lift: 0.1 },
  pines([[10.6, -15.4, 1.3], [-3.6, -16.2, 1.4], [12.6, -13.0, 1.1]], 0.7),
  icicles([[-6.2, -11.8, 1.1], [13.4, 1.6, 0.9]]),
];

// The chapter map: spots stay at least 3.6 from the pedestals (x -6.2, 0, 6.2) and out of the front strip.
export const iceMapProps = () => [
  landmark('frozenThrone', [3.2, -9.8, 0.6, -0.1]),
  landmark('snowCave', [-3.2, -9.8, 0.55, 0.1]),
  landmark('iceNest', [10.8, -6.8, 0.7, -0.5]),
  pines([[-10.2, -7.4, 1.2], [-7.4, -10.4, 1.1], [-12.6, 3.4, 1.0], [12.8, 3.6, 1.0]]),
  iceLanterns([[-3.1, -5.4], [3.1, -5.4]]),
];
