import { describe, it, expect } from 'vitest';
import { createStorage } from '../../src/save/storage.js';
import { importCode } from '../../src/save/code.js';
import { createNewSave, sanitizeSave } from '../../src/save/schema.js';
import { xpToNext } from '../../src/game/progression.js';

const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const fnv = (text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, '0');
};
const codeOf = (payload) => `VPBR1.${payload}.${fnv(payload)}`;

describe('storage 防呆', () => {
  it('讀取 globalThis.localStorage 本身會丟例外時不外洩', () => {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('denied'); } });
    expect(createStorage().available).toBe(false);
    delete globalThis.localStorage;
  });
  it('沒有 localStorage 時 available 為 false', () => {
    expect(createStorage().available).toBe(false);
  });
  it('探測寫入失敗時 available 為 false', () => {
    const backend = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    expect(createStorage(backend).available).toBe(false);
  });
  it('探測成功但讀取丟例外時回報 empty', () => {
    const backend = { getItem: () => { throw new Error('denied'); }, setItem: () => {}, removeItem: () => {} };
    const store = createStorage(backend);
    expect(store.available).toBe(true);
    expect(store.loadSlot(1)).toEqual({ status: 'empty' });
    expect(store.saveSlot(1, createNewSave(1))).toEqual({ ok: true });
  });
  it('寫入與刪除丟例外時回報失敗', () => {
    let probing = true;
    const backend = {
      getItem: () => null,
      setItem: () => { if (!probing) throw new Error('quota'); },
      removeItem: () => { if (!probing) throw new Error('denied'); },
    };
    const store = createStorage(backend);
    probing = false;
    expect(store.saveSlot(1, createNewSave(1))).toEqual({ ok: false });
    expect(store.deleteSlot(1)).toEqual({ ok: false });
  });
  it('不合法的存檔位不能刪除', () => {
    expect(createStorage({ getItem: () => null, setItem: () => {}, removeItem: () => {} }).deleteSlot(9)).toEqual({ ok: false });
  });
});

describe('importCode 防呆', () => {
  it('非 UTF-8 的位元組回報 format', () => {
    expect(importCode(codeOf(b64url([0xff, 0xfe, 0xfd])), 1)).toEqual({ ok: false, reason: 'format' });
  });
  it('payload 不是 base64 時回報 format', () => {
    expect(importCode(codeOf('a'), 1)).toEqual({ ok: false, reason: 'format' });
  });
  it('JSON 解不開時回報 format', () => {
    expect(importCode(codeOf(b64url([...new TextEncoder().encode('{oops')])), 1)).toEqual({ ok: false, reason: 'format' });
  });
  it('版本太新與內容無法使用各有對應原因', () => {
    const enc = (obj) => codeOf(b64url([...new TextEncoder().encode(JSON.stringify(obj))]));
    expect(importCode(enc({ version: 99 }), 1)).toEqual({ ok: false, reason: 'version' });
    expect(importCode(enc([1, 2]), 1)).toEqual({ ok: false, reason: 'invalid' });
  });
  it('錯誤結果不含使用者輸入的文字', () => {
    expect(JSON.stringify(importCode('<script>x</script>', 1))).not.toContain('script');
  });
});

describe('sanitizeSave 補充', () => {
  it('lastParty 重複的英雄清為 null,合法隊伍保留', () => {
    const ok = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger'];
    expect(sanitizeSave({ ...createNewSave(1), lastParty: [...ok, ok[0]] }, 5).save.lastParty).toBeNull();
    const allIds = Object.keys(createNewSave(1).heroes);
    expect(sanitizeSave({ ...createNewSave(1), lastParty: allIds.slice(0, 5) }, 5).save.lastParty).toEqual(allIds.slice(0, 5));
  });
  it('速度 1.5、features、時間欄位合法時保留', () => {
    const raw = { ...createNewSave(1), settings: { speed: 1.5, autoCast: true }, features: { skillUpgrade: true }, lastExportAt: 7 };
    const { save } = sanitizeSave(raw, 5);
    expect(save.settings).toEqual({ speed: 1.5, autoCast: true, sound: 2, music: 2, strongFx: 'auto' });
    expect(save.features.skillUpgrade).toBe(true);
    expect(save.lastExportAt).toBe(7);
  });
  it('xp 被夾在該等級升級所需以內,結果不與輸入共用參考', () => {
    const raw = { ...createNewSave(1), xp: 1e9 };
    const { save } = sanitizeSave(raw, 5);
    expect(save.xp).toBe(xpToNext(save.teamLevel) - 1);
    expect(save.heroes).not.toBe(raw.heroes);
  });
});
