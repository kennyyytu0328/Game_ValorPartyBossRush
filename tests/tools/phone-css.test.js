import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const STYLES = resolve('styles');
const PHONE_QUERY = '@media (max-height: 520px)';

// Returns the body of every top-level `@media (max-height: 520px) { ... }` block in the CSS text.
function phoneBlocks(css) {
  const blocks = [];
  let from = 0;
  for (;;) {
    const at = css.indexOf(PHONE_QUERY, from);
    if (at < 0) return blocks;
    const open = css.indexOf('{', at);
    let depth = 1;
    let i = open + 1;
    while (depth > 0 && i < css.length) {
      if (css[i] === '{') depth += 1;
      if (css[i] === '}') depth -= 1;
      i += 1;
    }
    blocks.push(css.slice(open + 1, i - 1));
    from = i;
  }
}

const cssFiles = readdirSync(STYLES).filter((f) => f.endsWith('.css'));

describe('手機斷點樣式', () => {
  it('手機斷點內沒有小於 12px 的字', () => {
    const small = cssFiles.flatMap((file) => phoneBlocks(readFileSync(join(STYLES, file), 'utf8'))
      .flatMap((block) => [...block.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)])
      .filter((m) => Number(m[1]) < 12)
      .map((m) => `${file}: ${m[0]}`));
    expect(small).toEqual([]);
  });

  it('手機字級變數與觸控尺寸', () => {
    const block = phoneBlocks(readFileSync(join(STYLES, 'base.css'), 'utf8')).join('\n');
    expect(block).toMatch(/--font-size-sm:\s*12px/);
    expect(block).toMatch(/--font-size-md:\s*14px/);
    expect(block).toMatch(/--font-size-lg:\s*18px/);
    expect(block).toMatch(/--font-size-xl:\s*24px/);
    expect(block).toMatch(/--touch-min:\s*44px/);
  });

  it('phone.css 只含手機斷點規則', () => {
    const css = readFileSync(join(STYLES, 'phone.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const outside = phoneBlocks(css).reduce((rest, block) => rest.replace(block, ''), css)
      .replaceAll(PHONE_QUERY, '').replace(/[{}\s]/g, '');
    expect(outside).toBe('');
  });
});

describe('手機上的陣形說明', () => {
  it('選陣形時藏說明,但客人的唯讀陣形說明不藏', () => {
    const block = phoneBlocks(readFileSync(join(STYLES, 'phone.css'), 'utf8')).join('\n');
    // Selectors of every rule that hides something; a rule may list several selectors.
    const hidden = [...block.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{\s*display:\s*none;\s*\}/g)]
      .flatMap((m) => m[1].split(',').map((s) => s.trim()));
    expect(hidden).toContain('.formation-picker:not(.formation-readout) .formation-option-desc');
    expect(hidden).not.toContain('.formation-picker .formation-option-desc');
    expect(hidden).not.toContain('.formation-option-desc');
  });
});

describe('矮畫面縮放', () => {
  const allPhone = cssFiles.map((file) => ({ file, css: phoneBlocks(readFileSync(join(STYLES, file), 'utf8')).join('\n') }));

  it('手機斷點會套用縮放', () => {
    expect(allPhone.find((x) => x.file === 'base.css').css).toMatch(/zoom:\s*var\(--fit\)/);
  });

  it('手機斷點裡的視窗高度用 --view-h、安全區除以縮放比例,縮小後才會剛好填滿', () => {
    const wrong = allPhone.flatMap(({ file, css }) => css.split('\n')
      .filter((line) => (/100d?vh/.test(line) && !/var\(--view-h, 100dvh\)/.test(line)) || (/env\(safe-area/.test(line) && !/var\(--fit\)/.test(line)))
      .map((line) => `${file}: ${line.trim()}`));
    expect(wrong).toEqual([]);
  });
});

describe('手機戰鬥畫面不擋英雄', () => {
  const css = phoneBlocks(readFileSync(join(STYLES, 'phone.css'), 'utf8')).join('\n');

  it('單人時不重複顯示英雄名,多人的操作者標籤仍保留', () => {
    expect(css).toMatch(/\.skill-owner:has\(\.skill-owner-tag:empty\)\s*\{\s*display:\s*none/);
  });

  it('技能按前排、後排排序,和上方的英雄卡對齊', () => {
    expect(css).toMatch(/\.skill-group\[data-row="back"\]\s*\{\s*order:\s*1/);
    expect(readFileSync(resolve('src/ui/battle/render.js'), 'utf8')).toMatch(/'data-row': hero\.row/);
  });

  it('連攜鈕跟著英雄卡列的實際高度走,有狀態標籤時才不會蓋住英雄卡', () => {
    expect(css).toMatch(/\.b-combos\s*\{[^}]*translateY\([^;]*var\(--hero-row-height/);
  });
});
