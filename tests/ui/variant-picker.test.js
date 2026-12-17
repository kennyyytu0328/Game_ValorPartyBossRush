import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { createNewSave } from '../../src/save/schema.js';
import { setLang } from '../../src/i18n/index.js';
import { variantPicker } from '../../src/ui/variant-picker.js';
import { usesVariant } from '../../src/game/party.js';
import { bossNameUnlocking } from '../../src/ui/view-models.js';

vi.mock('../../src/ui/3d/showcase.js', () => ({
  createPartyShowcase: () => ({ active: false, setParty() {}, dispose() {} }),
}));
const party = await import('../../src/ui/screens/party.js');

const HERO = 'shield-knight';
const NO_VARIANT = 'star-mage';
const saveWith = (unlocked, useVariant = false) => {
  const save = createNewSave(0);
  for (const id of Object.keys(save.heroes)) save.heroes[id].unlocked = true;
  save.features = { ...save.features, skillVariants: unlocked };
  save.heroes[HERO] = { ...save.heroes[HERO], useVariant };
  return save;
};
const buttons = (el) => el.byTag('button');

beforeEach(() => {
  setLang('zh-Hant');
  stubDom();
  vi.stubGlobal('DOMParser', class { parseFromString() { return { documentElement: document.createElement('svg') }; } });
  document.importNode = (node) => node;
});
afterEach(() => unstubDom());

describe('variantPicker', () => {
  it('is null for a hero without a variant', () => {
    expect(variantPicker({ heroId: NO_VARIANT, save: saveWith(true), onChoose() {} })).toBeNull();
  });
  it('locked: one line naming the unlocking boss, no buttons', () => {
    const el = variantPicker({ heroId: HERO, save: saveWith(false), onChoose() {} });
    expect(buttons(el)).toHaveLength(0);
    expect(bossNameUnlocking('unlockFeature', 'skillVariants')).toBe('黏黏小史萊姆');
    expect(el.textContent).toBe(`小招變體:打贏 ${bossNameUnlocking('unlockFeature', 'skillVariants')} 後開放`);
  });
  it('unlocked: two buttons, the chosen one pressed, a click reports the choice', () => {
    const onChoose = vi.fn();
    const el = variantPicker({ heroId: HERO, save: saveWith(true, false), onChoose });
    const [base, alt] = buttons(el);
    expect(el.attrs.role).toBe('group');
    expect(base.attrs['aria-pressed']).toBe('true');
    expect(alt.attrs['aria-pressed']).toBe('false');
    expect(base.textContent).toContain('原本:');
    expect(alt.textContent).toContain('變體:');
    alt.click();
    expect(onChoose).toHaveBeenCalledWith(true);
    base.click();
    expect(onChoose).toHaveBeenLastCalledWith(false);
  });
  it('shows the variant pressed when it is chosen', () => {
    const el = variantPicker({ heroId: HERO, save: saveWith(true, true), onChoose() {} });
    expect(buttons(el)[1].attrs['aria-pressed']).toBe('true');
  });
  it('read-only: no buttons, shows the chosen skill name', () => {
    const el = variantPicker({ heroId: HERO, save: null, readOnlyChosen: true, onChoose() {} });
    expect(buttons(el)).toHaveLength(0);
    expect(el.textContent).toContain('變體:');
    const base = variantPicker({ heroId: HERO, save: null, readOnlyChosen: false, onChoose() {} });
    expect(base.textContent).toContain('原本:');
  });
});

describe('party screen', () => {
  function mount(save) {
    const app = {
      state: { save },
      navigate() {},
      updateSave(updater) { app.state.save = updater(app.state.save); },
    };
    const view = party.render(app, { bossId: 'stone-golem' });
    return { app, view };
  }

  it('clicking the variant button saves the choice and shows it in the tip and on the roster', () => {
    const { app, view } = mount(saveWith(true, false));
    const heroCard = view.el.all((n) => n.className.startsWith('roster-card') && n.textContent.includes('聖盾騎士'))[0];
    heroCard.click();
    const tip = () => view.el.all((n) => n.className.includes('party-role-tip'))[0];
    expect(view.el.all((n) => n.className === 'roster-variant-tag')).toHaveLength(0);
    expect(tip().textContent).toContain('小招「聖盾」');
    const alt = tip().all((n) => n.tag === 'button')[1];
    alt.click();
    expect(usesVariant(app.state.save, HERO)).toBe(true);
    expect(tip().textContent).toContain('小招「淨化壁壘」');
    expect(view.el.all((n) => n.className === 'roster-variant-tag')).toHaveLength(1);
    expect(app.state.save.heroes[HERO].useVariant).toBe(true);
  });
  it('locked: the tip shows the lock line and the chosen flag does not tag the roster', () => {
    const { view } = mount(saveWith(false, true));
    view.el.all((n) => n.className.startsWith('roster-card') && n.textContent.includes('聖盾騎士'))[0].click();
    expect(view.el.all((n) => n.className === 'roster-variant-tag')).toHaveLength(0);
    expect(view.el.textContent).toContain('小招變體:打贏');
  });
});
