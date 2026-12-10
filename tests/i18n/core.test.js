import { afterEach, describe, expect, it } from 'vitest';
import {
  CATALOGS,
  DEFAULT_LANG,
  LANGS,
  LANG_KEY,
  detectLang,
  getLang,
  loadLangPref,
  saveLangPref,
  setLang,
  t,
} from '../../src/i18n/index.js';
import { attachText } from '../../src/i18n/data-text.js';

const TEST_KEYS = ['test.both', 'test.enOnly', 'test.hello', 'test.list', 'test.attach.name'];

afterEach(() => {
  for (const lang of LANGS) {
    for (const k of TEST_KEYS) delete CATALOGS[lang][k];
  }
  setLang('zh-Hant');
});

function fakeStore(initial) {
  return { getItem: () => initial, setItem: () => {} };
}

describe('constants', () => {
  it('exposes languages, default and storage key', () => {
    expect(LANGS).toEqual(['en', 'zh-Hant']);
    expect(DEFAULT_LANG).toBe('en');
    expect(LANG_KEY).toBe('vpbr.lang');
  });
});

describe('t', () => {
  it('resolves the current language', () => {
    CATALOGS.en['test.both'] = 'Hello';
    CATALOGS['zh-Hant']['test.both'] = '你好';
    setLang('en');
    expect(t('test.both')).toBe('Hello');
    setLang('zh-Hant');
    expect(t('test.both')).toBe('你好');
  });

  it('falls back to English, then to the key', () => {
    CATALOGS.en['test.enOnly'] = 'English only';
    setLang('zh-Hant');
    expect(t('test.enOnly')).toBe('English only');
    expect(t('test.nowhere')).toBe('test.nowhere');
  });

  it('fills placeholders and leaves missing ones in place', () => {
    CATALOGS.en['test.hello'] = 'Hi {name}, you have {n} gold';
    setLang('en');
    expect(t('test.hello', { name: 'Ann', n: 5 })).toBe('Hi Ann, you have 5 gold');
    expect(t('test.hello', { name: 'Ann' })).toBe('Hi Ann, you have {n} gold');
    expect(t('test.hello')).toBe('Hi {name}, you have {n} gold');
  });

  it('returns a fresh array with placeholders applied per element', () => {
    CATALOGS.en['test.list'] = ['a {x}', 'b'];
    setLang('en');
    const first = t('test.list', { x: 1 });
    expect(first).toEqual(['a 1', 'b']);
    first.push('mutated');
    expect(t('test.list', { x: 2 })).toEqual(['a 2', 'b']);
    expect(CATALOGS.en['test.list']).toEqual(['a {x}', 'b']);
  });
});

describe('setLang', () => {
  it('rejects an unknown language and keeps the current one', () => {
    setLang('en');
    expect(setLang('fr')).toBe(false);
    expect(getLang()).toBe('en');
    expect(setLang('zh-Hant')).toBe(true);
    expect(getLang()).toBe('zh-Hant');
  });
});

describe('detectLang', () => {
  it('maps any zh entry to zh-Hant', () => {
    expect(detectLang(['zh-TW'])).toBe('zh-Hant');
    expect(detectLang(['zh'])).toBe('zh-Hant');
    expect(detectLang(['en-US', 'zh-CN'])).toBe('zh-Hant');
  });

  it('defaults to English', () => {
    expect(detectLang(['en-GB'])).toBe('en');
    expect(detectLang([])).toBe('en');
    expect(detectLang(undefined)).toBe('en');
  });
});

describe('loadLangPref', () => {
  it('returns a stored valid value', () => {
    expect(loadLangPref(fakeStore('zh-Hant'))).toBe('zh-Hant');
    expect(loadLangPref(fakeStore('en'))).toBe('en');
  });

  it.each(['fr', '', '{"x":1}', null])('ignores bad stored value %j', (bad) => {
    expect(loadLangPref(fakeStore(bad))).toBe(detectLang(globalThis.navigator?.languages));
  });

  it('survives a throwing or missing store', () => {
    const expected = detectLang(globalThis.navigator?.languages);
    const throwing = {
      getItem: () => {
        throw new Error('private mode');
      },
    };
    expect(loadLangPref(throwing)).toBe(expected);
    expect(loadLangPref(undefined)).toBe(expected);
  });
});

describe('saveLangPref', () => {
  it('stores the language and reports success', () => {
    const calls = [];
    const store = { setItem: (k, v) => calls.push([k, v]) };
    expect(saveLangPref('en', store)).toBe(true);
    expect(calls).toEqual([['vpbr.lang', 'en']]);
  });

  it('returns false when the store throws or is missing', () => {
    const store = {
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(saveLangPref('en', store)).toBe(false);
    expect(saveLangPref('en', undefined)).toBe(false);
  });
});

describe('attachText', () => {
  it('defines getters that follow setLang and snapshot on spread', () => {
    CATALOGS.en['test.attach.name'] = 'Knight';
    CATALOGS['zh-Hant']['test.attach.name'] = '騎士';
    const obj = attachText({ id: 'k' }, 'test.attach', ['name']);
    setLang('en');
    expect(obj.name).toBe('Knight');
    const snap = { ...obj };
    setLang('zh-Hant');
    expect(obj.name).toBe('騎士');
    expect(snap.name).toBe('Knight');
    expect(Object.keys(obj)).toContain('name');
  });
});

describe('throwing localStorage getter', () => {
  it('does not throw from either function without a store argument', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    try {
      expect(loadLangPref()).toBe(detectLang(globalThis.navigator?.languages));
      expect(saveLangPref('en')).toBe(false);
    } finally {
      if (original) Object.defineProperty(globalThis, 'localStorage', original);
      else delete globalThis.localStorage;
    }
  });
});
