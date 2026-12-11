import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { CATALOGS } from '../../src/i18n/index.js';

const SRC = resolve('src');
// t('key') / t("key") with a string literal. A trailing "+" or "," means a computed or parameterised key prefix is handled elsewhere.
const LITERAL_KEY = /(?<![\w.$])t\(\s*(['"])([A-Za-z][\w.-]*)\1\s*(?=[,)])/g;

// Strings and templates are matched first so a "//" or "/*" inside one is not mistaken for a comment.
const COMMENT_OR_STRING = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`)/g;
const blank = (text) => text.replace(/[^\n]/g, ' ');
const stripComments = (source) => source.replace(COMMENT_OR_STRING, (m, comment) => (comment ? blank(m) : m));
// t(`prefix.${x}...`): only the static prefix before the first ${ can be checked.
const TEMPLATE_KEY = /(?<![\w.$])t\(\s*`([^`$]+)\$\{/g;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === 'vendor' ? [] : walk(full);
    return full.endsWith('.js') ? [full] : [];
  });
}

function scan(pattern) {
  const found = [];
  for (const file of walk(SRC)) {
    const source = stripComments(readFileSync(file, 'utf8'));
    for (const match of source.matchAll(pattern)) found.push({ file: relative(SRC, file), key: match[match.length - 1] });
  }
  return found;
}

const literalKeys = () => scan(LITERAL_KEY);
const templatePrefixes = () => scan(TEMPLATE_KEY);
const hasPrefix = (catalog, prefix) => Object.keys(catalog).some((k) => k.startsWith(prefix));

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

  it('every template key prefix (t(`prefix.${x}`)) matches catalog keys in both languages', () => {
    const sites = templatePrefixes();
    expect(sites.length).toBeGreaterThan(15);
    const missing = sites.filter(({ key }) => !hasPrefix(CATALOGS.en, key) || !hasPrefix(CATALOGS['zh-Hant'], key));
    expect(missing.map((m) => `${m.file}: ${m.key}`)).toEqual([]);
  });

  it('ignores comment markers inside strings', () => {
    const src = "const url = 'https://x.test/*'; t('real.key'); /* t('commented.key') */";
    const kept = stripComments(src);
    expect(kept).toContain("t('real.key')");
    expect(kept).not.toContain('commented.key');
  });
});
