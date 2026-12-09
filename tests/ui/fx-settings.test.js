import { describe, it, expect, afterEach, vi } from 'vitest';
import { prefersReducedMotion, resolveStrongFx, soundOptions, strongFxOptions, applySoundChoice, applyMusicChoice, musicOptions } from '../../src/ui/fx-settings.js';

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

describe('設定畫面的選項', () => {
  it('音效四個等級,目前的那個是 active', () => {
    expect(soundOptions(2)).toEqual([
      { label: '關', value: 0, active: false }, { label: '小', value: 1, active: false },
      { label: '中', value: 2, active: true }, { label: '大', value: 3, active: false },
    ]);
  });
  it('強烈特效:沒選過時跟著系統設定顯示', () => {
    expect(strongFxOptions('auto', false)).toEqual([{ label: '開', value: 'on', active: true }, { label: '關', value: 'off', active: false }]);
    expect(strongFxOptions('auto', true).map((o) => o.active)).toEqual([false, true]);
    expect(strongFxOptions('on', true).map((o) => o.active)).toEqual([true, false]);
    expect(strongFxOptions('off', false).map((o) => o.active)).toEqual([false, true]);
  });
});

describe('applySoundChoice', () => {
  it('先設音量、再解鎖、最後播試聽', () => {
    const calls = [];
    const audio = {
      setVolume: (v) => calls.push(['setVolume', v]),
      unlock: () => calls.push(['unlock']),
      play: (n) => calls.push(['play', n]),
    };
    applySoundChoice(audio, 3);
    expect(calls).toEqual([['setVolume', 3], ['unlock'], ['play', 'preview']]);
  });
});

describe('音樂設定', () => {
  it('applyMusicChoice 先 unlock 再 setLevel', () => {
    const order = [];
    const audio = { unlock: vi.fn(() => order.push('unlock')) };
    const music = { setLevel: vi.fn((n) => order.push(`level:${n}`)) };
    applyMusicChoice(music, audio, 3);
    expect(order).toEqual(['unlock', 'level:3']);
  });
  it('musicOptions 標出目前等級', () => {
    expect(musicOptions(0)).toEqual([
      { label: '關', value: 0, active: true },
      { label: '小', value: 1, active: false },
      { label: '中', value: 2, active: false },
      { label: '大', value: 3, active: false },
    ]);
  });
});
