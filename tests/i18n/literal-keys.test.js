import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { CATALOGS } from '../../src/i18n/index.js';

const SRC = resolve('src');
// t('key') / t("key") with a string literal. A trailing "+" or "," means a computed or parameterised key prefix is handled elsewhere.
const LITERAL_KEY = /(?<![\w.$])t\(\s*(['"])([A-Za-z][\w.-]*)\1\s*(?=[,)])/g;

const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/.*$/gm, '');

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === 'vendor' ? [] : walk(full);
    return full.endsWith('.js') ? [full] : [];
  });
}

function literalKeys() {
  const found = [];
  for (const file of walk(SRC)) {
    const source = stripComments(readFileSync(file, 'utf8'));
    for (const match of source.matchAll(LITERAL_KEY)) found.push({ file: relative(SRC, file), key: match[2] });
  }
  return found;
}

describe('literal t() keys', () => {
  it('finds a meaningful number of call sites', () => {
    expect(literalKeys().length).toBeGreaterThan(100);
  });

  it('exist in the English and Chinese catalogs', () => {
    const missing = literalKeys().filter(
      ({ key }) => !Object.prototype.hasOwnProperty.call(CATALOGS.en, key)
        || !Object.prototype.hasOwnProperty.call(CATALOGS['zh-Hant'], key),
    );
    expect(missing.map((m) => `${m.file}: ${m.key}`)).toEqual([]);
  });
});
