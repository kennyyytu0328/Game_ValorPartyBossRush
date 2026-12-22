// Looks of chapter 6 (the sunken wreck): three stretches of seabed and the chapter map, in the BOSS_LOOK / CHAPTER_LOOK
// row format of appearance.js. Spots are [x, z, scale]; lanterns are [x, z], shafts [x, z, radius]. The terrain (dunes,
// planks, far wrecks) is built by terrain/seabed.js. Solid props stand outside the fighting circle and, being taller
// than the party, never in front of z 5.5.

const seabed = (seed, dune, gap) => Object.freeze({ kind: 'seabed', seed, dune, gap: Object.freeze(gap) });

// The crab's shore is high on the right, the siren's garden low and open, the leviathan's trench steep on both sides.
export const CRAB_SEABED = seabed(3, 2.6, [-2.7, -2.1]);
export const SIREN_SEABED = seabed(8, 1.9, [-1.0, -0.3]);
export const LEVIATHAN_SEABED = seabed(5, 3.2, [-1.9, -1.2]);

// A landmark's spot is [x, z, scale, rotation, lift onto the dune].
const landmark = (kind, ...spots) => ({ kind, spots });
const coral = (spots, color) => ({ kind: 'coral', spots, color });
const kelp = (spots) => ({ kind: 'kelp', spots });
const lights = (spots) => ({ kind: 'lanterns', spots, color: 'secondaryB' });

export const crabProps = () => [
  landmark('shipwreck', [1.2, -12.2, 1.05, -0.22, 0.7]),
  coral([[8.4, -4.8, 1.3], [-8.8, -3.0, 1.1], [9.6, 1.6, 1.1], [-9.6, 3.0, 1.2], [-6.2, -7.6, 1.0]], 'accent'),
  kelp([[6.8, -7.8, 1.2], [-9.8, -5.0, 1.2], [10.8, -1.4, 1.1], [-10.6, 0.6, 1.0]]),
  { kind: 'shafts', spots: [[-6.4, -9.2, 1.7], [5.4, -10.4, 1.5], [10.4, -3.0, 1.3]] },
  lights([[6.6, -3.6], [-6.6, 3.4], [6.8, 3.6]]),
];

export const sirenProps = () => [
  landmark('shellThrone', [-0.6, -10.6, 0.95, 0.06, 0.35]),
  coral([[-8.6, -4.4, 1.2], [8.8, -3.8, 1.2], [-9.8, 2.8, 1.1], [9.8, 3.0, 1.0], [6.8, -7.0, 1.0]], 'secondaryA'),
  kelp([[-7.4, -7.2, 1.1], [10.6, -0.6, 1.2], [-10.8, -0.8, 1.1], [9.4, -6.6, 1.2]]),
  { kind: 'crystals', spots: [[-9.2, -1.8, 1.1], [9.4, 0.8, 1.0], [8.4, 2.0, 1.0]] },
  { kind: 'shafts', spots: [[-1.6, -10.4, 1.9], [4.2, -9.6, 1.5]] },
];

export const leviathanProps = () => [
  landmark('whaleRibs', [0.4, -9.4, 1, -0.3, 0]),
  coral([[-8.8, -2.6, 1.1], [9.2, -2.2, 1.2], [-9.4, 3.4, 1.0]], 'accent'),
  kelp([[-9.4, -5.2, 1.4], [9.8, -5.0, 1.4], [10.8, 1.6, 1.2], [-11.0, 0.6, 1.2], [8.8, 4.4, 1.0]]),
  lights([[-6.9, -0.6], [-6.4, 4.2], [6.6, 2.8]]),
  { kind: 'shafts', spots: [[-7.4, -8.4, 1.5], [7.2, -9.6, 1.4]] },
];

// The chapter map: spots stay at least 3.6 from the pedestals (x -6.2, 0, 6.2) and out of the front strip.
export const seaMapProps = () => [
  { ...landmark('whaleRibs', [1.2, -9.6, 0.85, -0.3, -0.55]), trench: false },
  landmark('shipwreck', [-10.6, -8.6, 0.7, 0.5]),
  coral([[-10.4, 0.8, 1.1], [-3.2, -5.4, 1.0], [3.4, -5.6, 1.0], [10.0, 2.6, 1.0]], 'accent'),
  kelp([[-6.6, -9.4, 1.2], [-1.4, -9.8, 1.1], [11.6, -3.6, 1.1], [-11.8, -3.8, 1.1]]),
  lights([[-3.1, -3.6], [3.1, -3.6]]),
];
