// Looks of chapter 2 (the lava lake): three platforms of basalt columns in a crater and the chapter map, in the BOSS_LOOK /
// CHAPTER_LOOK row format of appearance.js. Spots are [x, z, scale]; a landmark's spot is [x, z, scale, rotation, lift].
// The lava, its crust, the steps of columns, the crater walls and the lava falls are built by terrain/lava-lake.js.

// cliffs: [x, z, width, height]; falls: which cliffs have a lava fall.
const lake = (seed, cliffs, falls) => Object.freeze({ kind: 'lavaLake', seed, discRadius: 9.0, cliffs, falls });

// 2-1: a closed crater with one broad fall on the right, across from the forge.
export const COLOSSUS_LAKE = lake(21, [[5.6, -15.4, 7, 4.6], [-13.4, -12.6, 8, 4.2], [14.8, -9.6, 7, 4.4], [-18.6, -3.4, 7, 3.6], [-3.4, -21, 11, 6.4], [19.6, 0.6, 6, 3.0]], [0]);
// 2-2: an open lake with separate towers of rock and two thin falls.
export const SHAMAN_LAKE = lake(28, [[-6.2, -15.2, 4, 4.4], [12.6, -13.4, 5, 5.0], [-14.6, -9.2, 4, 3.4], [18.0, -4.6, 5, 3.8], [2.2, -23, 7, 6.0]], [0, 1]);
// 2-3: the dragon's shaft: high walls close in, a fall on each side.
export const DRAGON_LAKE = lake(35, [[-6.8, -14.8, 6, 5.0], [12.4, -12.0, 7, 5.2], [-15.0, -8.4, 7, 4.8], [2.0, -20, 12, 7.0], [17.8, -3.4, 7, 4.2], [-18.8, -0.6, 6, 3.4]], [0, 1]);

const landmark = (kind, ...spots) => ({ kind, spots });
const stalagmites = (spots) => ({ kind: 'stalagmites', spots, color: 'dominant' });

export const colossusProps = () => [
  landmark('forge', [-4.9, -12.0, 0.8, 0.28, -0.2]),
  stalagmites([[8.5, -1.2, 0.6], [-8.5, 0.6, 0.6], [-8.3, 2.6, 0.45]]),
  { kind: 'braziers', spots: [[6.6, -4.4], [-6.6, -4.4], [7.4, 3.0], [-7.4, 3.6]] },
  { kind: 'shards', spots: [[11.6, -4.6, 0.8, 1.4], [-12.2, -4.8, 0.9, 1.6], [12.4, 3.2, 0.7, 0.6]] },
];

export const shamanProps = () => [
  landmark('totemAltar', [4.8, -12.0, 0.82, -0.28, -0.5]),
  { kind: 'banners', spots: [[-3.6, -7.9, -0.2], [-8.0, -2.2, 0.9], [8.2, -1.6, -0.9]] },
  { kind: 'lanterns', spots: [[-6.4, -4.8], [6.4, -4.8], [-7.6, 2.8], [7.6, 2.8]], color: 'secondaryA' },
  { kind: 'crystals', spots: [[8.4, 0.8, 0.7], [-8.4, 0.4, 0.7]] },
];

export const dragonProps = () => [
  landmark('dragonNest', [5.0, -11.9, 0.84, -0.25, -0.2]),
  { kind: 'bones', spots: [[8.7, 1.0, 0.8, 0.5, 'skull'], [-8.7, -0.6, 0.8, 1.9, 'long'], [-3.6, -8.6, 0.8, 0.6, 'long']] },
  stalagmites([[-8.4, -2.6, 0.55], [8.5, -1.6, 0.5]]),
  { kind: 'braziers', spots: [[-6.6, -4.4], [6.6, -4.4], [7.4, 3.0], [-7.4, 3.0]] },
];

// The chapter map is one piece of ground, so its landmarks stand on it: their columns are buried in it.
export const lavaMapProps = () => [
  landmark('forge', [-3.4, -9.8, 0.55, 0.15, -0.02]),
  landmark('dragonNest', [3.3, -9.8, 0.62, -0.1, -0.02]),
  landmark('totemAltar', [11.0, -6.6, 0.66, -0.5, -0.02]),
  stalagmites([[-10.8, -5.0, 1.3], [-11.4, 2.6, 1.0], [11.6, 2.8, 1.0], [7.4, -10.2, 1.2], [-7.8, -8.8, 1.2]]),
  { kind: 'braziers', spots: [[-3.1, -5.4], [3.1, -5.4]] },
];
