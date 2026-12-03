import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { CHAPTER_CATALOG } from '../../src/data/chapters.js';
import { ROLES } from '../../src/data/vocab.js';

const css = readFileSync('styles/themes.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const TEXT = '#eef1fb';
const WHITE = '#ffffff';
const AA_BODY = 4.5;
const HEX_TOKENS = [
  '--color-bg', '--color-surface', '--color-surface-raised', '--color-border', '--color-text-dim',
  '--theme-accent', '--theme-accent-hi', '--theme-accent-lo', '--theme-ink', '--battle-bg-top', '--battle-bg-bottom',
];
const OTHER_TOKENS = ['--theme-rgb', '--well-rgb', '--card-a', '--card-b'];

// Declarations of the first rule whose selector list contains `selector` exactly.
function block(selector) {
  for (const rule of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selectors = rule[1].split(',').map((s) => s.trim());
    if (selectors.includes(selector)) return rule[2];
  }
  return null;
}

function token(body, name) {
  const match = body?.match(new RegExp(`${name}\\s*:\\s*(#[0-9a-fA-F]{6})\\b`));
  return match ? match[1] : null;
}

function luminance(hex) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('章節與職業配色', () => {
  const chapters = CHAPTER_CATALOG.map((c) => c.id);
  const chapterBlock = (id) => block(`.screen[data-chapter="${id}"]`);

  it.each(chapters)('第 %i 章有完整的畫面色票', (id) => {
    const body = chapterBlock(id);
    expect(body, `chapter ${id}`).not.toBeNull();
    for (const name of HEX_TOKENS) expect(token(body, name), `chapter ${id} ${name}`).not.toBeNull();
    for (const name of OTHER_TOKENS) expect(body, `chapter ${id} ${name}`).toMatch(new RegExp(`${name}\\s*:\\s*[^;]+;`));
  });

  it.each(chapters)('第 %i 章的文字在面板上看得清楚', (id) => {
    const body = chapterBlock(id);
    for (const surface of [token(body, '--color-surface'), token(body, '--color-surface-raised')]) {
      expect(contrast(TEXT, surface)).toBeGreaterThanOrEqual(AA_BODY);
      expect(contrast(token(body, '--color-text-dim'), surface)).toBeGreaterThanOrEqual(AA_BODY);
      expect(contrast(token(body, '--theme-accent'), surface)).toBeGreaterThanOrEqual(AA_BODY);
    }
  });

  it.each(chapters)('第 %i 章選中的分頁文字看得清楚', (id) => {
    const body = chapterBlock(id);
    for (const fill of [token(body, '--theme-accent-hi'), token(body, '--theme-accent-lo')]) {
      expect(contrast(token(body, '--theme-ink'), fill)).toBeGreaterThanOrEqual(AA_BODY);
    }
  });

  it('大廳配色的文字在面板上看得清楚', () => {
    const root = readFileSync('styles/base.css', 'utf8').match(/:root\s*\{([^}]*)\}/)[1];
    for (const surface of [token(root, '--color-surface'), token(root, '--color-surface-raised')]) {
      expect(contrast(TEXT, surface)).toBeGreaterThanOrEqual(AA_BODY);
      expect(contrast(token(root, '--color-text-dim'), surface)).toBeGreaterThanOrEqual(AA_BODY);
      expect(contrast(token(root, '--theme-accent'), surface)).toBeGreaterThanOrEqual(AA_BODY);
    }
  });

  it('每一章的主題色都不一樣', () => {
    const accents = chapters.map((id) => token(chapterBlock(id), '--theme-accent'));
    expect(new Set(accents).size).toBe(chapters.length);
  });

  it.each(chapters)('第 %i 章有對應的頁面底色', (id) => {
    const body = block(`body:has(.screen[data-chapter="${id}"])`);
    expect(token(body, '--page-top'), `chapter ${id}`).not.toBeNull();
  });

  it.each(ROLES)('%s 職業有完整色票,技能按鈕文字看得清楚', (role) => {
    const body = block(`[data-role="${role}"]`);
    expect(body, role).not.toBeNull();
    expect(body, role).toContain(`--role: var(--role-${role});`);
    expect(body, role).toMatch(/--role-rgb\s*:\s*\d+, \d+, \d+;/);
    expect(contrast(WHITE, token(body, '--role-mid'))).toBeGreaterThanOrEqual(AA_BODY);
    expect(contrast(WHITE, token(body, '--role-deep'))).toBeGreaterThanOrEqual(AA_BODY);
    expect(contrast(token(body, '--role-soft'), token(body, '--role-deep'))).toBeGreaterThanOrEqual(AA_BODY);
  });
});
