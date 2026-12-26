import { describe, it, expect } from 'vitest';
import { renderPluck } from '../../src/ui/audio/timbre.js';

const RATE = 44100;
// 固定種子的亂數,測試結果每次一樣
const createRng = (seed) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

// 用自相關找基頻(只在預期週期附近找),拋物線內插到小於一個取樣
function measuredHz(data, expected) {
  const from = Math.floor(RATE * 0.1);
  const at = (lag) => {
    let sum = 0;
    for (let i = from; i < from + 8000; i += 1) sum += data[i] * data[i + lag];
    return sum;
  };
  const centre = Math.round(RATE / expected);
  const lags = Array.from({ length: 11 }, (_, i) => centre - 5 + i).filter((l) => l > 1);
  const best = lags.reduce((a, b) => (at(b) > at(a) ? b : a));
  const [l, m, r] = [at(best - 1), at(best), at(best + 1)];
  return RATE / (best + (l - r) / (2 * (l - 2 * m + r)));
}

describe('renderPluck', () => {
  it.each([82, 220, 440, 880])('%i Hz 的弦,回報的基頻和實際聽到的相差不到 10 音分', (hz) => {
    const data = new Float32Array(RATE);
    const reported = renderPluck(data, RATE, hz, 0.5, createRng(7));
    expect(Math.abs(1200 * Math.log2(measuredHz(data, reported) / reported))).toBeLessThan(10);
  });
  it('音量正規化、沒有 NaN,會自然衰減,結尾是安靜的', () => {
    const data = new Float32Array(RATE);
    renderPluck(data, RATE, 220, 0.5, createRng(3));
    const rms = (a, b) => Math.sqrt(data.slice(a, b).reduce((s, v) => s + v * v, 0) / (b - a));
    expect(data.every(Number.isFinite)).toBe(true);
    expect(data.reduce((m, v) => Math.max(m, Math.abs(v)), 0)).toBeCloseTo(1, 5);
    expect(rms(0, 4000)).toBeGreaterThan(rms(20000, 24000) * 1.5);
    expect(Math.abs(data.at(-1))).toBeLessThan(1e-6);
  });
});
