import { describe, it, expect } from 'vitest';
import { HERO_ART } from '../../src/data/art/heroes.js';
import { ENEMY_ART } from '../../src/data/art/enemies.js';
import { HEROES } from '../../src/data/heroes.js';
import { BOSSES } from '../../src/data/bosses.js';

const all = { ...HERO_ART, ...ENEMY_ART };

describe('向量圖', () => {
  it('每隻英雄、魔王與小怪都有圖', () => {
    for (const h of HEROES) expect(HERO_ART[h.id], h.id).toBeTypeOf('string');
    for (const b of BOSSES) {
      expect(ENEMY_ART[b.id], b.id).toBeTypeOf('string');
      for (const minionId of Object.keys(b.minions)) expect(ENEMY_ART[minionId], minionId).toBeTypeOf('string');
    }
  });
  it.each(Object.entries(all))('%s 是安全且格式正確的 SVG', (_id, svg) => {
    expect(svg.trim().startsWith('<svg')).toBe(true);
    expect(svg.trim().endsWith('</svg>')).toBe(true);
    expect(svg).toContain('viewBox="0 0 120 120"');
    expect(svg).not.toMatch(/<script|<foreignObject|<image|\son\w+\s*=|javascript:|url\(\s*['"]?https?:|href\s*=\s*['"]https?:/i);
  });
  it('沼影美洲豹的肖像不用人形臉', () => {
    const svg = HERO_ART['swamp-jaguar'];
    expect(svg).toContain('swamp-jaguar-');
    expect(svg).not.toContain('id="swamp-jaguar-skin');
    expect(svg).not.toContain('cx="60" cy="50" r="22"');
  });
  it('每張圖都不一樣', () => {
    expect(new Set(Object.values(all)).size).toBe(Object.keys(all).length);
  });
});
