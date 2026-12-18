// Chapter 7 (Poison Mire) boss builders, one file each: the bog crocodile of 7-1 today, the later bosses of slices 2 and 3
// added here. The leech swarm the crocodile calls lives in swarm.js with the other swarms. The palette is olive hide and
// bog brown, with toxic lime for venom and glowing eyes (see bog-parts.js).
import { buildBogCrocodile } from './bog-crocodile.js';
import { buildStickySlime } from './sticky-slime.js';
import { buildPlagueMatron } from './plague-matron.js';

export const CH7_BUILDERS = {
  'bog-crocodile': buildBogCrocodile,
  'sticky-slime': buildStickySlime,
  'plague-matron': buildPlagueMatron,
};
