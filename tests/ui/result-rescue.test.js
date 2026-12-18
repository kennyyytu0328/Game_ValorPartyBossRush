import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { render } from '../../src/ui/screens/result.js';
import { createNewSave } from '../../src/save/schema.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { setLang } from '../../src/i18n/index.js';

vi.mock('../../src/ui/share/share-button.js', () => ({
  createShareButton: vi.fn(() => ({ el: null, dispose() {} })),
}));

const MATRON = 'plague-matron';
const RESCUE_EN = 'The jaguar is free! She joins your party.';
const FIXTURE_HERO = 'forest-guardian';

const makeApp = () => ({ state: { save: createNewSave(0), slot: 0 }, navigate: vi.fn(), music: { playStinger() {}, enterMenu() {} }, toast: vi.fn() });
const result = { outcome: 'win', partyIds: [], duration: 60, log: { heroStats: {} } };
const summary = (extra = {}) => ({
  difficulty: 'normal', xpGained: 100, levelsGained: 0, skillPointsGained: 3, newStarCount: 1, firstClear: true,
  unlockedHeroes: [FIXTURE_HERO], unlockedFeatures: [], unlocks: { formations: [], combos: [] }, ...extra,
});
const show = (bossId, extra) => render(makeApp(), {
  bossId, difficulty: 'normal', result, stars: [true, false, false], summary: summary(extra), advice: null, coopMode: null,
}).el.textContent;

beforeEach(() => {
  stubDom();
  vi.stubGlobal('DOMParser', class { parseFromString() { return { documentElement: document.createElement('svg') }; } });
  document.importNode = (node) => node;
  setLang('en');
});
afterEach(() => { unstubDom(); vi.unstubAllGlobals(); setLang('zh-Hant'); });

describe('result screen rescue line', () => {
  it('shows the rescue line under the new hero when the boss has one and a hero was unlocked', () => {
    expect(BOSS_BY_ID[MATRON].rescue).toBe(RESCUE_EN);
    const text = show(MATRON, {});
    expect(text).toContain(RESCUE_EN);
    expect(text.indexOf(RESCUE_EN)).toBeGreaterThan(text.indexOf('A new hero joins!'));
  });
  it('does not show it when no hero was unlocked (a replay)', () => {
    expect(show(MATRON, { unlockedHeroes: [], firstClear: false })).not.toContain(RESCUE_EN);
  });
  it('does not show it for a boss without a rescue line', () => {
    expect(show('sticky-slime', {})).not.toContain(RESCUE_EN);
  });
});
