import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createBattleLoop } from '../../src/ui/battle/loop.js';
import { battle, bossDef } from '../fixtures.js';

// Fake scheduler: tests advance time and fire the pending frame by hand.
let clock;
let pending;

function tickFrame(ms) {
  clock += ms;
  const fn = pending;
  pending = null;
  fn?.();
}

beforeEach(() => {
  clock = 1000;
  pending = null;
  vi.stubGlobal('performance', { now: () => clock });
  vi.stubGlobal('requestAnimationFrame', (fn) => { pending = fn; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => { pending = null; });
});

afterEach(() => { vi.unstubAllGlobals(); });

function makeLoop(extra = {}) {
  const updates = [];
  const ends = [];
  const loop = createBattleLoop({
    initialState: battle({ boss: bossDef({ base: { hp: 100000 } }) }),
    getCommands: () => [],
    onUpdate: (state, events) => updates.push({ state, events }),
    onEnd: (state) => ends.push(state),
    ...extra,
  });
  return { loop, updates, ends };
}

describe('createBattleLoop', () => {
  it('每個影格呼叫一次 onUpdate,並依經過時間前進', () => {
    const { loop, updates } = makeLoop();
    loop.start();
    tickFrame(0);
    tickFrame(200);
    expect(updates).toHaveLength(2);
    expect(updates[1].state.time).toBeCloseTo(0.2, 5);
  });

  it('暫停時時間不前進,指令保留到恢復後的第一步', () => {
    const { loop, updates } = makeLoop();
    loop.start();
    tickFrame(0);
    loop.pause();
    expect(loop.isPaused()).toBe(true);
    loop.queue({ type: 'cast', heroId: 'hero', skillIndex: 0 });
    tickFrame(500);
    expect(updates).toHaveLength(1);
    loop.resume();
    tickFrame(0);
    const last = updates[updates.length - 1];
    expect(last.events.some((e) => e.type === 'skillUsed')).toBe(true);
    expect(last.state.time).toBeCloseTo(0.1, 5);
  });

  it('放慢係數與速度會影響前進量', () => {
    const { loop, updates } = makeLoop();
    loop.setSpeed(1.5);
    loop.start();
    tickFrame(0);
    tickFrame(200);
    expect(updates[1].state.time).toBeCloseTo(0.3, 5);
    loop.setSlowFactor(0.4);
    tickFrame(250);
    expect(updates[2].state.time).toBeCloseTo(0.4, 5);
  });

  it('分出勝負時呼叫 onEnd 並停止', () => {
    const { loop, ends } = makeLoop({
      initialState: battle({ boss: bossDef({ base: { hp: 1 } }) }),
    });
    loop.start();
    tickFrame(0);
    for (let i = 0; i < 40 && ends.length === 0; i += 1) tickFrame(100);
    expect(ends).toHaveLength(1);
    expect(ends[0].outcome).toBe('win');
    expect(pending).toBeNull();
  });

  it('dispose 後不再排程', () => {
    const { loop } = makeLoop();
    loop.start();
    loop.dispose();
    expect(pending).toBeNull();
  });
});
