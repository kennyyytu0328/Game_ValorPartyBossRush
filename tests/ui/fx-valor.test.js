import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { playEvents, VALOR_FLOAT_MS, FLOAT_MS } from '../../src/ui/battle/fx.js';
import { stubDom, unstubDom } from './fake-dom.js';

function makeView() {
  const layer = { children: [], append(...k) { this.children.push(...k); }, parentElement: { classList: { contains: () => false } } };
  const unit = { querySelector: () => layer };
  return { layer, viewEl: { querySelector: () => unit } };
}
const floats = (layer) => layer.children.filter((c) => c.className.startsWith('float '));

beforeEach(() => { stubDom(); vi.stubGlobal('CSS', { escape: (s) => s }); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); unstubDom(); });

describe('battle fx for a valor strike', () => {
  const strike = { type: 'valorStrike', amount: 120 };
  const struck = { type: 'damage', targetId: 'boss', amount: 120, cause: 'valor' };

  it('floats one number, not the valor number plus the damage number', () => {
    const { layer, viewEl } = makeView();
    playEvents(viewEl, [strike, struck]);
    expect(floats(layer).map((n) => n.className)).toEqual(['float float-valor']);
  });

  it('still floats an ordinary damage number', () => {
    const { layer, viewEl } = makeView();
    playEvents(viewEl, [{ ...struck, cause: 'attack' }]);
    expect(floats(layer).map((n) => n.className)).toEqual(['float float-dmg']);
  });

  it('keeps the valor number up as long as its animation runs', () => {
    const { layer, viewEl } = makeView();
    playEvents(viewEl, [strike]);
    const [node] = floats(layer);
    vi.advanceTimersByTime(FLOAT_MS + 1);
    expect(node.removed).toBe(false);
    vi.advanceTimersByTime(VALOR_FLOAT_MS);
    expect(node.removed).toBe(true);
  });

  it('keeps the removal time in step with the stylesheet', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync('styles/valor.css', 'utf8');
    expect(css).toMatch(new RegExp(`\\.float-valor[^}]*animation:[^;]*${VALOR_FLOAT_MS / 1000}s`));
  });
});
