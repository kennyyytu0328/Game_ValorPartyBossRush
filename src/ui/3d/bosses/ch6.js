// Chapter 6 (Sunken Ruins) boss builders: a coral crab, an abyss siren and the abyss leviathan, one file each, plus the
// piranha swarm the siren calls (see minions.js). The palette runs from deep teal and coral pink to jellyfish blue.
import { buildAbyssLeviathan } from './abyss-leviathan.js';
import { buildAbyssSiren } from './abyss-siren.js';
import { buildCoralCrab } from './coral-crab.js';

export const CH6_BUILDERS = {
  'coral-crab': buildCoralCrab,
  'abyss-siren': buildAbyssSiren,
  'abyss-leviathan': buildAbyssLeviathan,
};
