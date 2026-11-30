import { describe, it, expect, afterEach, vi } from 'vitest';
import { prefersReducedMotion, resolveStrongFx } from '../../src/ui/fx-settings.js';

afterEach(() => { vi.unstubAllGlobals(); });

describe('resolveStrongFx', () => {
  it('玩家選過就照玩家的', () => {
    expect(resolveStrongFx('on', true)).toBe(true);
    expect(resolveStrongFx('off', false)).toBe(false);
  });
  it('沒選過時看系統的減少動態效果', () => {
    expect(resolveStrongFx('auto', false)).toBe(true);
    expect(resolveStrongFx('auto', true)).toBe(false);
    expect(resolveStrongFx(undefined, false)).toBe(true);
  });
});

describe('prefersReducedMotion', () => {
  it('沒有 matchMedia 時回 false', () => { expect(prefersReducedMotion()).toBe(false); });
  it('讀系統設定', () => {
    vi.stubGlobal('matchMedia', (q) => ({ matches: q === '(prefers-reduced-motion: reduce)' }));
    expect(prefersReducedMotion()).toBe(true);
  });
});
