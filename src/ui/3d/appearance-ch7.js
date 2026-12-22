// Looks of chapter 7 (the poison mire): three stretches of boardwalk and the chapter map, in the BOSS_LOOK /
// CHAPTER_LOOK row format of appearance.js. Spots are [x, z, scale]; a landmark's spot is [x, z, scale, rotation, lift].
// The water, deck, weed and great trees are built by terrain/boardwalk.js. Everything here stands in the water outside
// the fighting circle, so solid props sink a little below the deck.

const boardwalk = (seed) => Object.freeze({ kind: 'boardwalk', seed, discRadius: 7.9 });

export const CROCODILE_DECK = boardwalk(4);
export const SLIME_DECK = boardwalk(11);
export const MATRON_DECK = boardwalk(19);

const SINK = -0.45; // the water line under the deck
const landmark = (kind, ...spots) => ({ kind, spots });
const reeds = (spots) => ({ kind: 'reeds', spots });
const fog = (spots) => ({ kind: 'bogFog', spots });
const puddles = (spots) => ({ kind: 'slimePuddles', spots });

export const crocodileProps = () => [
  landmark('sunkenBoat', [6.4, -10.8, 1.05, -0.3, SINK]),
  reeds([[-6.4, -9.4, 1.4], [8.6, -7.2, 1.3], [-10.4, -3.4, 1.2], [10.8, 0.6, 1.2], [-10.6, 2.8, 1.0]]),
  { kind: 'lanterns', spots: [[-8.7, -3.2], [8.9, -2.4], [-8.4, 4.0]], color: 'accent' },
  fog([[-5.8, -9.6, 1.0], [8.2, -8.6, 1.1], [11.2, -2.0, 1.0], [-11.0, 1.6, 1.1]]),
];

export const slimeProps = () => [
  landmark('slimeCauldron', [-3.2, -12.0, 1.1, 0.3, SINK]),
  puddles([[-8.8, -4.6, 1.0], [8.9, -3.4, 0.9], [9.6, 2.4, 1.0], [-9.6, 1.8, 0.9]]),
  reeds([[5.6, -9.6, 1.3], [-10.6, -1.4, 1.2], [10.6, -5.8, 1.2]]),
  fog([[4.6, -9.6, 1.0], [-9.8, -6.0, 1.0], [10.8, 0.4, 1.0]]),
];

// The jaguar lies on a raft of reeds and mist beside the deck, bound in thorny vines.
export const matronProps = () => [
  landmark('cocoonTree', [2.2, -13.2, 1.0, -0.12, SINK]),
  { kind: 'trappedJaguar', spots: [[-7.8, -8.2, 1.7]] },
  reeds([[8.8, -7.0, 1.3], [-11.2, -3.6, 1.2], [10.8, 0.4, 1.1]]),
  fog([[6.6, -8.8, 1.1], [-10.8, -1.4, 1.0], [10.6, -2.6, 1.0]]),
];

// The chapter map: spots stay at least 3.6 from the pedestals (x -6.2, 0, 6.2) and out of the front strip.
export const mireMapProps = () => [
  landmark('sunkenBoat', [-9.8, -8.4, 0.8, 0.5, -0.3]),
  landmark('cocoonTree', [3.2, -10.4, 0.8, -0.1, -0.2]),
  { kind: 'deadTrees', spots: [[-3.4, -8.0, 1.0], [10.6, -3.0, 1.05], [-11.4, 4.0, 0.95]] },
  reeds([[-10.0, 1.2, 1.1], [-2.8, -5.6, 1.0], [3.0, -5.8, 1.0], [10.0, 2.8, 1.1]]),
  fog([[-4.0, -4.4, 1.0], [4.2, -4.6, 1.0]]),
];
