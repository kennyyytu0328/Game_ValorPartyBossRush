import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { castBoxClass } from '../../src/ui/battle/render.js';
import { STYLESHEETS } from '../../tools/bundle.mjs';

const css = () => readFileSync('styles/nuke.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('全隊必殺的讀條外觀', () => {
  it('nuke 讀條加上 is-nuke,一般讀條沒有,沒讀條時關閉', () => {
    expect(castBoxClass({ nuke: true })).toBe('cast-box is-nuke');
    expect(castBoxClass({ id: 'x' })).toBe('cast-box');
    expect(castBoxClass(null)).toBe('cast-box is-off');
  });
  it('nuke.css 有載入,而且排在 phone.css 前面', () => {
    expect(STYLESHEETS).toContain('styles/nuke.css');
    expect(STYLESHEETS.indexOf('styles/nuke.css')).toBeLessThan(STYLESHEETS.indexOf('styles/phone.css'));
  });
  it('nuke.css 改讀條顏色、有邊緣水波,並尊重減少動畫', () => {
    const text = css();
    expect(text).toMatch(/\.cast-box\.is-nuke\s+\.cast-fill/);
    expect(text).toMatch(/\.cast-box\.is-nuke::before/);
    expect(text).toContain('prefers-reduced-motion');
  });
  it('顏色來自 --nuke-* 變數,預設與原本水藍完全相同,第 4、5 章各自換成寫死色值', () => {
    const text = css();
    expect(text).not.toContain('color-mix');
    const root = text.match(/:root\s*\{([^}]*)\}/)[1];
    expect(root).toMatch(/--nuke-edge:\s*#38bdf8/);
    expect(root).toMatch(/--nuke-fill:\s*#0b3a5c/);
    expect(root).toMatch(/--nuke-fill-dark:\s*#061c33/);
    expect(root).toMatch(/--nuke-glow:\s*rgba\(56, 189, 248, 0\.26\)/);
    expect(root).toMatch(/--nuke-bar-from:\s*#0ea5e9/);
    expect(root).toMatch(/--nuke-bar-to:\s*#7dd3fc/);
    expect(root).toMatch(/--nuke-ripple:\s*rgba\(125, 211, 252, 0\.8\)/);
    // Every variable drives the look, and the nuke rules themselves hold no colour literals.
    const rules = text.replace(/:root\s*\{[^}]*\}/, '').replace(/\.screen\[data-chapter="\d"\]\s*\{[^}]*\}/g, '');
    for (const name of ['edge', 'fill', 'fill-dark', 'glow', 'bar-from', 'bar-to', 'ripple']) {
      expect(rules, name).toMatch(new RegExp(`var\\(--nuke-${name}\\)`));
    }
    const ruleBodies = [...rules.matchAll(/\.cast-box\.is-nuke[^{]*\{([^}]*)\}/g)].map((m) => m[1]).join('\n');
    expect(ruleBodies).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
    for (const chapter of [4, 5]) {
      const block = text.match(new RegExp(`\\[data-chapter="${chapter}"\\][^{]*\\{([^}]*)\\}`));
      expect(block, `chapter ${chapter}`).not.toBeNull();
      for (const name of ['edge', 'fill', 'fill-dark', 'glow', 'bar-from', 'bar-to', 'ripple']) {
        expect(block[1]).toMatch(new RegExp(`--nuke-${name}:\\s*(#[0-9a-f]{6}|rgba\\()`));
      }
    }
  });
});
