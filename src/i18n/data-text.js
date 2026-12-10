import { t } from './index.js';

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
