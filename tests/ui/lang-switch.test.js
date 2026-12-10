import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { stubDom, unstubDom } from './fake-dom.js';
import { createApp } from '../../src/ui/app.js';
import { createNewSave } from '../../src/save/schema.js';
import { getLang, setLang, t } from '../../src/i18n/index.js';
import { mapNodes, partyScreenModel } from '../../src/ui/view-models.js';
import { BOSSES } from '../../src/data/bosses.js';

const CJK = /[一-鿿]/;
// The 中文 toggle label is intentionally always Chinese.
const withoutToggle = (text) => text.replaceAll('中文', '');

function setup() {
  const save = createNewSave(0);
  const storage = {
    available: true,
    loadSlot: vi.fn(() => ({ status: 'ok', save })),
    saveSlot: vi.fn(() => ({ ok: true })),
    deleteSlot: vi.fn(),
  };
  const root = document.createElement('div');
  const app = createApp(root, { storage, now: () => 0, coop: {} });
  return { app, root };
}

let store;
beforeEach(() => {
  stubDom();
  store = { data: {}, setItem(k, v) { this.data[k] = v; }, getItem(k) { return this.data[k] ?? null; } };
  vi.stubGlobal('localStorage', store);
  vi.stubGlobal('DOMParser', class { parseFromString() { return { documentElement: document.createElement('svg') }; } });
  document.importNode = (node) => node;
  document.documentElement = {};
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => unstubDom());

describe('app.setLanguage', () => {
  it('re-renders the menu in English with no CJK text', () => {
    const { app, root } = setup();
    app.navigate('menu');
    expect(CJK.test(withoutToggle(root.textContent))).toBe(true);
    app.setLanguage('en');
    expect(getLang()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Valor Party: Boss Rush');
    expect(root.textContent).toContain('Valor Party: Boss Rush');
    expect(withoutToggle(root.textContent)).not.toMatch(CJK);
  });

  it('writes the preference to the store', () => {
    const { app } = setup();
    app.navigate('menu');
    app.setLanguage('en');
    expect(store.data['vpbr.lang']).toBe('en');
  });

  it('switches back to Chinese and re-renders the settings screen', () => {
    const { app, root } = setup();
    app.openSlot(1, 'settings');
    app.setLanguage('en');
    expect(root.textContent).toContain('Settings');
    app.setLanguage('zh-Hant');
    expect(root.textContent).toContain('設定');
    expect(store.data['vpbr.lang']).toBe('zh-Hant');
  });

  it('does nothing during a battle', () => {
    const { app } = setup();
    app.navigate('menu');
    app.state.screen = 'battle';
    app.setLanguage('en');
    expect(getLang()).toBe('zh-Hant');
    expect(store.data['vpbr.lang']).toBeUndefined();
  });

  it('ignores an unknown language', () => {
    const { app } = setup();
    app.navigate('menu');
    app.setLanguage('fr');
    expect(getLang()).toBe('zh-Hant');
  });
});

describe('screen text follows the language', () => {
  it('menu, map, hero and boss screens have no CJK in English', () => {
    const { app, root } = setup();
    setLang('en');
    for (const [screen, params] of [['map', {}], ['heroes', {}], ['bossInfo', { bossId: BOSSES[0].id }], ['party', { bossId: BOSSES[0].id }]]) {
      app.openSlot(1, 'map');
      app.navigate(screen, params);
      expect(withoutToggle(root.textContent), screen).not.toMatch(CJK);
    }
  });

  it('view-model text is not frozen at import', () => {
    const save = createNewSave(0);
    const boss = BOSSES[0];
    setLang('en');
    const en = partyScreenModel(save, boss, []).startBlockedText;
    setLang('zh-Hant');
    const zh = partyScreenModel(save, boss, []).startBlockedText;
    expect(en).toBe('Heroes still needed: 5');
    setLang('en');
    expect(t('vm.startBlocked', { n: 1 })).toBe('Heroes still needed: 1');
    expect(en).not.toBe(zh);
    expect(mapNodes(save)).toHaveLength(BOSSES.length);
  });
});
