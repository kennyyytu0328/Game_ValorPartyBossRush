// Looks of chapter 5 (the sky temple): three terraces above the clouds and the chapter map, in the BOSS_LOOK / CHAPTER_LOOK
// row format of appearance.js. Spots are [x, z, scale]; a landmark's spot is [x, z, scale, rotation, lift]. The clouds,
// steps, railing and columns are built by terrain/terrace.js.

// columns: [x, z, height, broken]; beams join two columns by index.
const terrace = (seed, columns, beams) => Object.freeze({ kind: 'terrace', seed, discRadius: 8.8, columns, beams });

// 5-1: a whole, orderly temple: two colonnades running up to the gate.
export const WARDEN_TERRACE = terrace(5, [
  [-7.4, -12.6, 4.6], [-11.0, -9.4, 4.6], [-13.6, -5.0, 4.6], [-14.6, 0, 4.6], [7.4, -12.6, 4.6], [11.0, -9.4, 4.6], [13.6, -5.0, 4.6], [14.6, 0, 4.6],
], [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [6, 7]]);
// 5-2: a high, wind-worn outpost: few columns, uneven, open sky.
export const HAWK_TERRACE = terrace(12, [
  [-9.6, -10.6, 5.6], [-13.4, -4.6, 2.6, true], [10.8, -10.2, 3.2, true], [13.8, -3.4, 5.0], [-2.6, -15.6, 3.6, true],
], []);
// 5-3: a chapel in ruins: broken columns and a single beam still up.
export const ANGEL_TERRACE = terrace(21, [
  [-10.0, -12.0, 5.2], [-13.0, -8.0, 5.2], [-14.6, -3.2, 2.2, true], [8.6, -12.0, 2.8, true], [12.4, -8.4, 4.4, true], [14.8, -2.6, 5.4],
], [[0, 1]]);

const landmark = (kind, ...spots) => ({ kind, spots });
const shards = (spots) => ({ kind: 'shards', style: 'marble', spots });
const lanterns = (spots) => ({ kind: 'lanterns', spots, color: 'secondaryB' });
const banners = (spots) => ({ kind: 'banners', spots });

export const wardenProps = () => [
  landmark('templeGate', [0, -13.4, 1.0, 0, -0.5]),
  banners([[-7.2, -4.6, 0.7], [7.2, -4.6, -0.7]]),
  lanterns([[-3.4, -7.6], [3.4, -7.6]]),
  shards([[-10.8, 2.8, 0.7, 1.6], [11.4, 3.2, 0.8, 1.9]]),
];

export const hawkProps = () => [
  landmark('hawkNest', [5.4, -11.8, 1.0, -0.2, -1.1]),
  lanterns([[-6.8, -3.8], [-3.4, -7.4]]),
  banners([[7.6, -2.6, -1.0]]),
  shards([[-10.6, -2.4, 0.9, 2.4], [-11.4, 3.2, 1.0, 1.9], [10.8, 2.2, 0.9, 2.6], [-6.0, -12.6, 1.0, 3.4]]),
];

export const angelProps = () => [
  landmark('roseWindow', [-4.2, -11.8, 0.92, 0.25, -1.3]),
  lanterns([[-6.8, -3.6], [6.8, -3.6]]),
  { kind: 'crystals', spots: [[-9.8, -6.6, 1.0], [10.0, -6.2, 1.1]] },
  shards([[-10.8, 0.6, 1.0, 2.4], [11.2, 1.0, 1.0, 2.8], [6.2, -11.6, 0.9, 3.6], [-11.6, 4.0, 0.8, 1.7]]),
];

// The chapter map: spots stay at least 3.6 from the pedestals (x -6.2, 0, 6.2) and out of the front strip.
export const templeMapProps = () => [
  landmark('templeGate', [0, -11.6, 0.8]),
  landmark('roseWindow', [-10.4, -7.6, 0.7, 0.5]),
  landmark('hawkNest', [10.4, -7.4, 0.7, -0.4]),
  shards([[-10.4, 0.6, 1.0, 2.8], [10.6, 3.6, 0.9, 2.6]]),
  lanterns([[-10.0, -1.2], [10.0, -1.2]]),
];
