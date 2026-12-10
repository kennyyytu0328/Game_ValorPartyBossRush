import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/i18n/index.js';

const en = CATALOGS.en;
const zh = CATALOGS['zh-Hant'];

function placeholders(value) {
  const text = Array.isArray(value) ? value.join('\n') : value;
  return [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort();
}

describe('catalog parity', () => {
  it('has the same keys in both languages', () => {
    expect(Object.keys(zh).sort()).toEqual(Object.keys(en).sort());
  });

  it('matches type, array length and placeholders per key', () => {
    for (const key of Object.keys(en)) {
      expect(Array.isArray(zh[key]), `${key} type`).toBe(Array.isArray(en[key]));
      if (Array.isArray(en[key])) {
        expect(zh[key].length, `${key} length`).toBe(en[key].length);
        en[key].forEach((v, i) => {
          expect(placeholders(zh[key][i]), `${key}[${i}] placeholders`).toEqual(placeholders(v));
        });
      } else {
        expect(placeholders(zh[key]), `${key} placeholders`).toEqual(placeholders(en[key]));
      }
    }
  });

  it('has no empty values', () => {
    for (const catalog of [en, zh]) {
      for (const [key, value] of Object.entries(catalog)) {
        const items = Array.isArray(value) ? value : [value];
        expect(items.length, `${key} empty array`).toBeGreaterThan(0);
        for (const item of items) {
          expect(typeof item, `${key} type`).toBe('string');
          expect(item.trim(), `${key} empty`).not.toBe('');
        }
      }
    }
  });
});
