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
