import { describe, it, expect } from 'vitest';
import { computeSteps, consumeHold, MAX_FRAME_MS, MAX_STEPS_PER_FRAME } from '../../src/ui/battle/loop.js';

describe('computeSteps', () => {
  it('累積滿 100 毫秒走一步,餘數留到下一次', () => {
    expect(computeSteps(0, 60, 1, 1)).toEqual({ steps: 0, accumulatedMs: 60 });
    expect(computeSteps(60, 60, 1, 1)).toEqual({ steps: 1, accumulatedMs: 20 });
  });
  it('1.5 倍速走得比較快', () => {
    expect(computeSteps(0, 200, 1.5, 1)).toEqual({ steps: 3, accumulatedMs: 0 });
  });
  it('放慢係數讓時間變慢', () => {
    expect(computeSteps(0, 200, 1, 0.4).steps).toBe(0);
    expect(computeSteps(0, 250, 1, 0.4)).toEqual({ steps: 1, accumulatedMs: 0 });
  });
  it('平板休眠 10 分鐘後回來,最多只走一個影格的量', () => {
    const r = computeSteps(0, 10 * 60 * 1000, 1, 1);
    expect(r.steps).toBeLessThanOrEqual(Math.ceil(MAX_FRAME_MS / 100));
    expect(r.accumulatedMs).toBeLessThan(100);
  });
  it('單一影格的步數有上限,多餘的時間丟掉', () => {
    const r = computeSteps(900, 250, 1.5, 1);
    expect(r.steps).toBe(MAX_STEPS_PER_FRAME);
    expect(r.accumulatedMs).toBeLessThan(100);
  });
  it('負數或非數值的影格時間當作 0', () => {
    expect(computeSteps(0, -50, 1, 1)).toEqual({ steps: 0, accumulatedMs: 0 });
    expect(computeSteps(0, NaN, 1, 1)).toEqual({ steps: 0, accumulatedMs: 0 });
  });
});

describe('consumeHold', () => {
  it('停住的時間先被抵掉,剩下的才前進', () => {
    expect(consumeHold(400, 100)).toEqual({ holdMs: 300, playMs: 0 });
    expect(consumeHold(100, 250)).toEqual({ holdMs: 0, playMs: 150 });
    expect(consumeHold(0, 80)).toEqual({ holdMs: 0, playMs: 80 });
  });
  it('不合理的輸入當作 0', () => {
    expect(consumeHold(NaN, 100)).toEqual({ holdMs: 0, playMs: 100 });
    expect(consumeHold(200, -5)).toEqual({ holdMs: 200, playMs: 0 });
  });
});
