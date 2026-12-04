import { describe, it, expect } from 'vitest';
import { HEROES, HERO_BY_ID } from '../../src/data/heroes.js';
import { validateHero } from '../../src/data/validate.js';
import { ROLES } from '../../src/data/vocab.js';

describe('HEROES', () => {
  it('共 18 隻且 id 不重複', () => {
    expect(HEROES).toHaveLength(18);
    expect(new Set(HEROES.map((h) => h.id)).size).toBe(18);
    expect(Object.keys(HERO_BY_ID)).toHaveLength(18);
  });
  it('每一隻都通過資料檢查', () => {
    for (const hero of HEROES) expect(validateHero(hero), hero.id).toEqual([]);
  });
  it('起始 6 隻男女各 3', () => {
    const count = (list, g) => list.filter((h) => h.gender === g).length;
    const starters = HEROES.filter((h) => h.starter);
    expect(starters).toHaveLength(6);
    expect(count(starters, 'f')).toBe(3);
    expect(count(starters, 'm')).toBe(3);
  });
  it('起始 6 隻涵蓋 6 種職業;每種職業至少各有一男一女', () => {
    const starters = HEROES.filter((h) => h.starter);
    expect(new Set(starters.map((h) => h.role))).toEqual(new Set(ROLES));
    for (const role of ROLES) {
      const genders = new Set(HEROES.filter((h) => h.role === role).map((h) => h.gender));
      expect(genders).toEqual(new Set(['f', 'm']));
    }
  });
  it('每種職業各有 3 隻英雄', () => {
    for (const role of ROLES) expect(HEROES.filter((h) => h.role === role), role).toHaveLength(3);
  });
  it('至少各有一招能應對 mitigate、heal、interrupt、aoe、cleanse', () => {
    const all = new Set(HEROES.flatMap((h) => h.skills.flatMap((s) => s.responds)));
    for (const cls of ['mitigate', 'heal', 'interrupt', 'aoe', 'cleanse']) expect(all.has(cls)).toBe(true);
  });
});

describe('技能標籤與效果一致', () => {
  const blocks = (e) => e.type === 'shield' || (e.type === 'status' && e.kind === 'mitigate');
  it('標成減傷應對的技能,一定帶護盾或減傷狀態', () => {
    const missing = HEROES.flatMap((h) => h.skills
      .filter((s) => s.responds.includes('mitigate') && !s.effects.some(blocks))
      .map((s) => `${h.name}【${s.name}】`));
    expect(missing).toEqual([]);
  });
});
