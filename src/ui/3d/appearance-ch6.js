// Looks of chapter 6 (the sunken ruins): three flooded arenas and the chapter map, in the BOSS_LOOK / CHAPTER_LOOK
// row format of appearance.js. Spots are [x, z, scale]; ruins add [rotation, kind], lanterns [x, z], shafts
// [x, z, radius]. Solid props stand at least 5.2 clear of the pond. The crab's reef is coral and ruined columns, the
// siren's grotto crystal and pink coral under the ridges, the leviathan's trench old stone, kelp and cold lights.

const SEA_EMISSIVE = 0.25;
const SEA_FLOW = 0.05; // slow: the sea barely drifts

// Fresh arrays per call so no two bosses share a mutable spot list.
export const seaWater = (at) => ({
  kind: 'seaWater', shape: 'pond', style: 'seaWater', at, emissiveIntensity: SEA_EMISSIVE, flowSpeed: SEA_FLOW,
});

export const CRAB_POND = [-9.8, -6.6];
export const SIREN_POND = [10.6, -3.0];
export const LEVIATHAN_POND = [9.2, -8.2];

const stoneRocks = (spots, color = 'secondaryA') => ({ kind: 'rocks', spots, color, texture: 'stone' });
const coral = (spots, color) => ({ kind: 'coral', spots, color });
const kelp = (spots) => ({ kind: 'kelp', spots });
const lights = (spots) => ({ kind: 'lanterns', spots, color: 'secondaryB' });

export const crabProps = () => [
  { kind: 'backdrop', shape: 'pillars' },
  stoneRocks([[8.8, -5.6, 1.4], [4.6, -9.8, 1.3], [-1.0, -11.2, 1.3], [10.8, 1.2, 1.2], [-10.8, 3.4, 1.2], [9.0, 7.0, 1.0]]),
  {
    kind: 'ruins',
    spots: [
      [0.4, -11.8, 1.4, 0, 'arch'], [7.6, -8.6, 1.2, 0.3, 'pillar'], [11.4, -2.2, 1.1, 0.8, 'pillar'],
      [-11.6, 1.0, 1.1, 0.4, 'pillar'], [-7.6, 7.8, 1.0, 0.2, 'pillar'], [-4.4, -10.8, 1.1, 0.3, 'pillar'],
    ],
  },
  coral([[6.0, -7.2, 1.2], [-2.8, -9.6, 1.1], [10.0, 4.0, 1.1], [-9.8, 5.8, 1.0], [-11.4, -0.6, 1.0], [1.8, -9.2, 1.0]], 'accent'),
  kelp([[5.4, -10.4, 1.2], [-3.4, -11.0, 1.1], [11.6, -0.4, 1.0], [-8.8, 4.6, 1.0], [8.4, 7.6, 1.0]]),
  { kind: 'shafts', spots: [[-5.4, -9.2, 1.5], [4.0, -9.8, 1.3]] },
  lights([[6.4, -3.8], [-6.6, 3.4], [6.8, 3.6]]),
];

export const sirenProps = () => [
  { kind: 'backdrop', shape: 'peaks' },
  stoneRocks([[-9.2, -5.6, 1.4], [-4.8, -9.8, 1.3], [1.6, -10.8, 1.3], [-11.0, 2.0, 1.2], [10.6, 6.2, 1.0], [-8.4, 7.4, 1.0]]),
  {
    kind: 'ruins',
    spots: [
      [-1.2, -11.6, 1.4, 0, 'arch'], [-7.8, -8.2, 1.2, 0.3, 'pillar'], [-11.4, -1.6, 1.1, 0.8, 'pillar'],
      [5.0, -10.6, 1.2, 0.4, 'pillar'], [-3.2, -11.2, 1.1, 0.2, 'pillar'], [8.6, 6.4, 1.0, 0.5, 'pillar'],
    ],
  },
  coral([[-6.4, -7.0, 1.2], [-10.2, 4.4, 1.1], [2.4, -9.4, 1.1], [-2.6, -9.0, 1.0], [8.4, 5.6, 1.0]], 'secondaryA'),
  kelp([[-9.4, -1.4, 1.2], [-2.0, -10.4, 1.1], [6.8, -9.6, 1.1], [-12.6, 0.4, 1.0], [6.6, 7.8, 1.0]]),
  { kind: 'crystals', spots: [[-7.0, -9.6, 1.2], [0.4, -10.4, 1.1], [-11.4, -4.6, 1.2], [-8.0, 5.0, 1.0], [9.8, 4.8, 1.0]] },
  { kind: 'shafts', spots: [[-5.8, -8.4, 1.5], [1.0, -10.0, 1.3]] },
];

export const leviathanProps = () => [
  { kind: 'backdrop', shape: 'islands' },
  stoneRocks([[-9.6, -5.0, 1.5], [-4.6, -9.8, 1.4], [1.4, -11.0, 1.3], [-11.2, 1.8, 1.3], [11.0, 1.2, 1.2], [-8.6, 7.2, 1.0]]),
  {
    kind: 'ruins',
    spots: [
      [-2.4, -11.6, 1.5, 0, 'arch'], [-7.8, -8.4, 1.2, 0.4, 'pillar'], [-11.4, -2.2, 1.1, 0.8, 'pillar'],
      [-5.8, -11.4, 1.1, 0.3, 'pillar'], [3.6, -11.4, 1.1, 0.2, 'pillar'], [10.8, 3.2, 1.0, 0.5, 'pillar'],
      [-9.4, 6.4, 1.0, 0.2, 'pillar'],
    ],
  },
  coral([[-6.4, -7.2, 1.2], [-12.4, -3.4, 1.1], [-1.0, -9.6, 1.1], [11.2, -0.6, 1.1], [-8.0, 4.8, 1.0], [3.4, -8.6, 1.0]], 'accent'),
  kelp([[-4.2, -9.4, 1.3], [-11.6, 5.4, 1.1], [0.6, -10.2, 1.2], [11.8, 3.8, 1.0], [7.4, 7.2, 1.0]]),
  lights([[-6.2, -3.8], [-6.8, 3.4], [6.6, 2.4], [-2.8, -8.0]]),
  { kind: 'shafts', spots: [[-6.8, -8.0, 1.5], [0.2, -9.8, 1.4]] },
];

// The chapter map: spots stay at least 3.6 from the pedestals (x -6.2, 0, 6.2) and out of the front strip.
export const seaMapProps = () => [
  stoneRocks([[-9.8, -3.4, 1.2], [-3.4, -7.0, 1.0], [3.6, -7.6, 0.95], [10.4, -1.8, 1.15], [-10.6, 3.6, 1.0]]),
  { kind: 'ruins', spots: [[0, -11.4, 1.4, 0, 'arch'], [-8.0, -6.8, 1.1, 0.4, 'pillar'], [-3.6, -10.6, 1.1, 0.2, 'pillar']] },
  coral([[-10.4, 0.8, 1.1], [-3.2, -5.4, 1.0], [3.4, -5.6, 1.0], [10.0, 2.6, 1.0]], 'accent'),
  kelp([[-6.6, -9.4, 1.2], [-1.4, -9.8, 1.1], [11.6, -3.6, 1.1], [-11.8, -3.8, 1.1]]),
  lights([[-3.1, -3.6], [3.1, -3.6]]),
];
