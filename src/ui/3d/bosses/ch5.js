// Chapter 5 (Sky Temple) boss builders: a winged marble warden, a knight on a storm hawk and a fallen angel, one file
// each. The palette runs from warm white marble and gold to storm blue; the angel turns black and violet when she falls.
import { buildFallenAngel } from './fallen-angel.js';
import { buildStormHawkKnight } from './storm-hawk-knight.js';
import { buildTempleWarden } from './temple-warden.js';

export const CH5_BUILDERS = {
  'temple-warden': buildTempleWarden,
  'storm-hawk-knight': buildStormHawkKnight,
  'fallen-angel': buildFallenAngel,
};
