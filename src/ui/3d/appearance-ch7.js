// Looks of chapter 7 (the poison mire): the 7-1 arena and the chapter map, in the BOSS_LOOK / CHAPTER_LOOK row format of
// appearance.js. Spots are [x, z, scale]. Solid props stand at least 5.2 clear of the pond. The mire is dead trees,
// reeds, mossy boulders and low poison fog round one pool of sludge. Slices 2 and 3 add their arenas as more rows
// below: one props function and one pond per boss, so no scene shares a spot list with another.

const BOG_EMISSIVE = 0.1;
const BOG_FLOW = 0.02; // slow: the sludge hardly moves

// Fresh arrays per call so no two bosses share a mutable spot list.
export const bogWater = (at) => ({
  kind: 'bogWater', shape: 'pond', style: 'bogWater', at, emissiveIntensity: BOG_EMISSIVE, flowSpeed: BOG_FLOW,
});

export const CROCODILE_POND = [-10.2, -6.4];
export const SLIME_POND = [10.4, -6.0];
export const MATRON_POND = [-10.0, 5.4];

const mossRocks = (spots) => ({ kind: 'rocks', spots, color: 'secondaryA', texture: 'moss-stone' });
const deadTrees = (spots) => ({ kind: 'deadTrees', spots });
const reeds = (spots) => ({ kind: 'reeds', spots });
const fog = (spots) => ({ kind: 'bogFog', spots });
const puddles = (spots) => ({ kind: 'slimePuddles', spots });

export const crocodileProps = () => [
  { kind: 'backdrop', shape: 'snags' },
  mossRocks([[8.6, -6.2, 1.3], [3.2, -10.6, 1.2], [11.0, 0.6, 1.2], [-2.0, -11.4, 1.1], [-10.6, 5.6, 1.0], [9.6, 7.0, 1.0]]),
  deadTrees([[7.6, -8.6, 1.1], [-4.2, -11.2, 1.0], [11.6, -3.4, 1.0], [-12.0, 3.0, 1.0], [1.0, -11.6, 0.9], [10.8, 5.4, 0.9], [-8.6, 8.0, 0.9]]),
  reeds([[-4.6, -9.0, 1.2], [5.2, -9.4, 1.1], [11.0, -6.0, 1.2], [-12.4, 1.0, 1.1], [8.8, 4.4, 1.0], [9.4, 8.0, 1.0]]),
  fog([[-3.8, -7.2, 1.0], [6.2, -6.4, 1.1], [10.2, -1.8, 1.0], [-9.6, 3.6, 1.1], [8.0, 6.8, 1.0]]),
];

// The chapter map: spots stay at least 3.6 from the pedestals (x -6.2, 0, 6.2) and out of the front strip.
export const mireMapProps = () => [
  mossRocks([[6.8, -7.2, 1.1], [11.2, -6.0, 1.0], [-4.6, -9.8, 1.1], [0.2, -10.6, 1.2]]),
  deadTrees([[-9.4, -3.0, 1.0], [-3.4, -8.0, 1.0], [3.6, -8.4, 0.95], [10.2, -2.0, 1.05], [-11.4, 4.0, 0.95]]),
  reeds([[-10.0, 1.2, 1.1], [-2.8, -5.6, 1.0], [3.0, -5.8, 1.0], [10.0, 2.8, 1.1]]),
  fog([[-4.0, -4.4, 1.0], [4.2, -4.6, 1.0], [0.0, -9.6, 1.1]]),
];

// 7-2: a different spot in the same swamp. The pond lies on the other side, the dead trees are fewer and the ground is
// dotted with slime puddles and mossy hummocks (backdrop) instead of a drowned forest.
export const slimeProps = () => [
  { kind: 'backdrop', shape: 'hummocks' },
  mossRocks([[-9.0, -5.0, 1.3], [-3.5, -10.8, 1.2], [2.6, -11.2, 1.1], [-11.6, 2.4, 1.2], [11.2, 2.4, 1.0], [-9.6, 7.6, 1.0]]),
  deadTrees([[-8.0, -8.4, 1.0], [0.4, -11.8, 1.0], [-12.6, 4.4, 0.9]]),
  reeds([[-6.0, -9.4, 1.2], [4.4, -9.8, 1.1], [-12.2, -1.0, 1.1], [12.0, 3.6, 1.0], [-10.4, 5.4, 1.1]]),
  puddles([[-5.4, -6.0, 1.2], [-8.8, 0.6, 1.0], [3.4, -7.0, 1.1], [7.8, 4.0, 1.0], [-3.0, -9.0, 0.9]]),
  fog([[-4.0, -4.6, 1.0], [2.0, -9.0, 1.1], [-9.8, 3.0, 1.0], [7.6, 5.8, 1.0]]),
];

// 7-3: the rotting heart of the mire. A wall of thorns, a pond in the near corner and, at the back, the jaguar lying
// bound in thorny vines inside a ring of mist. Everything solid keeps clear of the pond (5.2) and of the jaguar's ring.
export const matronProps = () => [
  { kind: 'backdrop', shape: 'thorns' },
  { kind: 'trappedJaguar', spots: [[-5.8, -6.4, 1.7]] },
  mossRocks([[-9.8, -9.0, 1.2], [8.8, -7.0, 1.3], [11.4, 1.2, 1.1], [-12.2, -2.4, 1.1], [9.8, 7.2, 1.0]]),
  deadTrees([[-3.0, -11.4, 1.1], [6.0, -10.4, 1.0], [-12.0, -6.0, 1.0], [11.8, -3.8, 1.0], [12.0, 5.0, 0.9]]),
  reeds([[-10.4, -4.4, 1.1], [4.0, -9.4, 1.0], [10.6, -5.4, 1.2], [11.0, 3.6, 1.0]]),
  fog([[0.6, -8.0, 1.0], [5.0, -5.8, 1.1], [-9.6, -1.0, 1.0], [8.4, 5.4, 1.0]]),
];
