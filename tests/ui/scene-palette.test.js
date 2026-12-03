import { describe, it, expect } from 'vitest';
import { CHAPTER_CATALOG } from '../../src/data/chapters.js';
import { ROLES } from '../../src/data/vocab.js';
import { chapterScene, mixHex, roleBackdrop, HUB_SCENE, ROLE_HEX } from '../../src/ui/3d/palette.js';

const MAX_BACKDROP_CHANNEL = 0x60;
const channels = (hex) => [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];

describe('3D 場景配色', () => {
  it('mixHex 在兩端回傳原色,中間逐色階混合', () => {
    expect(mixHex(0x102030, 0xf0e0d0, 0)).toBe(0x102030);
    expect(mixHex(0x102030, 0xf0e0d0, 1)).toBe(0xf0e0d0);
    expect(mixHex(0x000000, 0xffffff, 0.5)).toBe(0x808080);
  });

  it('每一章的場景底色都不同,也和大廳不同', () => {
    const skies = CHAPTER_CATALOG.map((c) => chapterScene(c.id).sky);
    expect(new Set([...skies, HUB_SCENE.sky]).size).toBe(CHAPTER_CATALOG.length + 1);
  });

  it('沒有對應章節時退回大廳配色', () => {
    expect(chapterScene(99)).toBe(HUB_SCENE);
    expect(chapterScene(undefined)).toBe(HUB_SCENE);
  });

  it.each(CHAPTER_CATALOG.map((c) => c.id))('第 %i 章的底色夠暗,模型才看得清楚', (id) => {
    const scene = chapterScene(id);
    for (const hex of [scene.sky, scene.stage]) {
      for (const c of channels(hex)) expect(c).toBeLessThanOrEqual(MAX_BACKDROP_CHANNEL);
    }
  });

  it('每個職業都有自己的展示台底色', () => {
    const backdrops = ROLES.map((role) => roleBackdrop(role).sky);
    expect(new Set(backdrops).size).toBe(ROLES.length);
    for (const role of ROLES) expect(ROLE_HEX[role]).toBeTypeOf('number');
  });

  it('不認得的職業退回大廳配色', () => {
    expect(roleBackdrop('nope')).toBe(HUB_SCENE);
  });
});
