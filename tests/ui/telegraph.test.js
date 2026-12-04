import { describe, it, expect } from 'vitest';
import { telegraphFollowId } from '../../src/ui/3d/telegraph.js';

const cast = (...targetIds) => ({ targetIds });

describe('telegraphFollowId', () => {
  it.each(['currentTarget', 'lowestHpBack', 'topAtkNonCleanser'])('follows the target of a %s cast', (target) => {
    expect(telegraphFollowId({ target }, cast('h1'))).toBe('h1');
  });
  it('does not follow an allHeroes cast even with one living hero', () => {
    expect(telegraphFollowId({ target: 'allHeroes' }, cast('h1'))).toBeNull();
  });
  it('does not follow self or allEnemies casts', () => {
    expect(telegraphFollowId({ target: 'self' }, cast('boss'))).toBeNull();
    expect(telegraphFollowId({ target: 'allEnemies' }, cast('m1'))).toBeNull();
  });
  it('returns null with no target ids or no ability', () => {
    expect(telegraphFollowId({ target: 'currentTarget' }, cast())).toBeNull();
    expect(telegraphFollowId(undefined, cast('h1'))).toBeNull();
  });
});
