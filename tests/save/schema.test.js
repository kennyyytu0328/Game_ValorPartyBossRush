import { describe, it, expect } from 'vitest';
import { createNewSave, sanitizeSave, SAVE_VERSION } from '../../src/save/schema.js';
import { isHardUnlocked } from '../../src/game/progression.js';
import { mapNodes } from '../../src/ui/view-models.js';
import { CHAPTER_LEVEL_CAPS } from '../../src/data/progression.js';

const fresh = () => createNewSave(100);
const clean = (raw) => sanitizeSave(raw, 500);
const HARD_DEFAULT = { cleared: false, stars: [false, false, false], attempts: 0 };

describe('sanitizeSave', () => {
  it('合格的存檔原樣通過', () => { expect(clean(fresh())).toEqual({ ok: true, save: fresh() }); });
  it.each([[null], [undefined], [42], ['text'], [[]], [{}], [{ version: 'one' }]])('%j 不合格', (raw) => {
    expect(clean(raw)).toEqual({ ok: false, reason: 'invalid' });
  });
  it('版本比目前新時拒絕', () => {
    expect(clean({ ...fresh(), version: SAVE_VERSION + 1 })).toEqual({ ok: false, reason: 'version' });
  });
  it('缺少的欄位補預設值', () => {
    const { save } = clean({ version: 1, teamLevel: 4 });
    expect(save.teamLevel).toBe(4);
    expect(save.heroes['shield-knight']).toEqual({ unlocked: true, skillLevels: [1, 1], useVariant: false });
    expect(save.bosses['stone-golem'].stars).toEqual([false, false, false]);
    expect(save.settings).toEqual({ speed: 1, autoCast: false, sound: 2, music: 2, strongFx: 'auto' });
  });
  it('第四章之前的舊存檔可讀,新英雄鎖住、新魔王未通關', () => {
    const old = fresh();
    const newHeroes = ['moon-mystic', 'curse-breaker', 'void-walker'];
    const newBosses = ['abyss-gargoyle', 'abyss-assassin', 'void-mage'];
    for (const id of newHeroes) delete old.heroes[id];
    for (const id of newBosses) delete old.bosses[id];
    old.bosses['stone-golem'] = { ...old.bosses['stone-golem'], cleared: true };
    const { ok, save } = clean(old);
    expect(ok).toBe(true);
    for (const id of newHeroes) expect(save.heroes[id].unlocked).toBe(false);
    for (const id of newBosses) expect(save.bosses[id].cleared).toBe(false);
    expect(save.heroes['shield-knight'].unlocked).toBe(true);
    expect(save.bosses['stone-golem'].cleared).toBe(true);
  });
  it('數值被夾回合理範圍', () => {
    const raw = { ...fresh(), teamLevel: 9999, xp: -5, skillPoints: 1e9 };
    raw.heroes = { ...raw.heroes, 'shield-knight': { unlocked: true, skillLevels: [99, 0] } };
    const { save } = clean(raw);
    expect(save.teamLevel).toBe(Math.max(...CHAPTER_LEVEL_CAPS));
    expect(save.xp).toBe(0);
    expect(save.skillPoints).toBe(999);
    expect(save.heroes['shield-knight'].skillLevels).toEqual([3, 1]);
  });
  it('型別不對的欄位用預設值', () => {
    const raw = { ...fresh(), teamLevel: '5', skillPoints: NaN, settings: { speed: 3, autoCast: 'yes' }, lastParty: 'abc', createdAt: 'x' };
    const { save } = clean(raw);
    expect(save.teamLevel).toBe(1);
    expect(save.skillPoints).toBe(0);
    expect(save.settings).toEqual({ speed: 1, autoCast: false, sound: 2, music: 2, strongFx: 'auto' });
    expect(save.lastParty).toBeNull();
    expect(save.createdAt).toBe(500);
  });
  it('音效與強烈特效:合格的值保留,不合格的值用預設', () => {
    const keep = clean({ ...fresh(), settings: { speed: 1.5, autoCast: true, sound: 0, strongFx: 'off' } }).save;
    expect(keep.settings).toEqual({ speed: 1.5, autoCast: true, sound: 0, music: 0, strongFx: 'off' });
    for (const sound of [7, -1, 1.5, '2', null]) {
      expect(clean({ ...fresh(), settings: { sound } }).save.settings.sound).toBe(2);
    }
    for (const strongFx of ['yes', true, 1, null]) {
      expect(clean({ ...fresh(), settings: { strongFx } }).save.settings.strongFx).toBe('auto');
    }
  });
  it('舊存檔沒有 music 時跟著 sound', () => {
    expect(clean({ ...fresh(), settings: { sound: 0 } }).save.settings.music).toBe(0);
    expect(clean({ ...fresh(), settings: { sound: 3 } }).save.settings.music).toBe(3);
    expect(clean({ ...fresh(), settings: { sound: 'x' } }).save.settings.music).toBe(2);
  });
  it('music 不合法時跟著 sound', () => {
    for (const music of [7, -1, 1.5, '2', null]) {
      expect(clean({ ...fresh(), settings: { sound: 1, music } }).save.settings.music).toBe(1);
    }
  });
  it('合法的 music 保留', () => {
    expect(clean({ ...fresh(), settings: { sound: 0, music: 3 } }).save.settings.music).toBe(3);
  });
  it('丟掉不認得的英雄與魔王,起始英雄一律解鎖', () => {
    const raw = fresh();
    raw.heroes = { ...raw.heroes, hacker: { unlocked: true, skillLevels: [3, 3] }, 'shield-knight': { unlocked: false, skillLevels: [1, 1] } };
    raw.bosses = { ...raw.bosses, 'secret-boss': { cleared: true, stars: [true, true, true], lossStreak: 0, attempts: 1 } };
    const { save } = clean(raw);
    expect(save.heroes.hacker).toBeUndefined();
    expect(save.bosses['secret-boss']).toBeUndefined();
    expect(save.heroes['shield-knight'].unlocked).toBe(true);
  });
  it('含不認得英雄的 lastParty 清為 null;stars 形狀不對時全為 false', () => {
    const raw = { ...fresh(), lastParty: ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'nobody'] };
    raw.bosses = { ...raw.bosses, 'stone-golem': { cleared: true, stars: [true, 'yes'], lossStreak: -3, attempts: 2.5 } };
    const { save } = clean(raw);
    expect(save.lastParty).toBeNull();
    expect(save.bosses['stone-golem']).toEqual({ cleared: true, stars: [false, false, false], lossStreak: 0, attempts: 0, hard: HARD_DEFAULT });
  });
  it('__proto__ 與 constructor 不會污染結果', () => {
    const raw = JSON.parse('{"version":1,"__proto__":{"polluted":true},"heroes":{"__proto__":{"unlocked":true},"constructor":{"unlocked":true}}}');
    const { ok, save } = clean(raw);
    expect(ok).toBe(true);
    expect(save.polluted).toBeUndefined();
    expect({}.polluted).toBeUndefined();
    expect(Object.hasOwn(save.heroes, 'constructor')).toBe(false);
    expect(Object.keys(save.heroes)).toHaveLength(21);
  });
});

describe('陣形存檔欄位', () => {
  const withForm = (extra) => clean({ ...fresh(), ...extra }).save;
  it('新存檔預設:未解鎖、均衡', () => {
    expect(fresh()).toMatchObject({ unlockedFormations: [], lastFormation: 'balanced' });
  });
  it('舊存檔(18 位英雄、12 隻魔王、沒有陣形欄位)可讀,陣形鎖住,新英雄鎖住', () => {
    const old = fresh();
    delete old.unlockedFormations; delete old.lastFormation;
    delete old.heroes['seraph-healer'];
    for (const id of ['temple-warden', 'storm-hawk-knight', 'fallen-angel']) delete old.bosses[id];
    const { save } = clean(old);
    expect(Object.keys(save.heroes)).toHaveLength(21);
    expect(Object.keys(save.bosses)).toHaveLength(21);
    expect(save.heroes['seraph-healer'].unlocked).toBe(false);
    expect(save.unlockedFormations).toEqual([]);
    expect(save.lastFormation).toBe('balanced');
  });
  it('保留已知陣形、去重、排除 balanced 與未知 id', () => {
    const save = withForm({ unlockedFormations: ['assault', 'assault', 'balanced', 'nope', 7, null, '__proto__', 'toString', 'renewal'] });
    expect(save.unlockedFormations).toEqual(['assault', 'renewal']);
  });
  it.each([[undefined], [null], ['assault'], [{ 0: 'assault' }], [42]])('unlockedFormations 為 %j 時退回空陣列', (bad) => {
    expect(withForm({ unlockedFormations: bad, lastFormation: 'renewal' })).toMatchObject({ unlockedFormations: [], lastFormation: 'balanced' });
  });
  it('lastFormation 已解鎖時保留', () => {
    expect(withForm({ unlockedFormations: ['renewal'], lastFormation: 'renewal' }).lastFormation).toBe('renewal');
  });
  it.each([['renewal', []], ['nope', ['renewal']], ['__proto__', ['renewal']], ['toString', ['renewal']], [5, ['renewal']], ['assault', ['renewal']]])(
    'lastFormation %j 搭配 %j 時退回 balanced', (last, unlocked) => {
      expect(withForm({ unlockedFormations: unlocked, lastFormation: last }).lastFormation).toBe('balanced');
    });
  it('lastFormation 為 balanced 一律通過', () => {
    expect(withForm({ lastFormation: 'balanced' }).lastFormation).toBe('balanced');
  });
});

describe('守護連攜存檔欄位與重新推導', async () => {
  const { beforeEach, afterEach } = await import('vitest');
  const { rederiveUnlocks } = await import('../../src/save/schema.js');
  const { FIXTURE_COMBO_ID, installFixtureCombo, grantFixtureComboFrom } = await import('../combo-fixture.js');
  let remove;
  beforeEach(() => { remove = installFixtureCombo(); });
  afterEach(() => remove());
  const cleared = (save, id) => ({ ...save, bosses: { ...save.bosses, [id]: { ...save.bosses[id], cleared: true } } });

  it('新存檔預設空陣列', () => { expect(fresh().unlockedCombos).toEqual([]); });
  it('亂掉的 unlockedCombos 清成空陣列', () => {
    for (const bad of ['x', 7, null, { a: 1 }]) expect(clean({ ...fresh(), unlockedCombos: bad }).save.unlockedCombos).toEqual([]);
  });
  it('丟掉未知 id、不需解鎖的 id,並去重', () => {
    const save = clean({ ...fresh(), unlockedCombos: [FIXTURE_COMBO_ID, FIXTURE_COMBO_ID, 'flame-meteor', 'nope', 3, '__proto__'] }).save;
    expect(save.unlockedCombos).toEqual([FIXTURE_COMBO_ID]);
  });
  it('通關過的王:缺少的連攜重新補回', () => {
    const restore = grantFixtureComboFrom('stone-golem');
    try {
      const old = cleared(fresh(), 'stone-golem');
      delete old.unlockedCombos;
      expect(clean(old).save.unlockedCombos).toEqual([FIXTURE_COMBO_ID]);
    } finally { restore(); }
  });
  it('通關石巨人但森林守護者沒解鎖:補回英雄與技能升級', () => {
    const old = cleared(fresh(), 'stone-golem');
    old.heroes['forest-guardian'] = { ...old.heroes['forest-guardian'], unlocked: false };
    old.features = { skillUpgrade: false };
    const { save } = clean(old);
    expect(save.heroes['forest-guardian'].unlocked).toBe(true);
    expect(save.features.skillUpgrade).toBe(true);
  });
  it('通關 7-1 但沒有勇氣旗標:補回勇氣一擊', () => {
    const old = cleared(fresh(), 'bog-crocodile');
    old.features = { skillUpgrade: false };
    expect(clean(old).save.features.valorStrike).toBe(true);
  });
  it('通關 7-2 但沒有變體旗標:補回技能變體', () => {
    const old = cleared(fresh(), 'sticky-slime');
    expect(old.features.skillVariants).toBe(false);
    expect(clean(old).save.features.skillVariants).toBe(true);
    old.features = { skillUpgrade: false };
    expect(clean(old).save.features.skillVariants).toBe(true);
  });
  it('通關 5-1 但陣形不見了:補回陣形', () => {
    expect(clean(cleared(fresh(), 'temple-warden')).save.unlockedFormations).toEqual(['iron-wall', 'assault']);
  });
  it('沒有潮汐守衛的舊存檔:讀得進來,潮汐守衛鎖住', () => {
    const old = fresh();
    delete old.heroes['tide-warden'];
    expect(clean(old).save.heroes['tide-warden'].unlocked).toBe(false);
  });
  it('沒有沼影美洲豹的舊存檔:讀得進來,美洲豹鎖住', () => {
    const old = fresh();
    delete old.heroes['swamp-jaguar'];
    expect(clean(old).save.heroes['swamp-jaguar'].unlocked).toBe(false);
  });
  it('7-3 已通關的存檔重新推算出美洲豹已解鎖', () => {
    const raw = fresh();
    raw.bosses = { ...raw.bosses, 'plague-matron': { ...raw.bosses['plague-matron'], cleared: true } };
    expect(clean(raw).save.heroes['swamp-jaguar'].unlocked).toBe(true);
  });
  it('rederiveUnlocks 只加不減,也不改動傳入的存檔', () => {
    const save = { ...fresh(), unlockedFormations: ['renewal'], unlockedCombos: [FIXTURE_COMBO_ID] };
    const snapshot = structuredClone(save);
    const out = rederiveUnlocks(save);
    expect(out.unlockedFormations).toEqual(['renewal']);
    expect(out.unlockedCombos).toEqual([FIXTURE_COMBO_ID]);
    expect(save).toEqual(snapshot);
  });
});

describe('hard record', () => {
  const withGolem = (patch) => {
    const raw = fresh();
    raw.bosses = { ...raw.bosses, 'stone-golem': { ...raw.bosses['stone-golem'], ...patch } };
    return clean(raw).save;
  };
  const golemRow = (save) => mapNodes(save).find((n) => n.bossId === 'stone-golem');

  it('a new save has the hard default and keeps SAVE_VERSION 1', () => {
    expect(fresh().bosses['stone-golem'].hard).toEqual(HARD_DEFAULT);
    expect(SAVE_VERSION).toBe(1);
  });
  it('an old save without the hard field loads with hard uncleared', () => {
    const old = { cleared: true, stars: [true, false, true], lossStreak: 1, attempts: 7 };
    const raw = fresh();
    raw.bosses = { ...raw.bosses, 'stone-golem': old };
    const record = clean(raw).save.bosses['stone-golem'];
    expect(record.hard).toEqual(HARD_DEFAULT);
    expect(record).toEqual({ ...old, hard: HARD_DEFAULT });
  });
  it('a valid hard record is kept', () => {
    const hard = { cleared: true, stars: [true, false, true], attempts: 12 };
    expect(withGolem({ cleared: true, hard }).bosses['stone-golem'].hard).toEqual(hard);
  });
  it('a garbled hard field falls back to the default', () => {
    expect(withGolem({ hard: 'yes' }).bosses['stone-golem'].hard).toEqual(HARD_DEFAULT);
    expect(withGolem({ hard: { stars: [true] } }).bosses['stone-golem'].hard).toEqual(HARD_DEFAULT);
    expect(withGolem({ hard: { cleared: 1, attempts: -3 } }).bosses['stone-golem'].hard).toEqual(HARD_DEFAULT);
    expect(withGolem({ hard: { attempts: 99999 } }).bosses['stone-golem'].hard.attempts).toBe(9999);
  });
  it('hard progress on a boss whose normal is not cleared is kept but stays locked', () => {
    const hard = { cleared: true, stars: [true, true, true], attempts: 2 };
    const save = withGolem({ cleared: false, hard });
    expect(save.bosses['stone-golem'].hard).toEqual(hard);
    expect(isHardUnlocked(save, 'stone-golem')).toBe(false);
    expect(golemRow(save).hardUnlocked).toBe(false);
  });
  it('mapNodes reports hard unlock and stars once normal is cleared', () => {
    const save = withGolem({ cleared: true, hard: { cleared: true, stars: [true, false, true], attempts: 1 } });
    expect(golemRow(save)).toMatchObject({ hardUnlocked: true, hardStars: [true, false, true] });
  });
});

describe('features.valorStrike', () => {
  it('新存檔預設為 false', () => { expect(fresh().features).toEqual({ skillUpgrade: false, valorStrike: false, skillVariants: false }); });
  it.each([[undefined], ['yes'], [1], [null]])('舊存檔或亂值 %j 讀成 false', (value) => {
    const raw = { ...fresh(), features: { skillUpgrade: true, valorStrike: value } };
    expect(clean(raw).save.features).toEqual({ skillUpgrade: true, valorStrike: false, skillVariants: false });
    const old = { ...fresh(), features: { skillUpgrade: true } };
    expect(clean(old).save.features.valorStrike).toBe(false);
  });
  it('匯入的存檔旗標為 true 但沒通關 7-1 時保留', () => {
    const raw = { ...fresh(), features: { skillUpgrade: false, valorStrike: true } };
    expect(clean(raw).save.features.valorStrike).toBe(true);
  });
});
