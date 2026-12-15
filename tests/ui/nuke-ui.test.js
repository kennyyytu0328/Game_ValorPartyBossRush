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
  it('顏色來自 --nuke-edge / --nuke-fill,預設是水藍,第 4、5 章各自換色', () => {
    const text = css();
    expect(text).toMatch(/--nuke-edge:\s*#38bdf8/);
    expect(text).toMatch(/--nuke-fill:\s*#0b3a5c/);
    expect(text).toMatch(/border-color:\s*var\(--nuke-edge\)/);
    for (const chapter of [4, 5]) {
      const block = text.match(new RegExp(`\\[data-chapter="${chapter}"\\][^{]*\\{([^}]*)\\}`));
      expect(block, `chapter ${chapter}`).not.toBeNull();
      expect(block[1]).toMatch(/--nuke-edge:\s*var\(--theme-accent\)/);
      expect(block[1]).toMatch(/--nuke-fill:\s*var\(--theme-ink\)/);
    }
  });
});
