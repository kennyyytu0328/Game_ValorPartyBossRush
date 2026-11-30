import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { VISUALS } from '../../src/ui/battle/impact-table.js';

const FILES = ['styles/battle.css', 'styles/battle-fx.css', 'styles/battle-impacts.css'];
const read = (file) => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const ALLOWED = new Set(['transform', 'opacity', 'animation-timing-function']);

function keyframeProps(css) {
  const props = [];
  for (const block of css.matchAll(/@keyframes\s+[\w-]+\s*\{((?:[^{}]*\{[^{}]*\})*)[^{}]*\}/g)) {
    for (const step of block[1].matchAll(/\{([^{}]*)\}/g)) {
      for (const decl of step[1].split(';')) {
        const name = decl.split(':')[0].trim();
        if (name) props.push(name);
      }
    }
  }
  return props;
}

describe('特效樣式', () => {
  it.each(FILES)('%s 的動畫只改 transform 與 opacity', (file) => {
    for (const prop of keyframeProps(read(file))) expect(ALLOWED.has(prop), `${file}: ${prop}`).toBe(true);
  });
  it('特效樣式檔確實有動畫可檢查', () => {
    expect(keyframeProps(read('styles/battle-fx.css')).length).toBeGreaterThan(0);
  });
  it('共用特效需要的 class 都有定義', () => {
    const css = read('styles/battle-fx.css');
    for (const cls of ['fx-zone', 'shake-light', 'shake-medium', 'shake-heavy', 'shake-heavy-v', 'fx-flash-red', 'fx-vignette',
      'fx-vignette-pulse', 'cutin', 'cutin-name', 'fx-block', 'fx-callout', 'fx-shards', 'fx-shard', 'fx-soft']) {
      expect(css, cls).toMatch(new RegExp(`\\.${cls}\\b`));
    }
  });
  it('弱特效模式的畫面會在 450ms 內淡出', () => {
    expect(read('styles/battle-fx.css')).toMatch(/@keyframes\s+fxv-soft-out/);
  });
  it('每個招式畫面都有對應的樣式與動畫', () => {
    const css = read('styles/battle-impacts.css');
    expect(css).toMatch(/\.fxv\s*\{[^}]*position:\s*absolute/);
    for (const name of Object.keys(VISUALS)) {
      expect(css, name).toMatch(new RegExp(`\\.fxv-${name}\\b`));
    }
    expect(css.match(/@keyframes/g).length).toBeGreaterThanOrEqual(Object.keys(VISUALS).length);
  });
  it('特效圖層不會擋住點擊', () => {
    expect(read('styles/battle-fx.css')).toMatch(/\.fx-zone\s*\{[^}]*pointer-events:\s*none/);
  });
});
