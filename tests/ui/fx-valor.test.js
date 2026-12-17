import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { playEvents, VALOR_FLOAT_MS, FLOAT_MS } from '../../src/ui/battle/fx.js';
import { bossDef, heroDef } from '../fixtures.js';
import { createBattle } from '../../src/engine/state.js';
import { step } from '../../src/engine/step.js';
import { stubDom, unstubDom } from './fake-dom.js';

function makeView() {
  const layer = { children: [], append(...k) { this.children.push(...k); }, parentElement: { classList: { contains: () => false } } };
  const unit = { querySelector: () => layer };
  return { layer, viewEl: { querySelector: () => unit } };
}
const floats = (layer) => layer.children.filter((c) => c.className.startsWith('float '));

beforeEach(() => { stubDom(); vi.stubGlobal('CSS', { escape: (s) => s }); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); unstubDom(); });

// The events the real engine emits for a strike (not hand-built ones)
function realStrikeEvents() {
  const heroes = ['a', 'b'].map((id) => {
    const d = heroDef({ id, base: { hp: 99999, attackInterval: 999 } });
    return { def: d, maxHp: 99999, atk: d.base.atk, skillLevels: [1, 1] };
  });
  const state = createBattle({ seed: 1, boss: bossDef({ base: { hp: 10000, attackInterval: 999 } }), heroes, valor: { enabled: true } });
  state.valor.gauge = state.valor.max;
  return step(state, 0.1, [{ type: 'valorStrike', playerId: 'p1' }]).events;
}

describe('battle fx for a real valor strike', () => {
  it('floats one number for the events strikeValor produces', () => {
    const { layer, viewEl } = makeView();
    const events = realStrikeEvents();
    expect(events.some((e) => e.type === 'damage' && e.targetId === 'boss')).toBe(true);
    playEvents(viewEl, events);
    expect(floats(layer).map((n) => n.className)).toEqual(['float float-valor']);
  });
  it('the tag survives a JSON round trip (guests get events over the wire)', () => {
    const { layer, viewEl } = makeView();
    playEvents(viewEl, JSON.parse(JSON.stringify(realStrikeEvents())));
    expect(floats(layer)).toHaveLength(1);
  });
});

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
