// Quick-skill variant choice for one hero: locked line, two-button group, or a read-only readout.
import { HERO_BY_ID, heroDefFor } from '../data/heroes.js';
import { variantsUnlocked, usesVariant } from '../game/party.js';
import { t } from '../i18n/index.js';
import { h } from './dom.js';
import { bossNameUnlocking } from './view-models.js';

const FEATURE_KEY = 'unlockFeature';
const FEATURE_ID = 'skillVariants';

function option({ labelKey, skill, picked, onPick }) {
  return h('button', {
    class: `btn variant-option${picked ? ' active' : ''}`,
    attrs: { 'aria-pressed': picked },
    onClick: onPick,
  },
  h('strong', { text: t(labelKey, { name: skill.name }) }),
  h('span', { class: 'variant-option-desc dim', text: skill.desc }));
}

function readout(heroId, chosen) {
  const skill = heroDefFor(heroId, chosen).skills[0];
  return h('div', { class: 'variant-picker variant-readout' },
    h('strong', { text: t(chosen ? 'party.variant.alt' : 'party.variant.base', { name: skill.name }) }),
    h('span', { class: 'variant-option-desc dim', text: skill.desc }));
}

// null for a hero without a variant. `readOnlyChosen` (boolean) shows the chosen skill without buttons.
export function variantPicker({ heroId, save, readOnlyChosen = null, onChoose }) {
  if (!HERO_BY_ID[heroId]?.variant) return null;
  if (typeof readOnlyChosen === 'boolean') return readout(heroId, readOnlyChosen);
  if (!variantsUnlocked(save)) {
    const boss = bossNameUnlocking(FEATURE_KEY, FEATURE_ID);
    return h('p', { class: 'variant-picker variant-locked dim', text: t('party.variant.locked', { boss }) });
  }
  const chosen = usesVariant(save, heroId);
  return h('div', { class: 'variant-picker', attrs: { role: 'group', 'aria-label': t('party.variant.title') } },
    option({ labelKey: 'party.variant.base', skill: heroDefFor(heroId, false).skills[0], picked: !chosen, onPick: () => onChoose(false) }),
    option({ labelKey: 'party.variant.alt', skill: heroDefFor(heroId, true).skills[0], picked: chosen, onPick: () => onChoose(true) }));
}
