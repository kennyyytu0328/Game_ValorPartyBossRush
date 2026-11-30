import { describe, it, expect } from 'vitest';
import { nextRandom } from '../../src/engine/rng.js';

describe('nextRandom', () => {
  it('同一個種子得到同一個值', () => {
    expect(nextRandom(42)).toEqual(nextRandom(42));
  });
  it('值落在 [0, 1) 且種子會前進', () => {
    let seed = 7;
    for (let i = 0; i < 1000; i += 1) {
      const r = nextRandom(seed);
      expect(r.value).toBeGreaterThanOrEqual(0);
      expect(r.value).toBeLessThan(1);
      expect(r.seed).not.toBe(seed);
      seed = r.seed;
    }
  });
  it('1000 個值的平均接近 0.5', () => {
    let seed = 1; let sum = 0;
    for (let i = 0; i < 1000; i += 1) { const r = nextRandom(seed); sum += r.value; seed = r.seed; }
    expect(sum / 1000).toBeGreaterThan(0.45);
    expect(sum / 1000).toBeLessThan(0.55);
  });
});
