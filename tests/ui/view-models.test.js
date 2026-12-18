import { describe, it, expect } from 'vitest';
import { mapNodes, partyScreenModel, assistOptions, skillRows, upgradeRecommendations, star3Breakdown, formationUnlockLines } from '../../src/ui/view-models.js';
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
    expect(m.roster).toHaveLength(21);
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

describe('star3Breakdown', () => {
  const assassin = BOSS_BY_ID['abyss-assassin'];
  const bard = 'starlight-bard';
  const won = (uses) => ({ outcome: 'win', heroesDowned: 0, log: { abilityUses: uses } });
  const ambush = (over) => ({ abilityId: 'shadow-ambush', time: 12.9, targetIds: [bard], ...over });
  it('每一次突襲一行:第幾次、秒數、被盯上的英雄、接住方式', () => {
    const lines = star3Breakdown(won([ambush({ outcome: 'mitigated', via: 'shield' }), ambush({ time: 31.9, outcome: 'healed', via: 'heal' })]), assassin).lines;
    expect(lines).toEqual([
      { ok: true, text: '第 1 次(13 秒)星輝詩人:護盾擋住' },
      { ok: true, text: '第 2 次(32 秒)星輝詩人:補血接住' },
    ]);
  });
  it('無敵擋住顯示可讀的接住方式', () => {
    const lines = star3Breakdown(won([ambush({ outcome: 'mitigated', via: 'immune' })]), assassin).lines;
    expect(lines).toEqual([{ ok: true, text: '第 1 次(13 秒)星輝詩人:無敵擋住' }]);
  });
  it('守護擋住顯示可讀的接住方式', () => {
    const lines = star3Breakdown(won([ambush({ outcome: 'mitigated', via: 'guard' })]), assassin).lines;
    expect(lines).toEqual([{ ok: true, text: '第 1 次(13 秒)星輝詩人:守護擋住' }]);
  });
  it('沒接住時說明原因', () => {
    const text = (over) => star3Breakdown(won([ambush({ outcome: 'hit', ...over })]), assassin).lines[0].text;
    expect(text({ miss: 'expired' })).toBe('第 1 次(13 秒)星輝詩人:被打中,護盾、減傷或無敵在打到前就消失了,要在讀條時再開');
    expect(text({ miss: 'otherTarget', otherIds: ['thunder-valkyrie'] })).toBe('第 1 次(13 秒)星輝詩人:被打中,護盾、減傷或補血給了雷霆女武神,沒給到被盯上的人');
    expect(text({})).toBe('第 1 次(13 秒)星輝詩人:被打中,讀條時沒有對被盯上的人用護盾、減傷或補血');
  });
  it('只接受護盾或減傷的星:補血不算,也不提補血', () => {
    const gargoyle = BOSS_BY_ID['abyss-gargoyle'];
    const dive = (over) => ({ abilityId: 'stone-dive', time: 5, targetIds: [bard], ...over });
    expect(star3Breakdown(won([dive({ outcome: 'hit', miss: 'healNotCounted' })]), gargoyle).lines[0])
      .toEqual({ ok: false, text: '第 1 次(5 秒)星輝詩人:被打中,補血不算,要用護盾或減傷' });
    expect(star3Breakdown(won([dive({ outcome: 'hit' })]), gargoyle).lines[0].text).toBe('第 1 次(5 秒)星輝詩人:被打中,打到時沒有護盾或減傷');
  });
  it('打斷類的星:打斷了 / 沒有打斷', () => {
    const chief = BOSS_BY_ID['goblin-chief'];
    const cry = (outcome) => ({ abilityId: 'war-cry', time: 20, targetIds: ['boss', 'minion-1'], outcome });
    expect(star3Breakdown(won([cry('interrupted'), cry('hit')]), chief).lines.map((l) => l.text))
      .toEqual(['第 1 次(20 秒):打斷了', '第 2 次(20 秒):沒有打斷']);
  });
  it('打斷類的星打全隊時也不寫目標', () => {
    const shaman = BOSS_BY_ID['flame-shaman'];
    const chant = (outcome, targetIds) => ({ abilityId: 'inferno-chant', time: 29, targetIds, outcome });
    expect(star3Breakdown(won([chant('interrupted', undefined), chant('hit', [bard, 'thunder-valkyrie'])]), shaman).lines.map((l) => l.text))
      .toEqual(['第 1 次(29 秒):打斷了', '第 2 次(29 秒):沒有打斷']);
  });
  it('多個目標寫「全隊」;標題用招式名', () => {
    const b = star3Breakdown(won([ambush({ targetIds: [bard, 'thunder-valkyrie'], outcome: 'mitigated', via: 'mitigate' })]), assassin);
    expect(b.title).toBe('暗影突襲紀錄');
    expect(b.lines[0].text).toBe('第 1 次(13 秒)全隊:減傷擋住');
  });
  it('第三顆星不是招式類型、或招式一次都沒放,回傳 null', () => {
    expect(star3Breakdown(won([]), assassin)).toBeNull();
    expect(star3Breakdown(won([]), BOSS_BY_ID['spore-king'])).toBeNull();
  });
});

describe('star3Breakdown:封印類的星', () => {
  const voidMage = BOSS_BY_ID['void-mage'];
  const won = (records) => ({ outcome: 'win', heroesDowned: 0, log: { abilityUses: [], statusRecords: records } });
  const seal = (over) => ({ kind: 'seal', heroId: 'void-walker', time: 19.6, cleanseReady: false, hadCleanser: true, ...over });
  const lines = (records) => star3Breakdown(won(records), voidMage).lines;
  it('標題用上封印的招式名', () => {
    expect(star3Breakdown(won([seal({ outcome: 'cleansed', cleansedBy: 'curse-breaker' })]), voidMage).title).toBe('虛空牢籠紀錄');
  });
  it('解除了 / 自己結束(三種原因)', () => {
    expect(lines([
      seal({ outcome: 'cleansed', cleansedBy: 'curse-breaker' }),
      seal({ outcome: 'expired', cleanseReady: true }),
      seal({ outcome: 'expired' }),
      seal({ outcome: 'expired', hadCleanser: false }),
    ])).toEqual([
      { ok: true, text: '第 1 次(20 秒)虛空行者:破魔弓手解除了' },
      { ok: false, text: '第 2 次(20 秒)虛空行者:封印自己結束了,解除技能轉好了卻沒按' },
      { ok: false, text: '第 3 次(20 秒)虛空行者:封印自己結束了,解除技能那時都在冷卻' },
      { ok: false, text: '第 4 次(20 秒)虛空行者:封印自己結束了,沒有能解除的隊友(沒帶、被封印或倒下)' },
    ]);
  });
  it('中招時倒下、或戰鬥結束時還被封印:不影響第三顆星,ok 為 null', () => {
    expect(lines([seal({ outcome: 'died' }), seal({})])).toEqual([
      { ok: null, text: '第 1 次(20 秒)虛空行者:被封印時倒下了' },
      { ok: null, text: '第 2 次(20 秒)虛空行者:戰鬥結束時還被封印' },
    ]);
  });
  it('只列這顆星指定的狀態;沒有紀錄回傳 null', () => {
    expect(star3Breakdown(won([{ ...seal({ outcome: 'expired' }), kind: 'slow' }]), voidMage)).toBeNull();
    expect(star3Breakdown({ outcome: 'win', log: {} }, voidMage)).toBeNull();
  });
});

describe('formationUnlockLines', () => {
  it('列出陣形名稱;第一次解鎖加上提示', () => {
    expect(formationUnlockLines({ unlocks: { formations: ['assault', 'renewal'] }, firstFormationUnlock: true }))
      .toEqual(['新陣形:突擊陣、回春陣', '出戰前可以選擇陣形了!']);
    expect(formationUnlockLines({ unlocks: { formations: ['renewal'] }, firstFormationUnlock: false })).toEqual(['新陣形:回春陣']);
  });
  it('沒有新陣形時回傳空陣列', () => {
    expect(formationUnlockLines({ unlocks: { formations: [] }, firstFormationUnlock: false })).toEqual([]);
  });
});

describe('assistOptions on hard', () => {
  const s = createNewSave(0);
  const streak5 = { ...s, bosses: { ...s.bosses, 'stone-golem': { ...s.bosses['stone-golem'], lossStreak: 5 } } };
  it('hard offers no assists even on a long normal loss streak', () => {
    expect(assistOptions(streak5, 'stone-golem', 'hard')).toEqual({ offered: false, inspireStacks: 0 });
    expect(assistOptions(streak5, 'stone-golem').offered).toBe(true);
  });
});
