// Looks of chapter 1 (the forest): three clearings and the chapter map, in the BOSS_LOOK / CHAPTER_LOOK row format of
// appearance.js. Spots are [x, z, scale]; a landmark's spot is [x, z, scale, rotation, lift].
// The slopes, the giant trees, the roots, the waterfall and the stream are built by terrain/forest.js.

// trunks: [x, z, size]; fall: [heading, height]; stream: headings [from, to]; earth: 0 (grass) to 1 (bare soil).
const clearing = (seed, trunks, fall, stream, earth) => Object.freeze({ kind: 'forest', seed, discRadius: 9.0, trunks, fall, stream, earth });

// 1-1: a sunny meadow, trees far apart, a broad waterfall on the right.
export const GOLEM_CLEARING = clearing(3, [[-12.6, -9.8, 1.25], [1.2, -17.0, 1.4], [15.6, -12.6, 1.3], [-17.2, -2.2, 1.2], [17.6, -0.8, 1.15], [-7.6, -18.4, 1.3]], [-0.92, 3.6], [-0.92, 0.95], 0.1);
// 1-2: deep in the wood, trees close together, a thin fall on the left.
export const SPORE_CLEARING = clearing(10, [[-4.6, -15.4, 1.3], [12.2, -11.8, 1.45], [-15.8, -8.0, 1.4], [0.8, -19.6, 1.6], [16.6, -4.6, 1.3], [-16.0, 1.4, 1.2]], [-2.42, 3.4], [-3.7, -2.42], 0.15);
// 1-3: a trodden yard at the edge of the wood, the stream on the right.
export const CAMP_CLEARING = clearing(17, [[-13.4, -9.6, 1.2], [3.6, -17.6, 1.35], [-6.8, -17.2, 1.2], [16.4, -9.6, 1.25], [-17.4, 0.4, 1.15]], [-0.62, 2.9], [-0.62, 0.7], 0.95);

const landmark = (kind, ...spots) => ({ kind, spots });

export const golemProps = () => [
  landmark('stoneCircle', [-5.6, -10.4, 0.74, 0.25, -0.1]),
  { kind: 'flowers', spots: [[-7.9, -4.2, 1.1], [7.9, -3.6, 1.0], [-8.6, 2.2, 1.1], [8.4, 3.8, 1.0], [3.6, -8.6, 1.0], [-8.0, 5.0, 1.0]] },
  { kind: 'grass', spots: [[-8.6, -1.4, 1.1], [8.7, 0.6, 1.0], [-2.4, -8.7, 1.1], [5.6, -7.0, 1.0], [-7.4, 5.6, 1.0], [7.6, 5.6, 1.0], [-6.4, -6.4, 1.1]] },
  { kind: 'stumps', spots: [[8.7, -1.4, 0.8, 0.3, 'stump'], [-8.9, 0.6, 0.75, 1.3, 'log']] },
  { kind: 'lanterns', spots: [[-6.6, -4.2], [6.6, -4.2], [-7.4, 3.4], [7.4, 3.4]], color: 'secondaryB' },
];

export const sporeProps = () => [
  landmark('hollowLog', [5.0, -9.7, 0.78, -0.8, -0.1]),
  { kind: 'mushrooms', color: 'accent', spots: [[-6.6, -8.4, 1.05], [-10.6, 1.0, 1.1], [10.6, 1.4, 1.1], [-9.8, 4.8, 0.7], [9.6, 5.2, 0.65], [-2.6, -11.6, 1.2]] },
  { kind: 'crystals', spots: [[8.5, -1.0, 0.7], [-8.4, -2.2, 0.7]] },
  { kind: 'lanterns', spots: [[-6.6, -4.2], [6.6, -4.2], [-7.4, 3.2], [7.4, 3.2]], color: 'secondaryB' },
  { kind: 'shafts', spots: [[-7.0, -8.6, 1.4], [8.6, -9.4, 1.4]] },
  { kind: 'grass', spots: [[-8.6, 0.4, 1.0], [8.7, 1.2, 1.0], [-2.0, -8.8, 1.1], [6.4, -6.6, 1.0], [-7.6, 5.4, 1.0], [7.8, 5.2, 1.0]] },
];

export const goblinProps = () => [
  landmark('goblinThrone', [-5.3, -10.3, 0.76, 0.35, -0.1]),
  { kind: 'banners', spots: [[3.8, -7.8, 0.2], [-8.3, -1.6, 0.9], [8.3, -2.0, -0.9]] },
  { kind: 'braziers', spots: [[-6.6, -4.4], [6.6, -4.4], [-7.4, 3.0], [7.4, 3.0]] },
  { kind: 'bones', spots: [[8.7, 0.8, 0.8, 0.5, 'skull'], [-8.7, 0.8, 0.8, 1.9, 'long'], [5.4, -7.4, 0.8, 0.6, 'ribs']] },
  { kind: 'grass', spots: [[-8.8, 4.0, 1.0], [8.7, 4.2, 1.0], [-2.2, -8.8, 1.0], [7.6, 5.8, 1.0]] },
];

// The chapter map is one piece of ground, so its landmarks stand flat on it.
export const forestMapProps = () => [
  landmark('stoneCircle', [-3.4, -9.8, 0.56, 0.15]),
  landmark('hollowLog', [3.6, -9.2, 0.56, -0.7]),
  landmark('goblinThrone', [11.0, -6.6, 0.62, -0.5]),
  { kind: 'trees', spots: [[-10.6, -6.4, 0.95], [-12.2, 0.2, 0.9], [12.6, 1.6, 0.9], [-7.4, -11.2, 1.0], [7.8, -11.6, 1.0]] },
  { kind: 'flowers', spots: [[-8.6, -4.2, 1.0], [9.4, 3.4, 1.0], [-9.4, 4.6, 1.0]] },
  { kind: 'grass', spots: [[-10.4, 2.6, 1.0], [0.2, -7.4, 1.1], [10.6, 5.0, 1.0], [-6.8, -7.4, 1.0]] },
  { kind: 'lanterns', spots: [[-3.1, -5.4], [3.1, -5.4]], color: 'secondaryB' },
];
