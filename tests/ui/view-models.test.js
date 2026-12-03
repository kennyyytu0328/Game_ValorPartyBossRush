import { describe, it, expect } from 'vitest';
import { mapNodes, partyScreenModel, assistOptions, skillRows, upgradeRecommendations } from '../../src/ui/view-models.js';
import { createNewSave } from '../../src/save/schema.js';
import { BOSSES, BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';

const starters = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];
const cleared = (save, id) => ({ ...save, bosses: { ...save.bosses, [id]: { cleared: true, stars: [true, false, false], lossStreak: 0, attempts: 1 } } });

describe('mapNodes', () => {
  it('新存檔:第一隻開放,其餘鎖定', () => {
    expect(mapNodes(createNewSave(0)).map((n) => n.status)).toEqual(['open', ...Array(BOSSES.length - 1).fill('locked')]);
  });
  it('打贏後標為 cleared 並開放下一隻', () => {
    const nodes = mapNodes(cleared(createNewSave(0), 'stone-golem'));
    expect(nodes.map((n) => n.status)).toEqual(['cleared', 'open', ...Array(BOSSES.length - 2).fill('locked')]);
    expect(nodes[0].stars).toEqual([true, false, false]);
  });
});

describe('partyScreenModel', () => {
  const spore = BOSS_BY_ID['spore-king'];
  it('未滿 5 隻不能出發,並說明還差幾隻', () => {
    const m = partyScreenModel(createNewSave(0), spore, starters.slice(0, 3));
    expect(m.canStart).toBe(false);
    expect(m.startBlockedText).toBe('還要再選 2 隻英雄');
  });
  it('滿 5 隻可以出發;缺必備能力只提醒不阻擋', () => {
    const m = partyScreenModel(createNewSave(0), spore, starters);
    expect(m.canStart).toBe(true);
    expect(m.missingRequired).toEqual(['heal']);
  });
  it('名冊標出未解鎖與已選', () => {
    const m = partyScreenModel(createNewSave(0), spore, ['shield-knight']);
    const row = (id) => m.roster.find((r) => r.heroId === id);
    expect(row('shield-knight')).toMatchObject({ unlocked: true, selected: true, roleLabel: '坦克' });
    expect(row('frost-queen')).toMatchObject({ unlocked: false, selected: false });
    expect(m.roster).toHaveLength(15);
  });
});

describe('assistOptions', () => {
  it('連輸 3 場後開放,並帶出鼓舞層數', () => {
    const s = createNewSave(0);
    expect(assistOptions(s, 'stone-golem')).toEqual({ offered: false, inspireStacks: 0 });
    const losing = { ...s, bosses: { ...s.bosses, 'stone-golem': { ...s.bosses['stone-golem'], lossStreak: 4 } } };
    expect(assistOptions(losing, 'stone-golem')).toEqual({ offered: true, inspireStacks: 2 });
  });
});

describe('skillRows', () => {
  const knight = HERO_BY_ID['shield-knight'];
  it('功能未開放時不能升級並說明原因', () => {
    const rows = skillRows({ ...createNewSave(0), skillPoints: 5 }, knight);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ level: 1, canUpgrade: false, blockedText: '打贏森林石巨人後開放' });
  });
  it('開放且點數足夠時可以升級,並顯示花費', () => {
    const s = { ...createNewSave(0), skillPoints: 5, features: { skillUpgrade: true } };
    expect(skillRows(s, knight)[0]).toMatchObject({ canUpgrade: true, cost: 1, blockedText: '' });
  });
  it('點數不足與滿級各有說明', () => {
    const base = { ...createNewSave(0), features: { skillUpgrade: true } };
    expect(skillRows({ ...base, skillPoints: 0 }, knight)[0].blockedText).toBe('技能點不夠');
    const maxed = { ...base, skillPoints: 9, heroes: { ...base.heroes, 'shield-knight': { unlocked: true, skillLevels: [3, 1] } } };
    expect(skillRows(maxed, knight)[0]).toMatchObject({ canUpgrade: false, cost: null, blockedText: '已滿級' });
  });
});

describe('partyScreenModel gate (fix round 1)', () => {
  const spore = BOSS_BY_ID['spore-king'];
  it('重複的英雄不能出發', () => {
    const m = partyScreenModel(createNewSave(0), spore, ['shield-knight', 'shield-knight', 'star-mage', 'gale-ranger', 'shadow-blade']);
    expect(m.canStart).toBe(false);
  });
  it('含未解鎖英雄不能出發', () => {
    const m = partyScreenModel(createNewSave(0), spore, ['shield-knight', 'frost-queen', 'star-mage', 'gale-ranger', 'shadow-blade']);
    expect(m.canStart).toBe(false);
  });
  it('超過 5 隻不能出發', () => {
    const m = partyScreenModel(createNewSave(0), spore, [...starters, 'shield-knight']);
    expect(m.canStart).toBe(false);
  });
});

describe('skillRows for locked hero', () => {
  it('未解鎖英雄仍列出兩招,但不能升級並標示還沒加入', () => {
    const save = { ...createNewSave(0), skillPoints: 9, features: { skillUpgrade: true } };
    const rows = skillRows(save, HERO_BY_ID['frost-queen']);
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => !r.canUpgrade && r.blockedText === '還沒加入')).toBe(true);
  });
});

describe('upgradeRecommendations', () => {
  it('新存檔針對 1-1 森林石巨人推薦減傷技能(聖盾騎士)', () => {
    const guide = upgradeRecommendations(createNewSave(0));
    expect(guide.targetBoss.id).toBe('stone-golem');
    expect(guide.heroIds.has('shield-knight')).toBe(true);
    expect(guide.skillKeys.has('shield-knight:0')).toBe(true);
    expect(guide.picks.length).toBeGreaterThan(0);
  });
  it('打贏石巨人後改推薦克制 1-2 毒孢蘑菇王的治療與淨化技能', () => {
    const base = cleared(createNewSave(0), 'stone-golem');
    const save = { ...base, heroes: { ...base.heroes, 'forest-guardian': { unlocked: true, skillLevels: [1, 1] } } };
    const guide = upgradeRecommendations(save);
    expect(guide.targetBoss.id).toBe('spore-king');
    expect(guide.heroIds.has('dawn-priest')).toBe(true);
    expect(guide.heroIds.has('forest-guardian')).toBe(true);
  });
  it('已滿級的技能不再列入推薦', () => {
    const base = createNewSave(0);
    const save = { ...base, heroes: { ...base.heroes, 'shield-knight': { unlocked: true, skillLevels: [3, 3] } } };
    const guide = upgradeRecommendations(save);
    expect(guide.heroIds.has('shield-knight')).toBe(false);
  });
  it('全關卡通關後 targetBoss 為 null', () => {
    const base = createNewSave(0);
    const bosses = Object.fromEntries(Object.entries(base.bosses).map(([id, b]) => [id, { ...b, cleared: true }]));
    const guide = upgradeRecommendations({ ...base, bosses });
    expect(guide.targetBoss).toBeNull();
    expect(guide.picks).toEqual([]);
  });
});
