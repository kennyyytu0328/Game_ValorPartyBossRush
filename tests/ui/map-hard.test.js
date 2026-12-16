import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { render } from '../../src/ui/screens/map.js';
import { createNewSave } from '../../src/save/schema.js';
import { getLang, setLang, t } from '../../src/i18n/index.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';

const BOSS = 'goblin-chief';
const NEXT = 'stone-golem';

const hasClass = (cls) => (n) => (n.className ?? '').split(' ').includes(cls);
const nodeOf = (el, bossId) => el.all((n) => hasClass('node-card')(n) && (n.attrs?.['aria-label'] ?? '').includes(BOSS_BY_ID[bossId].name))[0];

function makeApp(save) {
  return { state: { save }, navigate: vi.fn(), closeSlot: vi.fn() };
}

function saveWith(hard) {
  const save = createNewSave(0);
  const rec = save.bosses[BOSS];
  return { ...save, bosses: { ...save.bosses, [BOSS]: { ...rec, cleared: true, stars: [true, true, false], hard: hard ?? rec.hard } } };
}

beforeEach(() => {
  stubDom();
  vi.stubGlobal('DOMParser', class { parseFromString() { return { documentElement: document.createElement('svg') }; } });
  document.importNode = (node) => node;
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(unstubDom);

describe('map hard stars', () => {
  it('joins the card label with the language list separator', () => {
    const before = getLang();
    try {
      for (const lang of ['en', 'zh-Hant']) {
        setLang(lang);
        const save = saveWith({ cleared: true, stars: [true, false, false], attempts: 1 });
        const { el } = render(makeApp(save), { chapter: BOSS_BY_ID[BOSS].chapter });
        const label = nodeOf(el, BOSS).attrs['aria-label'];
        expect(label.split(t('list.sep'))).toHaveLength(3);
        if (lang === 'zh-Hant') expect(label).toContain('、');
      }
    } finally {
      setLang(before);
    }
  });

  it('a cleared node shows a second star row for hard with its own label', () => {
    const save = saveWith({ cleared: true, stars: [true, false, false], attempts: 1 });
    const { el } = render(makeApp(save), { chapter: BOSS_BY_ID[BOSS].chapter });
    const row = nodeOf(el, BOSS).all(hasClass('node-stars-hard'))[0];
    expect(row).toBeDefined();
    expect(row.attrs['aria-label']).toBe(t('map.hardStarsAria', { n: 1 }));
    // the card button's own label is what screen readers announce, so it must carry both star counts
    const label = nodeOf(el, BOSS).attrs['aria-label'];
    expect(label).toBe(`${BOSS_BY_ID[BOSS].stage} ${BOSS_BY_ID[BOSS].name}${t('list.sep')}${t('map.starsAria', { n: 2 })}${t('list.sep')}${t('map.hardStarsAria', { n: 1 })}`);
    const stars = row.all(hasClass('star'));
    expect(stars).toHaveLength(3);
    expect(stars.filter(hasClass('on'))).toHaveLength(1);
  });

  it('an open or locked node shows no hard row', () => {
    const save = saveWith();
    const { el } = render(makeApp(save), { chapter: BOSS_BY_ID[BOSS].chapter });
    expect(nodeOf(el, BOSS).all(hasClass('node-stars-hard'))).toHaveLength(1);
    const other = nodeOf(el, NEXT);
    expect(other).toBeDefined();
    expect(other.all(hasClass('node-stars-hard'))).toHaveLength(0);
    expect(other.attrs['aria-label']).not.toContain(t('map.hardStarsAria', { n: 0 }));
    const fresh = render(makeApp(createNewSave(0)), { chapter: BOSS_BY_ID[BOSS].chapter }).el;
    expect(fresh.all(hasClass('node-stars-hard'))).toHaveLength(0);
  });

  it('the recommended level on the node is still the normal one', () => {
    const save = saveWith({ cleared: true, stars: [true, true, true], attempts: 1 });
    const { el } = render(makeApp(save), { chapter: BOSS_BY_ID[BOSS].chapter });
    expect(nodeOf(el, BOSS).textContent).toContain(t('ui.recLevel', { level: BOSS_BY_ID[BOSS].recommendedLevel }));
  });
});
