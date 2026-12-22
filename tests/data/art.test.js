import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { ENEMY_ART } from '../../src/data/art/enemies.js';
import { BOSS_AVATAR } from '../../src/data/art/boss-avatars.js';
import { HERO_AVATAR } from '../../src/data/art/hero-avatars.js';
import { HEROES } from '../../src/data/heroes.js';
import { BOSSES } from '../../src/data/bosses.js';

const AVATAR_TOTAL_MAX_BYTES = 200 * 1024;

describe('頭像照片', () => {
  it('每位英雄都有一張自己的頭像,沒有多餘的', () => {
    expect(Object.keys(HERO_AVATAR).sort()).toEqual(HEROES.map((h) => h.id).sort());
    for (const h of HEROES) expect(HERO_AVATAR[h.id]).toBe(`assets/hero-${h.id}.webp`);
  });
  it('每隻魔王都有一張自己的頭像,沒有多餘的,也不再有舊的向量圖', () => {
    expect(Object.keys(BOSS_AVATAR).sort()).toEqual(BOSSES.map((b) => b.id).sort());
    for (const b of BOSSES) {
      expect(BOSS_AVATAR[b.id]).toBe(`assets/boss-${b.id}.webp`);
      expect(ENEMY_ART[b.id], b.id).toBeUndefined();
    }
  });
  it.each([['魔王', BOSS_AVATAR], ['英雄', HERO_AVATAR]])('%s的檔案都在、是 WebP,而且總大小適合預快取與單檔版', (_kind, avatars) => {
    for (const path of Object.values(avatars)) {
      expect(existsSync(path), path).toBe(true);
      expect(readFileSync(path).toString('latin1', 8, 12), path).toBe('WEBP');
    }
    const total = Object.values(avatars).reduce((sum, path) => sum + statSync(path).size, 0);
    expect(total).toBeLessThan(AVATAR_TOTAL_MAX_BYTES);
  });
});

describe('向量圖', () => {
  it('每隻小怪都有圖', () => {
    for (const b of BOSSES) {
      for (const minionId of Object.keys(b.minions)) expect(ENEMY_ART[minionId], minionId).toBeTypeOf('string');
    }
  });
  it.each(Object.entries(ENEMY_ART))('%s 是安全且格式正確的 SVG', (_id, svg) => {
    expect(svg.trim().startsWith('<svg')).toBe(true);
    expect(svg.trim().endsWith('</svg>')).toBe(true);
    expect(svg).toContain('viewBox="0 0 120 120"');
    expect(svg).not.toMatch(/<script|<foreignObject|<image|\son\w+\s*=|javascript:|url\(\s*['"]?https?:|href\s*=\s*['"]https?:/i);
  });
  it('每張圖都不一樣', () => {
    expect(new Set(Object.values(ENEMY_ART)).size).toBe(Object.keys(ENEMY_ART).length);
  });
});
