import { describe, expect, it } from 'vitest';
import { Group } from '../../src/ui/3d/vendor/three-slim.js';
import { PROP_BUILDERS } from '../../src/ui/3d/props/index.js';

describe('rocks without a scene recipe', () => {
  it('are refused: every rock colour comes from a recipe role', () => {
    expect(() => PROP_BUILDERS.rocks(new Group(), { spots: [[0, 0, 1.5]], color: 'dominant', texture: 'stone' }, {}, undefined))
      .toThrow('missing appearance: rocks need a scene recipe');
  });
});
