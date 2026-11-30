import { describe, it, expect } from 'vitest';
import { createStorage, SLOT_COUNT } from '../../src/save/storage.js';
import { createNewSave } from '../../src/save/schema.js';

const memory = (initial = {}) => {
  const data = { ...initial };
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; } };
};
const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => { throw new Error('denied'); } };

describe('createStorage', () => {
  it('共 3 個存檔位;空的回報 empty', () => {
    expect(SLOT_COUNT).toBe(3);
    expect(createStorage(memory()).loadSlot(1)).toEqual({ status: 'empty' });
  });
  it('存了再讀得到同樣的內容,各存檔位互不影響', () => {
    const store = createStorage(memory());
    const save = { ...createNewSave(1), teamLevel: 3 };
    expect(store.saveSlot(2, save)).toEqual({ ok: true });
    expect(store.loadSlot(2)).toEqual({ status: 'ok', save });
    expect(store.loadSlot(1)).toEqual({ status: 'empty' });
  });
  it.each([['不是 JSON', '{oops'], ['JSON 但不是存檔', '"hello"'], ['版本太新', JSON.stringify({ version: 99 })]])('%s 回報 corrupt', (_l, text) => {
    const store = createStorage(memory({ 'vpbr.save.1': text, 'vpbr.save.2': JSON.stringify(createNewSave(1)) }));
    expect(store.loadSlot(1)).toEqual({ status: 'corrupt' });
    expect(store.loadSlot(2).status).toBe('ok');
  });
  it('刪除後回到 empty', () => {
    const store = createStorage(memory());
    store.saveSlot(1, createNewSave(1));
    expect(store.deleteSlot(1)).toEqual({ ok: true });
    expect(store.loadSlot(1)).toEqual({ status: 'empty' });
  });
  it.each([0, 4, 1.5, '1', null])('存檔位 %j 不合法時不讀不寫', (n) => {
    const backend = memory();
    const store = createStorage(backend);
    expect(store.saveSlot(n, createNewSave(1))).toEqual({ ok: false });
    expect(store.loadSlot(n)).toEqual({ status: 'empty' });
    expect(Object.keys(backend.data)).toHaveLength(0);
  });
  it('儲存空間不能用時不丟例外,回報失敗', () => {
    const store = createStorage(broken);
    expect(store.saveSlot(1, createNewSave(1))).toEqual({ ok: false });
    expect(store.loadSlot(1)).toEqual({ status: 'empty' });
    expect(store.deleteSlot(1)).toEqual({ ok: false });
    expect(createStorage(null).available).toBe(false);
    expect(createStorage(memory()).available).toBe(true);
  });
});
