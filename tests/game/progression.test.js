import { describe, it, expect } from 'vitest';
import * as prog from '../../src/game/progression.js';
import { createNewSave } from '../../src/save/schema.js';
import { BOSS_BY_ID, BOSSES } from '../../src/data/bosses.js';
import { CHAPTER_LEVEL_CAPS, LOSS_XP_RATIO, STAR_SKILL_POINTS } from '../../src/data/progression.js';

const starters = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];
const golem = BOSS_BY_ID['stone-golem'];
const chief = BOSS_BY_ID['goblin-chief'];
const win = (bossId) => ({ bossId, outcome: 'win', duration: 100, heroesDowned: 0, partyIds: starters, log: {} });
const lose = (bossId) => ({ ...win(bossId), outcome: 'lose' });
const apply = (save, boss, result, stars = [true, false, false]) => prog.applyBattleResult(save, boss, result, stars, 1000);

describe('applyBattleResult', () => {
  it('首次通關:解鎖英雄與功能、給技能點、記星數、重設連敗', () => {
    const start = { ...createNewSave(0) };
    start.bosses = { ...start.bosses, 'stone-golem': { ...start.bosses['stone-golem'], lossStreak: 4 } };
    const { save, summary } = apply(start, golem, win('stone-golem'), [true, true, false]);
    expect(summary).toMatchObject({ firstClear: true, newStarCount: 2, unlockedHeroes: ['forest-guardian'], unlockedFeatures: ['skillUpgrade'] });
    expect(summary.skillPointsGained).toBe(golem.rewards.skillPoints + 2 * STAR_SKILL_POINTS);
    expect(save.heroes['forest-guardian'].unlocked).toBe(true);
    expect(save.features.skillUpgrade).toBe(true);
    expect(save.bosses['stone-golem']).toMatchObject({ cleared: true, stars: [true, true, false], lossStreak: 0, attempts: 1 });
    expect(save.lastParty).toEqual(starters);
    expect(save.dirtySinceExport).toBe(true);
    expect(save.updatedAt).toBe(1000);
  });
  it('重打:只有新拿到的星給技能點,不重複解鎖', () => {
    const first = apply(createNewSave(0), golem, win('stone-golem'), [true, false, false]).save;
    const { save, summary } = apply(first, golem, win('stone-golem'), [true, false, true]);
    expect(summary).toMatchObject({ firstClear: false, newStarCount: 1, skillPointsGained: STAR_SKILL_POINTS, unlockedHeroes: [] });
    expect(save.bosses['stone-golem'].stars).toEqual([true, false, true]);
  });
  it('輸了拿部分經驗、連敗加一、不通關', () => {
    const { save, summary } = apply(createNewSave(0), golem, lose('stone-golem'), [false, false, false]);
    expect(summary.xpGained).toBe(Math.floor(golem.rewards.xp * LOSS_XP_RATIO));
    expect(save.bosses['stone-golem']).toMatchObject({ cleared: false, lossStreak: 1, attempts: 1 });
  });
  it('經驗足夠時連升多級', () => {
    const rich = { ...golem, rewards: { ...golem.rewards, xp: prog.xpToNext(1) + prog.xpToNext(2) + 5 } };
    const { save, summary } = apply(createNewSave(0), rich, win('stone-golem'));
    expect(save.teamLevel).toBe(3);
    expect(save.xp).toBe(5);
    expect(summary.levelsGained).toBe(2);
  });
  it('達到章節等級上限後不再升級', () => {
    const capped = { ...createNewSave(0), teamLevel: CHAPTER_LEVEL_CAPS[0], xp: 0 };
    const huge = { ...golem, rewards: { ...golem.rewards, xp: 999999 } };
    const { save } = apply(capped, huge, win('stone-golem'));
    expect(save.teamLevel).toBe(CHAPTER_LEVEL_CAPS[0]);
    expect(save.xp).toBe(prog.xpToNext(CHAPTER_LEVEL_CAPS[0]) - 1);
  });
  it('打贏章節王後等級上限提高', () => {
    const before = createNewSave(0);
    expect(prog.levelCap(before)).toBe(CHAPTER_LEVEL_CAPS[0]);
    const { save, summary } = apply(before, chief, win('goblin-chief'));
    expect(prog.levelCap(save)).toBe(CHAPTER_LEVEL_CAPS[1]);
    expect(summary.levelCapLifted).toBe(true);
  });
  it('打贏四個章節王後等級上限是 50,打贏五個是 60,打贏六個是 70', () => {
    const chapterBosses = BOSSES.filter((b) => b.chapterBoss);
    const cleared = (list) => Object.fromEntries(list.map((b) => [b.id, { cleared: true }]));
    expect(prog.levelCap({ ...createNewSave(0), bosses: cleared(chapterBosses.slice(0, 4)) })).toBe(50);
    expect(prog.levelCap({ ...createNewSave(0), bosses: cleared(chapterBosses.slice(0, 5)) })).toBe(60);
    expect(prog.levelCap({ ...createNewSave(0), bosses: cleared(chapterBosses) })).toBe(70);
  });
  it('不修改傳入的存檔', () => {
    const start = createNewSave(0); const copy = structuredClone(start);
    apply(start, golem, win('stone-golem'));
    expect(start).toEqual(copy);
  });
});

describe('關卡解鎖與輔助', () => {
  it('第一隻一律開放,其餘要打贏前一隻', () => {
    const s0 = createNewSave(0);
    expect(prog.isBossUnlocked(s0, 'stone-golem')).toBe(true);
    expect(prog.isBossUnlocked(s0, 'spore-king')).toBe(false);
    expect(prog.isBossUnlocked(apply(s0, golem, win('stone-golem')).save, 'spore-king')).toBe(true);
    expect(prog.isBossUnlocked(s0, 'nobody')).toBe(false);
  });
  it('連輸 3 場開放輔助;鼓舞依連敗疊到 3 層', () => {
    expect([2, 3].map(prog.assistsOffered)).toEqual([false, true]);
    expect([0, 2, 3, 4, 5, 9].map(prog.inspireStacksFor)).toEqual([0, 0, 1, 2, 3, 3]);
  });
});

describe('upgradeSkill', () => {
  const ready = () => ({ ...createNewSave(0), skillPoints: 3, features: { skillUpgrade: true } });
  it('扣點並升一級', () => {
    const r = prog.upgradeSkill(ready(), 'shield-knight', 0);
    expect(r.ok).toBe(true);
    expect(r.save.heroes['shield-knight'].skillLevels).toEqual([2, 1]);
    expect(r.save.skillPoints).toBe(2);
    expect(r.save.dirtySinceExport).toBe(true);
  });
  it.each([
    ['locked', (s) => ({ ...s, features: { skillUpgrade: false } }), 'shield-knight', 0],
    ['locked', (s) => s, 'frost-queen', 0],
    ['points', (s) => ({ ...s, skillPoints: 0 }), 'shield-knight', 0],
    ['unknown', (s) => s, 'nobody', 0],
    ['unknown', (s) => s, 'shield-knight', 2],
  ])('%s', (reason, tweak, heroId, idx) => {
    expect(prog.upgradeSkill(tweak(ready()), heroId, idx)).toEqual({ ok: false, reason });
  });
  it('已滿級回報 maxLevel', () => {
    const s = ready();
    const maxed = { ...s, skillPoints: 9, heroes: { ...s.heroes, 'shield-knight': { unlocked: true, skillLevels: [3, 1] } } };
    expect(prog.upgradeSkill(maxed, 'shield-knight', 0)).toEqual({ ok: false, reason: 'maxLevel' });
  });
});

describe('陣形解鎖', () => {
  const withRewards = (unlockFormations) => ({ ...golem, rewards: { ...golem.rewards, unlockFormations } });
  it('formationsUnlocked 依 unlockedFormations 是否為空', () => {
    expect(prog.formationsUnlocked(createNewSave(0))).toBe(false);
    expect(prog.formationsUnlocked({ ...createNewSave(0), unlockedFormations: ['assault'] })).toBe(true);
    expect(prog.formationsUnlocked(null)).toBe(false);
  });
  it('首次通關加入陣形,且摘要標示第一次解鎖', () => {
    const { save, summary } = apply(createNewSave(0), withRewards(['assault', 'renewal']), win('stone-golem'));
    expect(save.unlockedFormations).toEqual(['assault', 'renewal']);
    expect(summary.unlocks.formations).toEqual(['assault', 'renewal']);
    expect(summary.firstFormationUnlock).toBe(true);
  });
  it('已有陣形時只加新的,不重複,也不算第一次', () => {
    const start = { ...createNewSave(0), unlockedFormations: ['assault'] };
    const { save, summary } = apply(start, withRewards(['assault', 'renewal']), win('stone-golem'));
    expect(save.unlockedFormations).toEqual(['assault', 'renewal']);
    expect(summary.unlocks.formations).toEqual(['renewal']);
    expect(summary.firstFormationUnlock).toBe(false);
  });
  it('重複通關或失敗都不再解鎖', () => {
    const boss = withRewards(['assault']);
    const first = apply(createNewSave(0), boss, win('stone-golem')).save;
    expect(apply(first, boss, win('stone-golem')).summary.unlocks.formations).toEqual([]);
    const lost = apply(createNewSave(0), boss, lose('stone-golem'));
    expect(lost.save.unlockedFormations).toEqual([]);
    expect(lost.summary.unlocks.formations).toEqual([]);
  });
  it('沒有 unlockFormations 的魔王不影響存檔', () => {
    const { save, summary } = apply(createNewSave(0), golem, win('stone-golem'));
    expect(save.unlockedFormations).toEqual([]);
    expect(summary.unlocks.formations).toEqual([]);
  });
});

describe('首通解鎖守護連攜', async () => {
  const { beforeEach, afterEach } = await import('vitest');
  const { FIXTURE_COMBO_ID, installFixtureCombo, grantFixtureComboFrom } = await import('../combo-fixture.js');
  const { comboUnlockLines } = await import('../../src/ui/view-models.js');
  let undo;
  beforeEach(() => {
    const remove = installFixtureCombo();
    const restore = grantFixtureComboFrom('stone-golem');
    undo = () => { restore(); remove(); };
  });
  afterEach(() => undo());

  it('第一次打贏時解鎖並列在 summary,之後不再重複', () => {
    const first = apply(createNewSave(1), golem, win('stone-golem'));
    expect(first.save.unlockedCombos).toEqual([FIXTURE_COMBO_ID]);
    expect(first.summary.unlocks.combos).toEqual([FIXTURE_COMBO_ID]);
    expect(comboUnlockLines(first.summary)).toEqual(['新的守護連攜:測試聖壁']);
    const again = apply(first.save, golem, win('stone-golem'));
    expect(again.save.unlockedCombos).toEqual([FIXTURE_COMBO_ID]);
    expect(again.summary.unlocks.combos).toEqual([]);
    expect(comboUnlockLines(again.summary)).toEqual([]);
  });
  it('輸了不解鎖', () => {
    const lost = apply(createNewSave(1), golem, lose('stone-golem'));
    expect(lost.save.unlockedCombos).toEqual([]);
  });
});
