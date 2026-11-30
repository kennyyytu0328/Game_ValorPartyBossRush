import { describe, it, expect } from 'vitest';
import { HEROES, HERO_BY_ID } from '../../src/data/heroes.js';
import { validateHero } from '../../src/data/validate.js';
import { ROLES } from '../../src/data/vocab.js';

describe('HEROES', () => {
  it('共 8 隻且 id 不重複', () => {
    expect(HEROES).toHaveLength(8);
    expect(new Set(HEROES.map((h) => h.id)).size).toBe(8);
    expect(Object.keys(HERO_BY_ID)).toHaveLength(8);
  });
  it('每一隻都通過資料檢查', () => {
    for (const hero of HEROES) expect(validateHero(hero), hero.id).toEqual([]);
  });
  it('男女各 4;起始 6 隻男女各 3', () => {
    const count = (list, g) => list.filter((h) => h.gender === g).length;
    const starters = HEROES.filter((h) => h.starter);
    expect(count(HEROES, 'f')).toBe(4);
    expect(count(HEROES, 'm')).toBe(4);
    expect(starters).toHaveLength(6);
    expect(count(starters, 'f')).toBe(3);
    expect(count(starters, 'm')).toBe(3);
  });
  it('起始 6 隻涵蓋 6 種職業;坦克與法師各有一男一女', () => {
    const starters = HEROES.filter((h) => h.starter);
    expect(new Set(starters.map((h) => h.role))).toEqual(new Set(ROLES));
    for (const role of ['tank', 'mage']) {
      const genders = HEROES.filter((h) => h.role === role).map((h) => h.gender).sort();
      expect(genders).toEqual(['f', 'm']);
    }
  });
  it('至少各有一招能應對 mitigate、heal、interrupt、aoe、cleanse', () => {
    const all = new Set(HEROES.flatMap((h) => h.skills.flatMap((s) => s.responds)));
    for (const cls of ['mitigate', 'heal', 'interrupt', 'aoe', 'cleanse']) expect(all.has(cls)).toBe(true);
  });
});
