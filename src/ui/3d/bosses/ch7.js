// Chapter 7 (Poison Mire) boss builders, one file each: bog crocodile, sticky slime and plague matron. The leech swarm
// the crocodile calls lives in swarm.js with the other swarms.
import { buildBogCrocodile } from './bog-crocodile.js';
import { buildStickySlime } from './sticky-slime.js';
import { buildPlagueMatron } from './plague-matron.js';

export const CH7_BUILDERS = {
  'bog-crocodile': buildBogCrocodile,
  'sticky-slime': buildStickySlime,
  'plague-matron': buildPlagueMatron,
};
