import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createBattleLoop } from '../../src/ui/battle/loop.js';
import { battle, bossDef, heroDef } from '../fixtures.js';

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

const last = (updates) => updates[updates.length - 1];
const ULT = { type: 'cast', heroId: 'hero', skillIndex: 1 };

describe('hold', () => {
  it('停住期間時間不前進,但每個影格仍會更新畫面', () => {
    const { loop, updates } = makeLoop();
    loop.start();
    tickFrame(0);
    loop.hold(400);
    expect(loop.isHolding()).toBe(true);
    tickFrame(200);
    tickFrame(200);
    expect(updates).toHaveLength(3);
    expect(last(updates).state.time).toBe(0);
    expect(last(updates).events).toEqual([]);
    expect(loop.isHolding()).toBe(false);
    tickFrame(100);
    expect(last(updates).state.time).toBeCloseTo(0.1, 5);
  });

  it('影格比停住長時,多出來的時間照常前進', () => {
    const { loop, updates } = makeLoop();
    loop.start();
    tickFrame(0);
    loop.hold(100);
    tickFrame(250);
    expect(last(updates).state.time).toBeCloseTo(0.1, 5);
  });

  it('重複停住取較長者;不合理的值、暫停中都無效', () => {
    const { loop } = makeLoop();
    loop.start();
    tickFrame(0);
    loop.hold(400);
    loop.hold(120);
    tickFrame(250);
    expect(loop.isHolding()).toBe(true);
    tickFrame(150);
    expect(loop.isHolding()).toBe(false);
    loop.hold(NaN);
    loop.hold(-5);
    expect(loop.isHolding()).toBe(false);
    loop.pause();
    loop.hold(400);
    expect(loop.isHolding()).toBe(false);
  });

  it('暫停會解除停住,指令在恢復後的第一步生效', () => {
    const { loop, updates } = makeLoop();
    loop.start();
    tickFrame(0);
    loop.queue(ULT);
    loop.hold(400);
    loop.pause();
    expect(loop.isHolding()).toBe(false);
    loop.resume();
    tickFrame(0);
    expect(last(updates).events.some((e) => e.type === 'skillUsed')).toBe(true);
  });

  it('有停住與沒停住,同樣的指令得到同樣的戰鬥狀態', () => {
    const play = (withHold) => {
      const { loop, updates } = makeLoop();
      loop.start();
      tickFrame(0);
      for (let i = 0; i < 3; i += 1) tickFrame(100);
      loop.queue(ULT);
      if (withHold) {
        loop.hold(400);
        for (let i = 0; i < 4; i += 1) tickFrame(100);
      }
      for (let i = 0; i < 5; i += 1) tickFrame(100);
      return last(updates).state;
    };
    expect(play(true)).toEqual(play(false));
  });

  it('讀條剩最後 0.1 秒時點護盾大招並停住,仍然算擋住', () => {
    const hero = heroDef({});
    hero.skills[1] = { ...hero.skills[1], target: 'allAllies', effects: [{ type: 'shield', percentMaxHp: 0.5, duration: 5 }] };
    const boss = bossDef({
      base: { hp: 100000 },
      abilities: [{
        id: 'smash', name: '重擊', hint: '開護盾', trigger: { type: 'interval', every: 15, first: 0.5 },
        castTime: 1, interruptible: false, target: 'currentTarget', responds: ['mitigate'],
        effects: [{ type: 'damage', power: 2 }],
      }],
    });
    const { loop, updates } = makeLoop({ initialState: battle({ heroes: [hero], boss }) });
    loop.start();
    tickFrame(0);
    const cast = () => last(updates).state.boss.cast;
    for (let i = 0; i < 40 && !(cast() && cast().remaining <= 0.1 + 1e-6); i += 1) tickFrame(100);
    expect(cast()).not.toBeNull();
    loop.queue(ULT);
    loop.hold(400);
    for (let i = 0; i < 4; i += 1) tickFrame(100);
    expect(cast()).not.toBeNull();
    for (let i = 0; i < 3; i += 1) tickFrame(100);
    expect(last(updates).state.log.abilityUses).toEqual([expect.objectContaining({ abilityId: 'smash', outcome: 'mitigated' })]);
  });
});
