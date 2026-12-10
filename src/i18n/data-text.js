import { t, CATALOGS } from './index.js';

// Defines enumerable getters so data entries always show the current language.
export function attachText(obj, prefix, fields) {
  for (const field of fields) {
    Object.defineProperty(obj, field, {
      enumerable: true,
      configurable: true,
      get: () => t(`${prefix}.${field}`),
    });
  }
  return obj;
}

// True when the source-language catalog carries the key (text not yet extracted keeps its literal).
export function hasText(key) {
  return Object.prototype.hasOwnProperty.call(CATALOGS.en, key);
}

// One getter whose field name differs from the key suffix.
export function attachKey(obj, field, key) {
  Object.defineProperty(obj, field, { enumerable: true, configurable: true, get: () => t(key) });
  return obj;
}

// Object keyed by id whose values are getters over `${prefix}.${id}.${suffix}`.
export function textMap(ids, prefix, suffix) {
  const out = {};
  for (const id of ids) attachKey(out, id, `${prefix}.${id}.${suffix}`);
  return out;
}
