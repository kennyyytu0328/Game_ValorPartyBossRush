import { describe, it, expect } from 'vitest';
import { exportCode, importCode, shouldRemindBackup, MAX_CODE_LENGTH, IMPORT_ERROR_TEXT } from '../../src/save/code.js';
import { createNewSave } from '../../src/save/schema.js';
import { BACKUP_REMIND_MS, CHAPTER_LEVEL_CAPS } from '../../src/data/progression.js';

const save = () => ({ ...createNewSave(1), teamLevel: 7, skillPoints: 4 });

describe('存檔碼', () => {
  it('匯出再匯入得到同樣的存檔', () => {
    const code = exportCode(save());
    expect(code.startsWith('VPBR1.')).toBe(true);
    expect(code).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(importCode(code, 1)).toEqual({ ok: true, save: save() });
  });
  it('音效與強烈特效設定跟著存檔碼走', () => {
    const custom = { ...save(), settings: { speed: 1, autoCast: false, sound: 0, music: 1, strongFx: 'off' } };
    expect(importCode(exportCode(custom), 1).save.settings).toEqual(custom.settings);
  });
  it('頭尾的空白與換行不影響', () => { expect(importCode(`  \n${exportCode(save())}\n `, 1).ok).toBe(true); });
  it('改掉一個字會被 checksum 擋下', () => {
    const code = exportCode(save());
    const i = 10; const swapped = code[i] === 'A' ? 'B' : 'A';
    expect(importCode(code.slice(0, i) + swapped + code.slice(i + 1), 1)).toEqual({ ok: false, reason: 'checksum' });
  });
  it.each([[''], ['hello'], ['VPBR1.abc'], ['XXXX1.abc.def'], ['<script>alert(1)</script>'], [null], [12345]])('%j 回報 format', (text) => {
    expect(importCode(text, 1)).toEqual({ ok: false, reason: 'format' });
  });
  it('超長的內容回報 tooLong', () => {
    expect(importCode('A'.repeat(MAX_CODE_LENGTH + 1), 1)).toEqual({ ok: false, reason: 'tooLong' });
  });
  it('匯入的內容會經過 sanitize', () => {
    const cheat = exportCode({ ...save(), teamLevel: 99999, skillPoints: 1e9 });
    const { save: loaded } = importCode(cheat, 1);
    expect(loaded.teamLevel).toBeLessThanOrEqual(CHAPTER_LEVEL_CAPS.at(-1));
    expect(loaded.skillPoints).toBe(999);
  });
  it('每種失敗原因都有對應的中文訊息', () => {
    for (const reason of ['format', 'checksum', 'version', 'invalid', 'tooLong']) expect(IMPORT_ERROR_TEXT[reason].length).toBeGreaterThan(0);
  });
});

describe('shouldRemindBackup', () => {
  const base = { ...createNewSave(0), dirtySinceExport: true };
  it('進度有變且超過 7 天沒匯出才提醒', () => {
    expect(shouldRemindBackup(base, BACKUP_REMIND_MS + 1)).toBe(true);
    expect(shouldRemindBackup(base, BACKUP_REMIND_MS)).toBe(false);
    expect(shouldRemindBackup({ ...base, dirtySinceExport: false }, BACKUP_REMIND_MS * 5)).toBe(false);
    expect(shouldRemindBackup({ ...base, lastExportAt: BACKUP_REMIND_MS }, BACKUP_REMIND_MS + 5)).toBe(false);
  });
});
