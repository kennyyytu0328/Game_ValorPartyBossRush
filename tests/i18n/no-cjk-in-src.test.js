import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const SRC = resolve('src');
const CJK = /[　-〿㐀-䶿一-鿿＀-￯]/;
const ALLOWED_DIRS = [`i18n${sep}zh-Hant${sep}`];
const ALLOWED_FILES = [`data${sep}validate.js`];
// Language names shown in their own script, mandated by the language switch.
const EN_ALLOWED = [/'lang\.name\.zh-Hant':\s*'中文'/, /'settings\.language':\s*'Language \/ 語言'/];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return name === 'vendor' ? [] : walk(full);
    return full.endsWith('.js') ? [full] : [];
  });
}

export function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/.*$/gm, '');
}

function findHits() {
  const hits = [];
  for (const file of walk(SRC)) {
    const rel = relative(SRC, file);
    if (ALLOWED_DIRS.some((d) => rel.startsWith(d)) || ALLOWED_FILES.includes(rel)) continue;
    const lines = stripComments(readFileSync(file, 'utf8')).split('\n');
    lines.forEach((line, i) => {
      if (!CJK.test(line)) return;
      if (rel.startsWith(`i18n${sep}en${sep}`) && EN_ALLOWED.some((re) => re.test(line))) return;
      hits.push(`${rel.split(sep).join('/')}:${i + 1}: ${line.trim()}`);
    });
  }
  return hits;
}

function cssHits() {
  const dir = resolve('styles');
  return readdirSync(dir).filter((f) => f.endsWith('.css')).flatMap((f) => {
    const css = stripComments(readFileSync(join(dir, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')));
    return css.split('\n').flatMap((line, i) => (CJK.test(line) ? [`styles/${f}:${i + 1}: ${line.trim()}`] : []));
  });
}

describe('no CJK literals outside the Chinese catalog', () => {
  it('strips line and block comments', () => {
    expect(stripComments('a // 中\n/* 文\n字 */ b')).not.toMatch(CJK);
  });
  it('src has no untranslated CJK strings', () => {
    expect(findHits()).toEqual([]);
  });
  it('stylesheets have no CJK text (for example in content: strings)', () => {
    expect(cssHits()).toEqual([]);
  });
});
