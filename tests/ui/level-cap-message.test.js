import { describe, it, expect } from 'vitest';
import { BOSSES } from '../../src/data/bosses.js';
import { levelCapMessage } from '../../src/ui/view-models.js';
import { createNewSave } from '../../src/save/schema.js';
import { levelCap } from '../../src/game/progression.js';

const withBoss = (cleared, level) => {
  const save = createNewSave(0);
  const bosses = { ...save.bosses };
  for (const b of BOSSES) {
    if (b.chapterBoss) bosses[b.id] = { ...bosses[b.id], cleared };
  }
  return { ...save, teamLevel: level ?? save.teamLevel, bosses };
};

describe('levelCapMessage', () => {
  it('is null below the cap', () => { expect(levelCapMessage(withBoss(false, 3))).toBeNull(); });
  it('says defeating the chapter boss lifts the cap while it is not cleared', () => {
    const save = withBoss(false, 1);
    expect(levelCapMessage({ ...save, teamLevel: levelCap(save) })).toBe('打贏本章魔王可以繼續升級');
  });
  it('says the level is at its highest once the chapter boss is cleared', () => {
    const save = withBoss(true, 1);
    expect(levelCapMessage({ ...save, teamLevel: levelCap(save) })).toBe('已經是目前的最高等級');
  });
  it('chapter 5: the cap of 50 is lifted by 5-3 to 60, which 6-3 can lift again', () => {
    const chapterBosses = BOSSES.filter((b) => b.chapterBoss);
    const clearedBosses = (list) => ({ ...createNewSave(0).bosses, ...Object.fromEntries(list.map((b) => [b.id, { cleared: true }])) });
    const before = { ...createNewSave(0), bosses: clearedBosses(chapterBosses.slice(0, 4)) };
    expect(levelCap(before)).toBe(50);
    expect(levelCapMessage({ ...before, teamLevel: 50 })).toBe('打贏本章魔王可以繼續升級');
    const after = { ...createNewSave(0), bosses: clearedBosses(chapterBosses.slice(0, 5)) };
    expect(levelCap(after)).toBe(60);
    expect(levelCapMessage({ ...after, teamLevel: 60 })).toBe('打贏本章魔王可以繼續升級');
  });
  it('chapter 6: the cap of 60 can still be lifted by 6-3, then 70 is the highest', () => {
    const chapterBosses = BOSSES.filter((b) => b.chapterBoss);
    const clearedBosses = (list) => ({ ...createNewSave(0).bosses, ...Object.fromEntries(list.map((b) => [b.id, { cleared: true }])) });
    const before = { ...createNewSave(0), bosses: clearedBosses(chapterBosses.slice(0, 5)) };
    expect(levelCap(before)).toBe(60);
    expect(levelCapMessage({ ...before, teamLevel: 60 })).toBe('打贏本章魔王可以繼續升級');
  });
  it('chapter 7: the cap of 70 can still be lifted by 7-3, then 80 is the highest', () => {
    const chapterBosses = BOSSES.filter((b) => b.chapterBoss);
    const clearedBosses = (list) => ({ ...createNewSave(0).bosses, ...Object.fromEntries(list.map((b) => [b.id, { cleared: true }])) });
    const before = { ...createNewSave(0), bosses: clearedBosses(chapterBosses.slice(0, 6)) };
    expect(levelCap(before)).toBe(70);
    expect(levelCapMessage({ ...before, teamLevel: 70 })).toBe('打贏本章魔王可以繼續升級');
    const after = { ...createNewSave(0), bosses: clearedBosses(chapterBosses) };
    expect(levelCap(after)).toBe(80);
    expect(levelCapMessage({ ...after, teamLevel: 80 })).toBe('已經是目前的最高等級');
  });
});
