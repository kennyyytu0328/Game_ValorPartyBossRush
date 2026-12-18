import { describe, it, expect } from 'vitest';
import { BOSSES, BOSS_BY_ID } from '../../src/data/bosses.js';
import { HEROES } from '../../src/data/heroes.js';
import { validateBoss } from '../../src/data/validate.js';
import { FORMATIONS } from '../../src/data/formations.js';
import * as P from '../../src/data/progression.js';
import { step } from '../../src/engine/step.js';
import { TICK } from '../../src/engine/constants.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createBattle } from '../../src/engine/state.js';
import { createNewSave } from '../../src/save/schema.js';
import { DEFAULT_PARTIES } from '../../tools/sim/runner.mjs';
import { heroDef, battle } from '../fixtures.js';

const heroIds = HEROES.map((h) => h.id);
const valid = () => structuredClone(BOSSES[2]);

describe('BOSSES', () => {
  it('二十一隻王依 1-1..7-3 排列,每章最後一隻是章節王', () => {
    expect(BOSSES.map((b) => b.stage)).toEqual([
      '1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '3-1', '3-2', '3-3', '4-1', '4-2', '4-3', '5-1', '5-2', '5-3', '6-1', '6-2', '6-3', '7-1', '7-2', '7-3']);
    expect(BOSSES.map((b) => b.chapterBoss)).toEqual([
      false, false, true, false, false, true, false, false, true, false, false, true, false, false, true, false, false, true, false, false, true]);
    expect(Object.keys(BOSS_BY_ID)).toHaveLength(21);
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
    ['unlockFormations 含 balanced', (b) => { b.rewards.unlockFormations = ['balanced']; }],
    ['unlockFormations 含不存在的陣形', (b) => { b.rewards.unlockFormations = ['nope']; }],
    ['unlockFormations 含繼承名稱', (b) => { b.rewards.unlockFormations = ['toString']; }],
    ['unlockFormations 不是陣列', (b) => { b.rewards.unlockFormations = 'assault'; }],
    ['unlockFormations 有重複', (b) => { b.rewards.unlockFormations = ['assault', 'assault']; }],
    ['star3 指向不存在的招式', (b) => { b.star3.abilityId = 'nope'; }],
    ['mitigatedOrHealed 指向不接受補血的招式', (b) => { b.star3.outcome = 'mitigatedOrHealed'; }],
    ['mitigatedOrHealed 指向沒有讀條的招式', (b) => {
      const a = b.abilities.find((x) => x.id === b.star3.abilityId);
      a.responds = ['heal']; a.castTime = 0; b.star3.outcome = 'mitigatedOrHealed';
    }],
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

describe('第四章魔王', () => {
  const CH4 = ['abyss-gargoyle', 'abyss-assassin', 'void-mage'];
  const HUGE_HP = 1e9;
  const CHANT_SECONDS = 240;
  const AMBUSH_LEVEL = 17;
  const MIN_CAGES = 9;

  it('第四章三隻王的結構與獎勵', () => {
    expect(CH4.map((id) => BOSS_BY_ID[id].stage)).toEqual(['4-1', '4-2', '4-3']);
    expect(BOSS_BY_ID['void-mage']).toMatchObject({ chapterBoss: true });
    expect(BOSS_BY_ID['void-mage'].rewards.liftsLevelCap).toBe(true);
    expect(CH4.map((id) => BOSS_BY_ID[id].rewards.unlockHero)).toEqual(['moon-mystic', 'curse-breaker', 'void-walker']);
  });
  it('4-2 第三顆星:暗影突襲用護盾、減傷或補血接住都算', () => {
    expect(BOSS_BY_ID['abyss-assassin'].star3).toMatchObject({ abilityId: 'shadow-ambush', outcome: 'mitigatedOrHealed' });
  });
  it('第四章三隻王通過資料檢查(需第 10 項任務的新英雄)', () => {
    for (const id of CH4) expect(validateBoss(BOSS_BY_ID[id], heroIds), id).toEqual([]);
  });
  it('虛空吟唱讀條開始時,隊友身上沒有封印', () => {
    const heroes = ['a', 'b', 'c', 'd', 'e'].map((id, i) => heroDef({
      id, role: i === 0 ? 'tank' : 'fighter', base: { hp: HUGE_HP, atk: 50 + i * 10, attackInterval: 999 },
    }));
    let state = battle({ heroes, boss: BOSS_BY_ID['void-mage'] });
    const chantStarts = [];
    const cages = [];
    while (state.time < CHANT_SECONDS) {
      const result = step(state, TICK, []);
      state = result.state;
      const anySeal = () => state.heroes.some((h) => h.statuses.some((st) => st.kind === 'seal'));
      for (const e of result.events) {
        if (e.type === 'castStart' && e.abilityId === 'void-chant') {
          chantStarts.push(e.time);
          expect(anySeal(), `chant @${e.time}`).toBe(false);
        }
        if (e.type === 'statusApplied' && e.kind === 'seal') cages.push({ start: e.time, end: null });
      }
      if (cages.length && cages.at(-1).end === null && !anySeal()) cages.at(-1).end = state.time;
    }
    expect(chantStarts.length).toBeGreaterThanOrEqual(MIN_CAGES);
    expect(cages.length).toBeGreaterThanOrEqual(MIN_CAGES);
    for (const cage of cages) {
      expect(cage.end).not.toBeNull();
      expect(chantStarts.some((t) => t > cage.start && t < cage.end), `cage ${cage.start}-${cage.end}`).toBe(false);
    }
  });
  it('暗影突襲在 17 級打不死滿血的最脆後排英雄', () => {
    const save = { ...createNewSave(0), teamLevel: AMBUSH_LEVEL };
    const partyIds = DEFAULT_PARTIES['abyss-assassin'];
    const heroes = partyIds.reduce((acc, id) => ({ ...acc, [id]: { unlocked: true, skillLevels: [1, 1] } }), save.heroes);
    const config = buildBattleConfig({ save: { ...save, heroes }, bossId: 'abyss-assassin', partyIds, inspireStacks: 0, seed: 1 });
    let state = createBattle(config);
    const back = state.heroes.filter((h) => h.row === 'back');
    const weakest = back.reduce((a, b) => (b.maxHp < a.maxHp ? b : a));
    let ambush = null;
    while (ambush === null && state.outcome === null && state.time < CHANT_SECONDS) {
      const result = step(state, TICK, []);
      // 全員滿血,只讓最脆後排少 1 點,確保 lowestHpBack 選中他(不依賴隊伍順序)
      state = {
        ...result.state,
        heroes: result.state.heroes.map((h) => ({ ...h, hp: h.id === weakest.id ? h.maxHp - 1 : h.maxHp })),
      };
      const end = result.events.findIndex((e) => e.type === 'castEnd' && e.abilityId === 'shadow-ambush');
      ambush = end < 0 ? null : result.events.slice(end).find((e) => e.type === 'damage' && e.targetId === weakest.id) ?? null;
    }
    expect(back.length).toBeGreaterThan(0);
    expect(ambush).not.toBeNull();
    expect(ambush.amount).toBeLessThan(weakest.maxHp - 1);
  });
});

describe('validateBoss 的陣形獎勵', () => {
  it('合法的 unlockFormations 通過', () => {
    const boss = valid(); boss.rewards.unlockFormations = ['assault', 'renewal'];
    expect(validateBoss(boss, heroIds)).toEqual([]);
  });
});

describe('validateBoss 的 phaseStats 與 phaseHints', () => {
  const twoPhase = () => ({ ...valid(), phases: [1, 0.5], phaseStats: { 2: { atkMult: 1.2, attackInterval: 1.9 } }, phaseHints: { 2: '魔王變強了' } });
  it('合格的兩階段魔王沒有錯誤', () => {
    expect(validateBoss(twoPhase(), heroIds)).toEqual([]);
  });
  it('phaseStats 可以帶 0–0.9 的減傷', () => {
    const b = twoPhase();
    b.phaseStats[2].mitigation = { physical: 0.4, magic: 0.9 };
    expect(validateBoss(b, heroIds)).toEqual([]);
  });
  it('招式可以用 phase 陣列跨階段,phaseStats.abilities 可以改 every、first、powerMult', () => {
    const b = twoPhase();
    b.abilities[0].phase = [1, 2];
    b.abilities[0].trigger = { type: 'interval', every: 20, first: 5 };
    b.phaseStats[2].abilities = { [b.abilities[0].id]: { every: 12, first: 4, powerMult: 1.5 } };
    expect(validateBoss(b, heroIds)).toEqual([]);
  });
  it('phaseStats 可以帶 0–0.5 的反傷 thorns', () => {
    const b = twoPhase();
    b.phaseStats[2].thorns = 0.2;
    expect(validateBoss(b, heroIds)).toEqual([]);
  });
  it.each([
    ['phaseStats 的階段超過階段數', (b) => { b.phaseStats = { 3: { atkMult: 1.2, attackInterval: 1.9 } }; }],
    ['phaseStats 指向階段 1', (b) => { b.phaseStats = { 1: { atkMult: 1.2, attackInterval: 1.9 } }; }],
    ['atkMult 不是正數', (b) => { b.phaseStats[2].atkMult = 0; }],
    ['attackInterval 不是正數', (b) => { b.phaseStats[2].attackInterval = -1; }],
    ['phaseHints 的階段超過階段數', (b) => { b.phaseHints = { 3: '提示' }; }],
    ['phaseHints 是空字串', (b) => { b.phaseHints = { 2: '' }; }],
    ['沒有 phases 卻有 phaseStats', (b) => { delete b.phases; }],
    ['mitigation 超過 0.9', (b) => { b.phaseStats[2].mitigation = { physical: 1.2, magic: 0.2 }; }],
    ['star3.alsoAbilityIds 指向不存在的招式', (b) => { b.star3 = { ...b.star3, type: 'allAbilityUsesCountered', abilityId: b.abilities[0].id, outcome: 'mitigated', alsoAbilityIds: ['nope'] }; }],
    ['thorns 超過 0.5', (b) => { b.phaseStats[2].thorns = 0.6; }],
    ['phaseStats.abilities 指向不存在的招式', (b) => { b.phaseStats[2].abilities = { nope: { every: 8 } }; }],
    ['phaseStats.abilities 的招式在那個階段不生效', (b) => { b.abilities[0].phase = 1; b.phaseStats[2].abilities = { [b.abilities[0].id]: { powerMult: 1.2 } }; }],
    ['phaseStats.abilities 對血量觸發的招式改 every', (b) => {
      b.abilities[0].phase = [1, 2]; b.abilities[0].trigger = { type: 'hpBelow', thresholds: [0.5] }; b.phaseStats[2].abilities = { [b.abilities[0].id]: { every: 8 } };
    }],
    ['phaseStats.abilities 的 every 不是正數', (b) => { b.phaseStats[2].abilities = { [b.abilities[0].id]: { every: 0 } }; }],
    ['phaseStats.abilities 的 powerMult 不是正數', (b) => { b.phaseStats[2].abilities = { [b.abilities[0].id]: { powerMult: -1 } }; }],
    ['招式的 phase 陣列含超過階段數的值', (b) => { b.abilities[0].phase = [1, 3]; }],
    ['招式的 phase 是空陣列', (b) => { b.abilities[0].phase = []; }],
    ['thorns 是負數', (b) => { b.phaseStats[2].thorns = -0.1; }],
    ['mitigation 是負數', (b) => { b.phaseStats[2].mitigation = { physical: 0.2, magic: -0.1 }; }],
    ['mitigation 少一種傷害', (b) => { b.phaseStats[2].mitigation = { physical: 0.2 }; }],
  ])('%s 時回報錯誤', (_label, mutate) => {
    const boss = twoPhase(); mutate(boss);
    expect(validateBoss(boss, heroIds)).not.toEqual([]);
  });
});

describe('第五章魔王', () => {
  const CH5 = ['temple-warden', 'storm-hawk-knight', 'fallen-angel'];
  const FORBIDDEN_TIP_WORDS = ['陣形', ...FORMATIONS.map((f) => f.name), ...FORMATIONS.map((f) => f.name.replace(/陣$/, ''))];
  const texts = (b) => [...b.info.tips, ...b.abilities.map((a) => a.hint)];

  it('三隻王的階段、章節王與獎勵', () => {
    expect(CH5.map((id) => BOSS_BY_ID[id].stage)).toEqual(['5-1', '5-2', '5-3']);
    expect(CH5.map((id) => BOSS_BY_ID[id].chapterBoss)).toEqual([false, false, true]);
    expect(CH5.map((id) => BOSS_BY_ID[id].rewards.unlockFormations)).toEqual([['iron-wall', 'assault'], ['renewal'], undefined]);
    expect(CH5.map((id) => BOSS_BY_ID[id].rewards.unlockHero)).toEqual([undefined, undefined, 'seraph-healer']);
    expect(BOSS_BY_ID['fallen-angel'].rewards.liftsLevelCap).toBe(true);
  });
  it('三隻王通過資料檢查', () => {
    for (const id of CH5) expect(validateBoss(BOSS_BY_ID[id], heroIds), id).toEqual([]);
  });
  it('5-1:重擊要減傷、吟唱可打斷,第三顆星要求每次吟唱都打斷', () => {
    const b = BOSS_BY_ID['temple-warden'];
    const heavy = b.abilities.find((a) => a.target === 'currentTarget');
    const chant = b.abilities.find((a) => a.target === 'allHeroes');
    expect(heavy).toMatchObject({ interruptible: false, responds: ['mitigate'] });
    expect(chant).toMatchObject({ interruptible: true, responds: ['interrupt'] });
    expect(b.star3).toMatchObject({ type: 'allAbilityUsesCountered', abilityId: chant.id, outcome: 'interrupted' });
  });
  it('5-2:突襲後排與召喚風暴小鷹', () => {
    const b = BOSS_BY_ID['storm-hawk-knight'];
    const ambush = b.abilities.find((a) => a.target === 'lowestHpBack');
    const summon = b.abilities.find((a) => a.effects.some((e) => e.type === 'summon'));
    expect(ambush).toMatchObject({ interruptible: false, responds: ['mitigate', 'heal'] });
    expect(summon).toMatchObject({ trigger: { type: 'hpBelow', thresholds: [0.7, 0.35] }, responds: ['aoe'] });
    expect(summon.effects[0].unitId).toBe('storm-hawk');
    expect(b.minions['storm-hawk'].name).toBe('風暴小鷹');
    expect(b.star3).toMatchObject({ type: 'minHeroHpRatioAtLeast', threshold: 0.3 });
  });
  it('5-3:兩階段;第一階段有打斷與破盾,變身後長荊棘反傷、出手更快;第三顆星看暗黑突襲', () => {
    const b = BOSS_BY_ID['fallen-angel'];
    expect(b.phases).toEqual([1, 0.5]);
    const phase2 = b.abilities.filter((a) => a.phase === 2);
    expect(phase2).toHaveLength(1);
    expect(phase2[0]).toMatchObject({ target: 'lowestHpBack', interruptible: false, responds: ['mitigate', 'heal'] });
    const phase1 = b.abilities.filter((a) => (a.phase ?? 1) === 1);
    expect(phase1.map((a) => a.responds[0]).sort()).toEqual(['burst', 'interrupt']);
    expect(b.phaseStats[2].thorns).toBeGreaterThan(0);
    expect(b.phaseStats[2].atkMult).toBeGreaterThanOrEqual(1);
    expect(b.phaseStats[2].attackInterval).toBeLessThan(b.base.attackInterval);
    expect(b.phaseHints[2]).toContain('荊棘');
    expect(b.info.traits.join('')).toContain('變身');
    expect(b.star3).toMatchObject({ type: 'allAbilityUsesCountered', abilityId: phase2[0].id, outcome: 'mitigatedOrHealed' });
  });
  it('提示與招式說明不洩漏陣形或解法', () => {
    for (const id of CH5) {
      for (const text of texts(BOSS_BY_ID[id])) {
        for (const word of FORBIDDEN_TIP_WORDS) expect(text, `${id}: ${text}`).not.toContain(word);
      }
    }
    expect(BOSS_BY_ID['fallen-angel'].info.traits.join('')).not.toMatch(/陣|換|切/);
  });
  it('建議等級遞增且不超過進入該章時的等級上限', () => {
    const levels = CH5.map((id) => BOSS_BY_ID[id].recommendedLevel);
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(Math.max(...levels)).toBeLessThanOrEqual(P.CHAPTER_LEVEL_CAPS[3]);
    expect(Math.min(...levels)).toBeGreaterThan(BOSS_BY_ID['void-mage'].recommendedLevel);
  });
});

describe('validateBoss 的全隊必殺 nuke', () => {
  const nukeBoss = (over = {}) => ({
    ...valid(),
    abilities: [...valid().abilities, {
      id: 'wave', name: '巨浪', hint: '巨浪要來了!', trigger: { type: 'interval', every: 24, first: 15 },
      castTime: 3, interruptible: false, target: 'allHeroes', responds: ['mitigate', 'heal'], nuke: true,
      effects: [{ type: 'damage', power: 3 }], ...over,
    }],
  });
  it('合格的全隊必殺沒有錯誤', () => { expect(validateBoss(nukeBoss(), heroIds)).toEqual([]); });
  const finalNuke = (castTime) => nukeBoss({ trigger: { type: 'hpBelow', thresholds: [0.15] }, castTime });
  it('血量觸發的一次性全隊必殺可以讀條 4.5–5.5 秒', () => {
    expect(validateBoss(finalNuke(5), heroIds)).toEqual([]);
  });
  it.each([[4], [6]])('血量觸發的全隊必殺讀條 %s 秒時回報錯誤', (castTime) => {
    expect(validateBoss(finalNuke(castTime), heroIds)).not.toEqual([]);
  });
  it('定時的全隊必殺不能讀條 5 秒', () => {
    expect(validateBoss(nukeBoss({ castTime: 5 }), heroIds)).not.toEqual([]);
  });
  it.each([
    ['可以打斷', { interruptible: true }],
    ['只打一個人', { target: 'currentTarget' }],
    ['沒有讀條', { castTime: 0 }],
    ['讀條太長', { castTime: 4 }],
    ['讀條太短', { castTime: 2 }],
    ['沒有傷害', { effects: [{ type: 'status', kind: 'slow', value: 0.2, duration: 3 }] }],
    ['不能用減傷應對', { responds: ['heal'] }],
    ['nuke 不是 true', { nuke: 'yes' }],
  ])('%s 時回報錯誤', (_label, over) => {
    expect(validateBoss(nukeBoss(over), heroIds)).not.toEqual([]);
  });
});

describe('第六章魔王', async () => {
  const { COMBOS } = await import('../../src/data/combos.js');
  const { HERO_BY_ID } = await import('../../src/data/heroes.js');
  const { ROLE_ROW } = await import('../../src/data/vocab.js');
  const { buildBattleConfig } = await import('../../src/game/party.js');
  const { createBattle } = await import('../../src/engine/state.js');
  const { step } = await import('../../src/engine/step.js');
  const { createNewSave } = await import('../../src/save/schema.js');
  const CH6 = ['coral-crab', 'abyss-siren', 'abyss-leviathan'];
  const comboAndSkillNames = [...COMBOS.map((c) => c.name), ...Object.values(HERO_BY_ID).flatMap((h) => h.skills.map((s) => s.name))];

  it('6-3 實戰:血量掉到 15% 以下進入第三階段,最終巨浪放一次,之後不再有一般巨浪', () => {
    const save = { ...createNewSave(0), teamLevel: 29 };
    save.heroes = Object.fromEntries(Object.entries(save.heroes).map(([id, r]) => [id, { ...r, unlocked: true }]));
    const party = ['shield-knight', 'dawn-priest', 'thunder-valkyrie', 'storm-duelist', 'shadow-blade'];
    let state = createBattle(buildBattleConfig({ save, bossId: 'abyss-leviathan', partyIds: party, inspireStacks: 0, seed: 1 }));
    state.heroes.forEach((h) => { h.atk = 0; h.maxHp *= 100; h.hp = h.maxHp; h.cooldowns = [999, 999]; });
    state.enemies[0].hp = Math.floor(state.enemies[0].maxHp * 0.14);
    for (let t = 0; t < 900 && state.outcome === null; t += 1) state = step(state, 0.1, []).state;
    expect(state.boss.phase).toBe(3);
    const uses = state.log.abilityUses.map((u) => u.abilityId);
    expect(uses.filter((id) => id === 'final-wave')).toHaveLength(1);
    expect(uses.slice(uses.indexOf('final-wave') + 1)).not.toContain('tidal-wave');
    expect(uses.slice(uses.indexOf('final-wave') + 1)).toContain('abyss-chant');
  });
  it('三隻王的階段、推薦等級、章節王與獎勵', () => {
    expect(CH6.map((id) => BOSS_BY_ID[id].stage)).toEqual(['6-1', '6-2', '6-3']);
    expect(CH6.map((id) => BOSS_BY_ID[id].recommendedLevel)).toEqual([26, 27, 29]);
    expect(CH6.map((id) => BOSS_BY_ID[id].chapterBoss)).toEqual([false, false, true]);
    expect(CH6.map((id) => BOSS_BY_ID[id].rewards.unlockCombos)).toEqual([['holy-bulwark', 'aurora-veil'], ['song-of-life', 'seraph-guard'], undefined]);
    expect(BOSS_BY_ID['abyss-leviathan'].rewards).toMatchObject({ unlockHero: 'tide-warden', liftsLevelCap: true });
    for (const id of CH6) expect(validateBoss(BOSS_BY_ID[id], heroIds), id).toEqual([]);
  });
  it('6-1:重擊要減傷、突襲找後排;第三顆星是每次重擊都擋住', () => {
    const b = BOSS_BY_ID['coral-crab'];
    const heavy = b.abilities.find((a) => a.target === 'currentTarget');
    expect(heavy).toMatchObject({ responds: ['mitigate'] });
    expect(b.abilities.find((a) => a.target === 'lowestHpBack')).toMatchObject({ responds: ['mitigate', 'heal'] });
    expect(b.star3).toMatchObject({ type: 'allAbilityUsesCountered', abilityId: heavy.id, outcome: 'mitigated' });
  });
  it('6-2:泡泡牢籠封印、低血召喚小魚群;第三顆星是封印都被解除', () => {
    const b = BOSS_BY_ID['abyss-siren'];
    expect(b.abilities.find((a) => a.target === 'topAtkNonCleanser')).toMatchObject({ name: '泡泡牢籠', responds: ['cleanse'] });
    expect(b.abilities.find((a) => a.trigger.type === 'hpBelow')).toMatchObject({ trigger: { thresholds: [0.7, 0.35] }, responds: ['aoe'] });
    expect(b.minions['piranha-swarm'].name).toBe('小魚群');
    expect(b.star3).toMatchObject({ type: 'noStatusExpired', kind: 'seal' });
  });
  it('6-3:可打斷的吟唱加上巨浪;第三顆星是每波巨浪都擋住', () => {
    const b = BOSS_BY_ID['abyss-leviathan'];
    expect(b.abilities.find((a) => a.target === 'allHeroes' && a.interruptible)).toMatchObject({ responds: ['interrupt'], phase: [1, 2, 3] });
    const wave = b.abilities.find((a) => a.id === 'tidal-wave');
    expect(wave).toMatchObject({ name: '巨浪', nuke: true, castTime: 3, hint: '巨浪要來了!全隊準備!', phase: [1, 2] });
    expect(wave.trigger.every).toBeGreaterThanOrEqual(22);
    expect(wave.trigger.every).toBeLessThanOrEqual(26);
    expect(wave.trigger.first).toBeGreaterThanOrEqual(13);
    expect(wave.trigger.first).toBeLessThanOrEqual(17);
    expect(b.info.traits).toContain('牠會掀起擋不住的巨浪,打中全隊。');
    expect(b.star3).toMatchObject({ type: 'allAbilityUsesCountered', abilityId: 'tidal-wave', outcome: 'mitigated' });
  });
  it('6-3 暴怒:血量 40% 進入第二階段,巨浪變得更頻繁,並有預警文字', () => {
    const b = BOSS_BY_ID['abyss-leviathan'];
    expect(b.phases).toEqual([1, 0.4, 0.15]);
    const rage = b.phaseStats[2].abilities['tidal-wave'];
    expect(rage.every).toBeLessThan(b.abilities.find((a) => a.id === 'tidal-wave').trigger.every);
    expect(rage.every).toBeGreaterThanOrEqual(18);
    expect(b.phaseHints[2]).toContain('暴怒');
  });
  it('6-3 最終巨浪:血量 15% 進入第三階段時放一次,之後不再有一般巨浪,讀條約 5 秒,比一般巨浪痛一點', () => {
    const b = BOSS_BY_ID['abyss-leviathan'];
    const wave = b.abilities.find((a) => a.id === 'tidal-wave');
    const final = b.abilities.find((a) => a.id === 'final-wave');
    expect(final).toMatchObject({ nuke: true, phase: 3, interruptible: false, target: 'allHeroes', trigger: { type: 'hpBelow', thresholds: [0.15] } });
    expect(final.castTime).toBeGreaterThanOrEqual(4.5);
    expect(final.castTime).toBeLessThanOrEqual(5.5);
    expect(wave.phase).not.toContain(3);
    const powerOf = (a) => a.effects.find((e) => e.type === 'damage').power;
    expect(powerOf(final)).toBeGreaterThan(powerOf(wave));
    expect(powerOf(final)).toBeLessThan(powerOf(wave) * 1.3);
  });
  it('提示與讀條說明不點名英雄技能或連攜', () => {
    for (const id of CH6) {
      const b = BOSS_BY_ID[id];
      for (const text of [...b.info.tips, ...b.abilities.map((a) => a.hint)]) {
        for (const name of comboAndSkillNames) expect(text, `${id}: ${name}`).not.toContain(name);
      }
    }
  });
  it('推薦等級下沒擋的巨浪從滿血打不死任何後排,最脆的後排至少掉一半血', () => {
    const backIds = Object.values(HERO_BY_ID).filter((h) => ROLE_ROW[h.role] === 'back').map((h) => h.id);
    const save = { ...createNewSave(0), teamLevel: 29 };
    save.heroes = Object.fromEntries(Object.entries(save.heroes).map(([id, r]) => [id, { ...r, unlocked: true }]));
    const leftRatios = [];
    for (let i = 0; i < backIds.length; i += 5) {
      const party = [...backIds.slice(i, i + 5), 'shield-knight', 'tide-warden', 'flame-swordsman', 'shadow-blade'].slice(0, 5);
      let state = createBattle(buildBattleConfig({ save, bossId: 'abyss-leviathan', partyIds: party, inspireStacks: 0, seed: 1 }));
      state.boss.timers = Object.fromEntries(Object.keys(state.boss.timers).map((k) => [k, k === 'tidal-wave' ? 0.05 : 999]));
      state.boss.def = { ...state.boss.def, base: { ...state.boss.def.base, attackInterval: 999 } };
      state.enemies[0].attackTimer = 999;
      state.heroes.forEach((h) => { h.attackTimer = 999; h.cooldowns = [999, 999]; });
      for (let t = 0; t < 40 && !state.log.abilityUses.length; t += 1) state = step(state, 0.1, []).state;
      const use = state.log.abilityUses[0];
      expect(use).toMatchObject({ abilityId: 'tidal-wave', outcome: 'hit' });
      for (const h of state.heroes.filter((x) => ROLE_ROW[x.def.role] === 'back')) {
        expect(h.alive, h.id).toBe(true);
        leftRatios.push(h.hp / h.maxHp);
      }
    }
    expect(Math.min(...leftRatios)).toBeLessThanOrEqual(0.5);
  });
});

describe('第七章魔王', async () => {
  const { OWNED_PARTIES } = await import('../../tools/sim/hard.mjs');
  const { HARD_BOSSES } = await import('../../src/data/hard.js');
  const { chapterTitle } = await import('../../src/data/chapters.js');
  const { setLang } = await import('../../src/i18n/index.js');
  const b = BOSS_BY_ID['bog-crocodile'];
  const ownedBefore = () => {
    const upTo = BOSSES.slice(0, BOSSES.findIndex((x) => x.id === 'bog-crocodile') + 1);
    return new Set([...HEROES.filter((h) => h.starter).map((h) => h.id), ...upTo.map((x) => x.rewards.unlockHero).filter(Boolean)]);
  };

  it('7-1 沼澤巨鱷:章節、等級、獎勵與資料檢查', () => {
    expect(b).toMatchObject({ stage: '7-1', chapter: 7, chapterBoss: false, recommendedLevel: 31 });
    expect(b.info.required).toEqual(['mitigate', 'heal', 'aoe']);
    expect(b.info.recommendedRoles).toEqual(['tank', 'support', 'mage']);
    expect(b.rewards).toEqual({ xp: 2800, skillPoints: 2, unlockFeature: 'valorStrike' });
    expect(b.star3).toMatchObject({ type: 'minHeroHpRatioAtLeast', threshold: 0.1 });
    expect(validateBoss(b, heroIds)).toEqual([]);
  });
  it('7-1 的三個招式:巨顎重咬、泥沼偷襲、喚來水蛭', () => {
    const [crush, ambush, leeches] = b.abilities;
    expect(crush).toMatchObject({ id: 'jaw-crush', name: '巨顎重咬', castTime: 3, interruptible: false, target: 'currentTarget', responds: ['mitigate'] });
    expect(ambush).toMatchObject({ id: 'mud-ambush', name: '泥沼偷襲', castTime: 3, interruptible: false, target: 'lowestHpBack', responds: ['mitigate', 'heal'] });
    expect(leeches).toMatchObject({ id: 'call-leeches', name: '喚來水蛭', castTime: 0, target: 'self', responds: ['aoe'] });
    expect(leeches.effects).toEqual([{ type: 'summon', unitId: 'leech-swarm', count: 3 }]);
    expect(b.minions['leech-swarm'].name).toBe('水蛭群');
  });
  it('7-1 的提示不提勇氣一擊、技能或連攜', () => {
    for (const text of [...b.info.tips, ...b.abilities.map((a) => a.hint)]) expect(text).not.toMatch(/勇氣一擊|連攜/);
  });
  it('7-1 有困難列,但沒有變身', () => {
    expect(HARD_BOSSES['bog-crocodile']).toEqual({ hpMult: 1.495, atkMult: 1.725, minionHpMult: 1.3, minionAtkMult: 2.3, cooldownMult: 0.85, attackIntervalMult: 1 });
  });
  it('7-1 的模擬隊伍只用打到這裡擁有的英雄', () => {
    const owned = ownedBefore();
    const parties = [DEFAULT_PARTIES['bog-crocodile'], ...OWNED_PARTIES['bog-crocodile']];
    expect(OWNED_PARTIES['bog-crocodile']).toHaveLength(2);
    for (const ids of parties) {
      expect(new Set(ids).size).toBe(5);
      for (const id of ids) expect(owned.has(id), id).toBe(true);
    }
  });
  it('第七章名稱兩種語言都有', () => {
    expect(chapterTitle(7)).toBe('第七章・毒沼');
    setLang('en');
    expect(chapterTitle(7)).toBe('Chapter 7: Poison Mire');
    expect(b.name).toBe('Bog Crocodile');
    setLang('zh-Hant');
  });
});

describe('7-2 黏黏小史萊姆', async () => {
  const { OWNED_PARTIES, HARD_PARTIES } = await import('../../tools/sim/hard.mjs');
  const { CH7_SKILLED_PARTIES } = await import('../../tools/sim/ch7.mjs');
  const { HARD_BOSSES } = await import('../../src/data/hard.js');
  const { partyCoverage } = await import('../../src/game/party.js');
  const b = BOSS_BY_ID['sticky-slime'];
  const ownedBefore = () => {
    const upTo = BOSSES.slice(0, BOSSES.findIndex((x) => x.id === 'sticky-slime') + 1);
    return new Set([...HEROES.filter((h) => h.starter).map((h) => h.id), ...upTo.map((x) => x.rewards.unlockHero).filter(Boolean)]);
  };
  const allParties = () => [DEFAULT_PARTIES['sticky-slime'], ...CH7_SKILLED_PARTIES['sticky-slime'], ...HARD_PARTIES['sticky-slime'], ...OWNED_PARTIES['sticky-slime']];

  it('排在 7-1 後面,資料檢查通過', () => {
    expect(BOSSES.map((x) => x.id).slice(-3, -1)).toEqual(['bog-crocodile', 'sticky-slime']);
    expect(b).toMatchObject({ stage: '7-2', chapter: 7, chapterBoss: false, recommendedLevel: 33 });
    expect(b.base).toMatchObject({ hp: 68400, atk: 409, attackInterval: 1.8, mitigation: { physical: 0.2, magic: 0.2 }, damageType: 'magic' });
    expect(b.info.required).toEqual(['interrupt', 'cleanse', 'burst']);
    expect(b.info.recommendedRoles).toEqual(['assassin', 'support', 'marksman']);
    expect(b.star3).toMatchObject({ type: 'allAbilityUsesCountered', abilityId: 'gulp', outcome: 'interrupted' });
    expect(b.rewards).toEqual({ xp: 2950, skillPoints: 2, unlockFeature: 'skillVariants' });
    expect(validateBoss(b, heroIds)).toEqual([]);
  });
  it('三個招式:咕嚕吞噬、黏黏液、果凍外殼', () => {
    const [gulp, goo, shell] = b.abilities;
    expect(gulp).toMatchObject({ id: 'gulp', name: '咕嚕吞噬', trigger: { type: 'interval', every: 18, first: 10 }, castTime: 3, interruptible: true, target: 'allHeroes', responds: ['interrupt'] });
    expect(gulp.effects).toEqual([{ type: 'damage', power: 2.5, damageType: 'magic' }]);
    expect(goo).toMatchObject({ id: 'sticky-goo', name: '黏黏液', trigger: { type: 'interval', every: 18, first: 13 }, castTime: 2.5, interruptible: false, target: 'topAtkNonCleanser', responds: ['cleanse'] });
    expect(goo.effects).toEqual([{ type: 'status', kind: 'seal', value: 0, duration: 8, cleansable: true }]);
    expect(shell).toMatchObject({ id: 'jelly-shell', name: '果凍外殼', trigger: { type: 'interval', every: 22, first: 16 }, castTime: 0, target: 'self', responds: ['burst'] });
    expect(shell.effects).toEqual([{ type: 'bossShield', percentMaxHp: 0.06, duration: 7, onExpire: [{ type: 'damage', power: 1.5, damageType: 'magic' }] }]);
  });
  it('提示與招式說明不提技能、變體、連攜或勇氣一擊', () => {
    for (const text of [...b.info.tips, ...b.info.traits, ...b.abilities.map((a) => a.hint)]) expect(text).not.toMatch(/技能|變體|連攜|勇氣一擊/);
  });
  it('有困難列,沒有變身', () => {
    expect(HARD_BOSSES['sticky-slime']).toEqual({ hpMult: 1.3, atkMult: 2.85, cooldownMult: 0.85, attackIntervalMult: 1 });
  });
  it('模擬隊伍只用打到這裡擁有的英雄,且涵蓋打斷、解除、爆發', () => {
    const owned = ownedBefore();
    expect(CH7_SKILLED_PARTIES['sticky-slime']).toHaveLength(2);
    expect(HARD_PARTIES['sticky-slime']).toHaveLength(2);
    expect(OWNED_PARTIES['sticky-slime']).toHaveLength(2);
    for (const ids of allParties()) {
      expect(new Set(ids).size).toBe(5);
      for (const id of ids) expect(owned.has(id), id).toBe(true);
      expect(partyCoverage(ids, b).missingRequired, ids.join()).toEqual([]);
    }
  });
  it('兩種語言都有名稱', async () => {
    const { setLang } = await import('../../src/i18n/index.js');
    setLang('en');
    expect(b.name).toBe('Sticky Slime');
    expect(b.abilities[0].name).toBe('Big Gulp');
    setLang('zh-Hant');
    expect(b.name).toBe('黏黏小史萊姆');
  });
});

describe('7-3 瘟疫之主', async () => {
  const { OWNED_PARTIES, HARD_PARTIES } = await import('../../tools/sim/hard.mjs');
  const { CH7_SKILLED_PARTIES, CH7_PLAGUE_PARTIES } = await import('../../tools/sim/ch7.mjs');
  const { HARD_BOSSES } = await import('../../src/data/hard.js');
  const { partyCoverage } = await import('../../src/game/party.js');
  const { HERO_BY_ID } = await import('../../src/data/heroes.js');
  const { COMBOS } = await import('../../src/data/combos.js');
  const b = BOSS_BY_ID['plague-matron'];
  const ID = 'plague-matron';
  const noJaguar = (ids) => ids.every((id) => id !== 'swamp-jaguar');
  const allParties = () => [DEFAULT_PARTIES[ID], ...CH7_SKILLED_PARTIES[ID], ...HARD_PARTIES[ID], ...OWNED_PARTIES[ID]];
  const cleanses = (r) => r.includes('cleanse');
  // every way a party could cleanse: quick and ultimate skills, the variant skill, and a combo whose two heroes are both present
  const skillCleansers = (ids, withVariants) => ids.filter((id) => HERO_BY_ID[id].skills.some((s) => cleanses(s.responds))
    || (withVariants && HERO_BY_ID[id].variant && cleanses(HERO_BY_ID[id].variant.responds)));
  const comboCleansers = (ids) => COMBOS.filter((c) => c.heroes.every((id) => ids.includes(id)) && cleanses(c.responds));

  it('排在 7-2 後面,是第七章的章節王,資料檢查通過', () => {
    expect(BOSSES.map((x) => x.id).slice(-3)).toEqual(['bog-crocodile', 'sticky-slime', ID]);
    expect(b).toMatchObject({ stage: '7-3', chapter: 7, chapterBoss: true, recommendedLevel: 35 });
    expect(b.base).toMatchObject({ hp: 98400, atk: 400, attackInterval: 2.2, mitigation: { physical: 0.2, magic: 0.2 }, damageType: 'magic' });
    expect(b.info.required).toEqual(['cleanse', 'mitigate']);
    expect(b.info.recommendedRoles).toEqual(['support', 'tank', 'mage']);
    expect(b.minions).toEqual({});
    expect(b.star3).toMatchObject({ type: 'noStatusSpread', kind: 'plague' });
    expect(b.rewards).toMatchObject({ xp: 3200, skillPoints: 3, liftsLevelCap: true });
    expect(validateBoss(b, heroIds)).toEqual([]);
  });
  it('兩個招式:瘟疫之觸、瘴氣大潮', () => {
    const [touch, surge] = b.abilities;
    expect(touch).toMatchObject({ id: 'plague-touch', name: '瘟疫之觸', trigger: { type: 'interval', every: 20, first: 6 }, castTime: 2.5, interruptible: false, target: 'lowestHpBack', responds: ['cleanse'] });
    expect(touch.effects).toEqual([{ type: 'status', kind: 'plague', value: 0.25, cleansable: true, spread: { every: 6, growth: 1.25 } }]);
    expect(surge).toMatchObject({ id: 'miasma-surge', name: '瘴氣大潮', nuke: true, trigger: { type: 'interval', every: 24, first: 15 }, castTime: 3, interruptible: false, target: 'allHeroes', responds: ['mitigate', 'heal'] });
    expect(surge.effects).toEqual([{ type: 'damage', power: 2.4, damageType: 'magic', bonusIfStatus: { kind: 'plague', mult: 1.5 } }]);
  });
  it('提示與招式說明不提技能、變體、連攜或勇氣一擊', () => {
    for (const text of [...b.info.tips, ...b.info.traits, ...b.abilities.map((a) => a.hint)]) expect(text).not.toMatch(/技能|變體|連攜|勇氣一擊/);
  });
  it('困難列:半血變身,第二階段加上腐花綻放', () => {
    const row = HARD_BOSSES[ID];
    expect(row).toMatchObject({ hpMult: 0.935, atkMult: 1.08, cooldownMult: 0.85, attackIntervalMult: 1, phases: [1, 0.5] });
    expect(row.phaseStats).toEqual({ 2: { atkMult: 1.3, attackInterval: 2.0, abilities: { 'plague-touch': { every: 15 } } } });
    expect(row.abilities).toEqual([expect.objectContaining({
      id: 'rot-bloom', phase: 2, trigger: { type: 'interval', every: 18, first: 5 }, castTime: 2.5, interruptible: false,
      target: 'topAtkNonCleanser', responds: ['cleanse'],
      effects: b.abilities.find((a) => a.id === 'plague-touch').effects, // same plague as the touch: a bloom must not downgrade a carrier
    })]);
  });
  it('獎勵:章節王提高等級上限,救援台詞有兩種語言', async () => {
    const { setLang } = await import('../../src/i18n/index.js');
    setLang('en');
    expect(b.name).toBe('Plague Matron');
    expect(b.rescue).toBe('The jaguar is free! She joins your party.');
    setLang('zh-Hant');
    expect(b.name).toBe('瘟疫之主');
    expect(b.rescue).toBe('美洲豹得救了!牠決定跟著你們一起冒險。');
    expect(BOSS_BY_ID['sticky-slime'].rescue).toBeUndefined();
  });
  it('模擬隊伍只用打到這裡擁有的英雄,且涵蓋解除與減傷', () => {
    expect(CH7_SKILLED_PARTIES[ID]).toHaveLength(2);
    expect(HARD_PARTIES[ID]).toHaveLength(2);
    expect(OWNED_PARTIES[ID]).toHaveLength(2);
    for (const ids of allParties()) {
      expect(new Set(ids).size).toBe(5);
      expect(noJaguar(ids), ids.join()).toBe(true);
      for (const id of ids) expect(HERO_BY_ID[id], id).toBeDefined();
      expect(partyCoverage(ids, b).missingRequired, ids.join()).toEqual([]);
    }
  });
  describe('瘟疫檢查用的三組隊伍', () => {
    const { variantCleanse, noCleanse, withCleanse } = CH7_PLAGUE_PARTIES;
    const save = (variants) => {
      const base = createNewSave(0);
      const heroes = { ...base.heroes };
      for (const id of variants) heroes[id] = { ...heroes[id], unlocked: true, useVariant: true };
      return { ...base, heroes, features: { ...base.features, skillVariants: true } };
    };
    it('variantCleanse:沒有原生快速解除(極光神諭、破咒者),解除來自某位起始英雄的變體,隊上有不解除的補師', () => {
      const { partyIds, skillVariants } = variantCleanse;
      expect(new Set(partyIds).size).toBe(5);
      expect(partyIds).not.toContain('aurora-oracle');
      expect(partyIds).not.toContain('curse-breaker');
      expect(skillVariants).toHaveLength(1);
      expect(HERO_BY_ID[skillVariants[0]].starter).toBe(true);
      expect(partyIds).toContain(skillVariants[0]);
      expect(partyIds.filter((id) => cleanses(HERO_BY_ID[id].skills[0].responds))).toEqual([]); // no native quick cleanse
      expect(skillCleansers(partyIds, true)).toEqual(expect.arrayContaining(skillVariants));
      const healers = partyIds.filter((id) => HERO_BY_ID[id].skills.some((s) => s.responds.includes('heal')));
      expect(healers.some((id) => !skillCleansers([id], true).length)).toBe(true); // a healer that does not cleanse
      expect(comboCleansers(partyIds)).toEqual([]);
      expect(HERO_BY_ID[skillVariants[0]].variant.responds).toContain('cleanse');
      expect(partyCoverage(partyIds, b, save(skillVariants)).missingRequired).toEqual([]);
    });
    it('noCleanse:沒有任何解除(快速、大招、連攜、變體)', () => {
      expect(new Set(noCleanse.partyIds).size).toBe(5);
      expect(skillCleansers(noCleanse.partyIds, true)).toEqual([]);
      expect(comboCleansers(noCleanse.partyIds)).toEqual([]);
      for (const id of ['dawn-priest', 'forest-guardian', 'glacier-paladin', 'aurora-oracle', 'curse-breaker']) expect(noCleanse.partyIds).not.toContain(id);
    });
    it('withCleanse:只把 noCleanse 的一位換成極光神諭', () => {
      expect(withCleanse.partyIds).toContain('aurora-oracle');
      const kept = noCleanse.partyIds.filter((id) => withCleanse.partyIds.includes(id));
      expect(kept).toHaveLength(4);
      expect(withCleanse.partyIds).toHaveLength(5);
    });
  });
});
