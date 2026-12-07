// Chapter 4 (Void Abyss) boss builders: a winged stone gargoyle, a twin-blade assassin and a floating void mage,
// one file each. The palette runs from deep violet to magenta; the mage is the darkest.
import { buildAbyssAssassin } from './abyss-assassin.js';
import { buildAbyssGargoyle } from './abyss-gargoyle.js';
import { buildVoidMage } from './void-mage.js';

export const CH4_BUILDERS = {
  'abyss-gargoyle': buildAbyssGargoyle,
  'abyss-assassin': buildAbyssAssassin,
  'void-mage': buildVoidMage,
};
