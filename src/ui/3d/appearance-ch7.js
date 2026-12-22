// Looks of chapter 7 (the poison mire): three stretches of boardwalk and the chapter map, in the BOSS_LOOK /
// CHAPTER_LOOK row format of appearance.js. Spots are [x, z, scale]; a landmark's spot is [x, z, scale, rotation, lift].
// The water, deck, weed and great trees are built by terrain/boardwalk.js. Everything here stands in the water outside
// the fighting circle, so solid props sink a little below the deck.

// `trees` = the great dead trees round the water, [x, z, size]; each scene has its own so no two skylines match.
const boardwalk = (scene, seed, trees) => Object.freeze({ kind: 'boardwalk', scene, seed, discRadius: 7.9, trees });

export const CROCODILE_DECK = boardwalk('bog-crocodile', 4, [[-13.5, -10.5, 1.25], [-6.8, -16.5, 1.2], [7.4, -16.8, 1.3], [13.8, -9.8, 1.2], [-17.5, -2.5, 1.1], [17.6, -1.8, 1.15]]);
export const SLIME_DECK = boardwalk('sticky-slime', 11, [[-12.4, -12.8, 1.4], [2.4, -18, 1.1], [8.8, -13.4, 1.4], [15.4, -7, 1.05], [-17, -4.6, 1.2], [18, 1, 1.0]]);
export const MATRON_DECK = boardwalk('plague-matron', 19, [[-17.2, -10.6, 1.35], [-6.2, -17.4, 1.1], [9.6, -15.6, 1.35], [14.8, -9.8, 1.1], [-19, -1.4, 1.1], [17.4, -2.8, 1.25]]);

const SINK = -0.45; // the water line under the deck
const landmark = (kind, ...spots) => ({ kind, spots });
const reeds = (spots) => ({ kind: 'reeds', spots, lift: SINK });
const fog = (spots) => ({ kind: 'bogFog', spots });
const puddles = (spots) => ({ kind: 'slimePuddles', spots, lift: -0.4 });

export const crocodileProps = () => [
  landmark('sunkenBoat', [6.4, -10.8, 1.05, -0.3, SINK]),
  reeds([[-6.4, -9.4, 1.4], [11.6, -5.4, 1.3], [-10.4, -3.4, 1.2], [10.8, 0.6, 1.2], [-10.6, 2.8, 1.0]]),
  { kind: 'lanterns', spots: [[-8.7, -3.2], [8.9, -2.4], [-8.4, 4.0]], color: 'accent', lift: SINK },
  fog([[-5.8, -9.6, 1.0], [8.2, -8.6, 1.1], [11.2, -2.0, 1.0], [-11.0, 1.6, 1.1]]),
];

export const slimeProps = () => [
  landmark('slimeCauldron', [-3.2, -12.0, 1.1, 0.3, SINK]),
  puddles([[-8.8, -4.6, 1.0], [8.9, -3.4, 0.9], [9.6, 2.4, 1.0], [-9.6, 1.8, 0.9]]),
  reeds([[5.6, -9.6, 1.3], [-10.6, -1.4, 1.2], [10.6, -5.8, 1.2]]),
  fog([[4.6, -9.6, 1.0], [-9.8, -6.0, 1.0], [10.8, 0.4, 1.0]]),
];

// The jaguar lies on a raft of logs in the mist beside the deck, bound in thorny vines.
export const matronProps = () => [
  landmark('cocoonTree', [2.2, -13.2, 1.0, -0.12, SINK]),
  { kind: 'trappedJaguar', spots: [[-11.2, -7.2, 1.5]], lift: -0.2 },
  reeds([[8.8, -7.0, 1.3], [-11.4, -1.6, 1.2], [10.8, 0.4, 1.1]]),
  fog([[6.6, -8.8, 1.1], [-10.8, -1.4, 1.0], [10.6, -2.6, 1.0]]),
];

// The chapter map: spots stay at least 3.6 from the pedestals (x -6.2, 0, 6.2), off the planks and out of the front
// strip. The map has no water, only the painted mire round the deck, so its reeds stand on it unsunk.
export const mireMapProps = () => [
  landmark('sunkenBoat', [-9.8, -8.4, 0.8, 0.5, -0.3]),
  landmark('cocoonTree', [3.2, -10.4, 0.8, -0.1, -0.2]),
  { kind: 'deadTrees', spots: [[-3.6, -10.4, 1.0], [11.2, -4.0, 1.05], [-11.4, 4.0, 0.95]] },
  { kind: 'reeds', spots: [[-10.4, 1.2, 1.1], [-9.6, -3.4, 1.0], [8.4, -6.4, 1.0], [10.4, 2.8, 1.1]] },
  fog([[-4.0, -4.4, 1.0], [4.2, -4.6, 1.0]]),
];
