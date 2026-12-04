import { describe, it, expect } from 'vitest';
import { BOSSES, BOSS_BY_ID } from '../../src/data/bosses.js';
import { HEROES } from '../../src/data/heroes.js';
import { validateBoss } from '../../src/data/validate.js';
import * as P from '../../src/data/progression.js';

const heroIds = HEROES.map((h) => h.id);
const valid = () => structuredClone(BOSSES[2]);

describe('BOSSES', () => {
  it('九隻王依 1-1..3-3 排列,每章最後一隻是章節王', () => {
    expect(BOSSES.map((b) => b.stage)).toEqual(['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '3-1', '3-2', '3-3']);
    expect(BOSSES.map((b) => b.chapterBoss)).toEqual([false, false, true, false, false, true, false, false, true]);
    expect(Object.keys(BOSS_BY_ID)).toHaveLength(9);
  });
  it('每一隻都通過資料檢查', () => {
    for (const boss of BOSSES) expect(validateBoss(boss, heroIds), boss.id).toEqual([]);
  });
  it('第一章解鎖森林守護者與寒冰女皇,且在 1-1、1-2', () => {
    expect(BOSS_BY_ID['stone-golem'].rewards.unlockHero).toBe('forest-guardian');
    expect(BOSS_BY_ID['spore-king'].rewards.unlockHero).toBe('frost-queen');
  });
  it('每個必備應對,起始英雄中至少有一招能提供', () => {
    const starterResponds = new Set(
      HEROES.filter((h) => h.starter).flatMap((h) => h.skills.flatMap((s) => s.responds)));
    for (const boss of BOSSES) for (const cls of boss.info.required) expect(starterResponds.has(cls)).toBe(true);
  });
});

describe('validateBoss', () => {
  it.each([
    ['讀條招式的 castTime 不在 2.5–3', (b) => { b.abilities[1].castTime = 1; }],
    ['有讀條卻沒有 hint', (b) => { b.abilities[1].hint = ''; }],
    ['summon 指向不存在的小怪', (b) => { b.abilities[0].effects[0].unitId = 'dragon'; }],
    ['unlockHero 不存在', (b) => { b.rewards.unlockHero = 'nobody'; }],
    ['star3 指向不存在的招式', (b) => { b.star3.abilityId = 'nope'; }],
    ['hpBelow 門檻不在 0..1', (b) => { b.abilities[0].trigger.thresholds = [1.5]; }],
    ['responds 不認得', (b) => { b.abilities[1].responds = ['pray']; }],
    ['target 不認得', (b) => { b.abilities[1].target = 'everyone'; }],
  ])('%s 時回報錯誤', (_label, mutate) => {
    const boss = valid(); mutate(boss);
    expect(validateBoss(boss, heroIds)).not.toEqual([]);
  });
});

describe('validateBoss 的第四章詞彙', () => {
  it('接受 noStatusExpired(kind: seal) 與 topAtkNonCleanser', () => {
    const boss = valid();
    boss.star3 = { type: 'noStatusExpired', kind: 'seal', label: '封印從未自然解除' };
    boss.abilities[1].target = 'topAtkNonCleanser';
    expect(validateBoss(boss, heroIds)).toEqual([]);
  });
  it('noStatusExpired 的 kind 不認得時回報錯誤', () => {
    const boss = valid();
    boss.star3 = { type: 'noStatusExpired', kind: 'nope', label: '封印從未自然解除' };
    expect(validateBoss(boss, heroIds)).not.toEqual([]);
  });
});

describe('progression 常數', () => {
  it('等級上限遞增、輸的經驗比例介於 0 與 1', () => {
    expect(P.CHAPTER_LEVEL_CAPS).toEqual([...P.CHAPTER_LEVEL_CAPS].sort((a, b) => a - b));
    expect(P.LOSS_XP_RATIO).toBeGreaterThan(0);
    expect(P.LOSS_XP_RATIO).toBeLessThan(1);
    expect(P.ASSIST_LOSS_STREAK).toBe(3);
    expect(P.INSPIRE_MAX_STACKS).toBe(3);
  });
});
