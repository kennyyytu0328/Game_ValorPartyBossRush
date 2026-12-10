import en from './en/index.js';
import zhHant from './zh-Hant/index.js';

export const LANGS = Object.freeze(['en', 'zh-Hant']);
export const DEFAULT_LANG = 'en';
export const LANG_KEY = 'vpbr.lang';

export const CATALOGS = { en, 'zh-Hant': zhHant };

let current = DEFAULT_LANG;

export function getLang() {
  return current;
}

export function setLang(lang) {
  if (!LANGS.includes(lang)) return false;
  current = lang;
  return true;
}

function fill(text, params) {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  );
}

function lookup(lang, key) {
  const catalog = CATALOGS[lang];
  return Object.prototype.hasOwnProperty.call(catalog, key) ? catalog[key] : undefined;
}

export function t(key, params) {
  const value = lookup(current, key) ?? lookup(DEFAULT_LANG, key);
  if (value === undefined) return key;
  return Array.isArray(value) ? value.map((v) => fill(v, params)) : fill(value, params);
}

export function detectLang(languages) {
  const list = Array.isArray(languages) ? languages : [];
  const zh = list.some((l) => typeof l === 'string' && (l === 'zh' || l.startsWith('zh-')));
  return zh ? 'zh-Hant' : DEFAULT_LANG;
}

// The localStorage getter itself can throw (blocked site data, opaque origins).
function defaultStore() {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadLangPref(store = defaultStore()) {
  try {
    const stored = store?.getItem(LANG_KEY);
    if (LANGS.includes(stored)) return stored;
  } catch {
    // storage unavailable (private mode): fall through to detection
  }
  return detectLang(globalThis.navigator?.languages);
}

export function saveLangPref(lang, store = defaultStore()) {
  try {
    store.setItem(LANG_KEY, lang);
    return true;
  } catch {
    return false;
  }
}
