import { describe, expect, it } from 'vitest';
import { STATUS_AURA_COLOR } from '../../src/ui/3d/battle-scene.js';

describe('status aura priority', () => {
  it('shows plague before any other status so a mitigate, regen or dot aura never hides it', () => {
    expect(Object.keys(STATUS_AURA_COLOR)[0]).toBe('plague');
    const kinds = new Set(['mitigate', 'regen', 'dot', 'plague']);
    expect(Object.keys(STATUS_AURA_COLOR).find((k) => kinds.has(k))).toBe('plague');
  });
});
