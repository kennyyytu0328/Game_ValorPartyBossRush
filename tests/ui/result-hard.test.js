import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { render } from '../../src/ui/screens/result.js';
import { createNewSave } from '../../src/save/schema.js';
import { t } from '../../src/i18n/index.js';

vi.mock('../../src/ui/share/share-button.js', () => ({
  createShareButton: vi.fn(() => ({ el: null, dispose() {} })),
}));

const ID = 'goblin-chief';

function save(lossStreak = 0) {
  const base = createNewSave(0);
  return {
    ...base, teamLevel: 30,
    bosses: { ...base.bosses, [ID]: { ...base.bosses[ID], cleared: true, lossStreak } },
  };
}

function makeApp(s) {
  return { state: { save: s, slot: 0 }, navigate: vi.fn(), music: { playStinger() {}, enterMenu() {} }, toast: vi.fn() };
}

const result = (outcome) => ({ outcome, partyIds: [], duration: 60, log: { heroStats: {} } });
const summary = (extra = {}) => ({
  difficulty: 'hard', xpGained: 100, levelsGained: 0, skillPointsGained: 2, newStarCount: 2, firstClear: false,
  unlockedHeroes: [], unlockedFeatures: [], unlocks: { formations: [], combos: [] }, ...extra,
});
const buttons = (el) => el.all((n) => n.tag === 'button');
const byText = (el, text) => buttons(el).find((b) => b.textContent === text);

beforeEach(stubDom);
afterEach(unstubDom);

describe('result screen in hard', () => {
  it('a hard win shows the hard badge, the star row and the skill points, and no chapter-clear line', () => {
    const app = makeApp(save());
    const { el } = render(app, {
      bossId: ID, difficulty: 'hard', result: result('win'), stars: [true, true, false], summary: summary(), advice: null, coopMode: null,
    });
    const text = el.textContent;
    expect(text).toContain(t('difficulty.hard'));
    expect(text).toContain(t('result.skillPoints', { n: 2 }));
    expect(el.all((n) => (n.className ?? '').includes('result-star')).length).toBeGreaterThan(0);
    expect(el.all((n) => (n.className ?? '').includes('chapter-clear')).length).toBe(0);
  });

  it('a hard loss shows the advice but not the assist hint, even with a normal loss streak of 5', () => {
    const app = makeApp(save(5));
    const { el } = render(app, {
      bossId: ID, difficulty: 'hard', result: result('lose'), stars: [false, false, false],
      summary: summary({ skillPointsGained: 0, newStarCount: 0 }), advice: 'ADVICE-TEXT', coopMode: null,
    });
    expect(el.textContent).toContain('ADVICE-TEXT');
    expect(el.textContent).not.toContain(t('result.assistHint'));
  });

  it('a normal loss with a streak of 5 still shows the assist hint', () => {
    const app = makeApp(save(5));
    const { el } = render(app, {
      bossId: ID, difficulty: 'normal', result: result('lose'), stars: [false, false, false],
      summary: summary({ difficulty: 'normal' }), advice: null, coopMode: null,
    });
    expect(el.textContent).toContain(t('result.assistHint'));
    expect(el.textContent).not.toContain(t('difficulty.hard'));
  });

  it('"try again" goes back to the party screen with difficulty hard', () => {
    const app = makeApp(save());
    const { el } = render(app, {
      bossId: ID, difficulty: 'hard', result: result('lose'), stars: [false, false, false], summary: summary(), advice: null, coopMode: null,
    });
    byText(el, t('result.btn.retry')).click();
    expect(app.navigate).toHaveBeenCalledWith('party', { bossId: ID, difficulty: 'hard' });
  });

  it('"again" after a normal win keeps difficulty normal', () => {
    const app = makeApp(save());
    const { el } = render(app, {
      bossId: ID, difficulty: 'normal', result: result('win'), stars: [true, true, true], summary: summary({ difficulty: 'normal' }), advice: null, coopMode: null,
    });
    byText(el, t('result.btn.again')).click();
    expect(app.navigate).toHaveBeenCalledWith('party', { bossId: ID, difficulty: 'normal' });
  });
});
