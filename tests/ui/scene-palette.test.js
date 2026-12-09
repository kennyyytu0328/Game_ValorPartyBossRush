import { describe, it, expect } from 'vitest';
import { CHAPTER_CATALOG } from '../../src/data/chapters.js';
import { ROLES } from '../../src/data/vocab.js';
import { chapterScene, mixHex, roleBackdrop, luminanceOf, HUB_SCENE, ROLE_HEX } from '../../src/ui/3d/palette.js';

const MAX_BACKDROP_CHANNEL = 0x60;
const BRIGHT_CHAPTERS = [1, 3, 5];
const DARK_CHAPTERS = [2, 4];
const SKY_LUMINANCE = [0.18, 0.55];
const STAGE_LUMINANCE = [0.08, 0.4];
const MIN_SKY_STAGE_GAP = 0.1;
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

  it('沒有對應章節時直接報錯,不退回大廳配色', () => {
    expect(() => chapterScene(99)).toThrow('missing appearance');
    expect(() => chapterScene(undefined)).toThrow('missing appearance');
  });

  it('第 1、3、5 章是亮場景,第 2、4 章與大廳是暗場景', () => {
    for (const id of BRIGHT_CHAPTERS) expect(chapterScene(id).tone).toBe('bright');
    for (const id of DARK_CHAPTERS) expect(chapterScene(id).tone).toBe('dark');
    expect(HUB_SCENE.tone).toBe('dark');
  });

  it.each(DARK_CHAPTERS)('第 %i 章的底色夠暗,模型才看得清楚', (id) => {
    const scene = chapterScene(id);
    for (const hex of [scene.sky, scene.stage]) {
      for (const c of channels(hex)) expect(c).toBeLessThanOrEqual(MAX_BACKDROP_CHANNEL);
    }
  });

  it.each(BRIGHT_CHAPTERS)('第 %i 章的天空與展示台明度各在範圍內且拉開差距', (id) => {
    const { sky, stage } = chapterScene(id);
    const skyLum = luminanceOf(sky);
    const stageLum = luminanceOf(stage);
    expect(skyLum).toBeGreaterThanOrEqual(SKY_LUMINANCE[0]);
    expect(skyLum).toBeLessThanOrEqual(SKY_LUMINANCE[1]);
    expect(stageLum).toBeGreaterThanOrEqual(STAGE_LUMINANCE[0]);
    expect(stageLum).toBeLessThanOrEqual(STAGE_LUMINANCE[1]);
    expect(Math.abs(skyLum - stageLum)).toBeGreaterThanOrEqual(MIN_SKY_STAGE_GAP);
  });

  it('每個職業都有自己的展示台底色', () => {
    const backdrops = ROLES.map((role) => roleBackdrop(role).sky);
    expect(new Set(backdrops).size).toBe(ROLES.length);
    for (const role of ROLES) expect(ROLE_HEX[role]).toBeTypeOf('number');
  });

  it('不認得的職業直接報錯,不退回大廳配色', () => {
    expect(() => roleBackdrop('nope')).toThrow('missing appearance');
  });
});
