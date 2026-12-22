// Looks of chapter 4 (the void): three broken platforms over a star abyss and the chapter map, in the BOSS_LOOK /
// CHAPTER_LOOK row format of appearance.js. Spots are [x, z, scale]; a landmark's spot is [x, z, scale, rotation, lift].
// The abyss, the broken rim, the bridges and the far towers are built by terrain/void-ruin.js.

// towers: [x, z, height, broken]; bridges: [heading from +x through +z, length].
const ruin = (seed, towers, bridges) => Object.freeze({ kind: 'voidRuin', seed, discRadius: 9.0, towers, bridges });

// 4-1: the yard of a lost castle: many towers close behind, a bridge on the left.
export const GARGOYLE_RUIN = ruin(52, [[4.6, -13.4, 4.4], [9.6, -13.0, 3.2, true], [-11.6, -12.2, 5.0], [15.2, -7.0, 4.0], [-16.8, -5.4, 3.4, true], [1.0, -22, 6.4]], [[Math.PI * 1.03, 5.6]]);
// 4-2: a lonely ledge: two bridges to nowhere and only broken stumps.
export const ASSASSIN_RUIN = ruin(59, [[-6.4, -14.2, 2.8, true], [-13.6, -9.4, 3.6, true], [14.6, -10.2, 3.0, true], [17.6, -1.6, 2.4, true]], [[-0.3, 5.0], [Math.PI * 1.2, 4.2]]);
// 4-3: the heart of the void: slim spires far out and a bridge on the right.
export const MAGE_RUIN = ruin(66, [[7.8, -13.6, 5.6], [-10.8, -12.6, 5.0], [13.8, -8.4, 4.2], [-16.4, -4.6, 4.6], [-2.6, -24, 7.4]], [[0.02, 5.2]]);

const landmark = (kind, ...spots) => ({ kind, spots });
const shards = (spots) => ({ kind: 'shards', style: 'obsidian', spots });

export const gargoyleProps = () => [
  landmark('gothicTower', [-4.7, -12.4, 0.74, 0.28, -1.2]),
  shards([[10.8, -5.0, 0.9, 1.6], [-11.6, 2.8, 0.9, 1.2], [12.0, 1.6, 0.8, 0.8]]),
  { kind: 'braziers', spots: [[6.6, -4.4], [-6.6, -4.4], [7.6, 2.4], [-7.6, 2.4]] },
  { kind: 'banners', spots: [[3.4, -8.0, 0.2], [8.2, -2.0, -0.9], [-8.2, -1.4, 0.9]] },
];

export const assassinProps = () => [
  landmark('bladeField', [4.7, -12.0, 0.9, -0.25, -0.9]),
  shards([[-10.8, -5.8, 1.0, 1.4], [11.6, 2.6, 0.8, 0.9], [-11.8, 3.0, 0.9, 1.0]]),
  { kind: 'crystals', spots: [[-8.2, -1.6, 0.8], [8.3, 1.4, 0.7]] },
  { kind: 'lanterns', spots: [[-6.4, -4.8], [6.4, -4.8], [-7.6, 2.8], [7.6, 2.8]], color: 'secondaryB' },
];

export const voidMageProps = () => [
  landmark('voidPortal', [-4.6, -12.2, 0.8, 0.25, -1.1]),
  shards([[3.8, -11.0, 0.9, 2.2], [10.9, -4.6, 1.0, 1.6], [-11.2, 1.8, 0.9, 1.0], [11.8, 3.2, 0.8, 0.9]]),
  { kind: 'ruins', spots: [[7.9, -3.9, 0.7, 0.3, 'pillar'], [-8.6, -1.2, 0.7, 0.8, 'pillar']] },
  { kind: 'lanterns', spots: [[-7.4, -4.0], [3.8, -7.4], [-7.6, 2.6], [7.6, 2.6]], color: 'secondaryB' },
];

// The chapter map is one piece of ground, so its landmarks stand on it: no island may show under them.
export const voidMapProps = () => [
  landmark('voidPortal', [3.2, -9.6, 0.62, -0.1]),
  landmark('gothicTower', [-3.4, -9.8, 0.52, 0.15]),
  landmark('bladeField', [10.9, -6.4, 0.7, -0.5]),
  { kind: 'crystals', spots: [[-10.6, -5.0, 1.2], [-11.4, 2.6, 0.9], [11.6, 2.8, 1.0]] },
  shards([[-8.0, -8.4, 0.9, 3.0], [7.4, -10.4, 0.9, 3.2]]),
  { kind: 'lanterns', spots: [[-3.1, -5.4], [3.1, -5.4]], color: 'secondaryB' },
];
