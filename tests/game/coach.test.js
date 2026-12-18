import { describe, it, expect } from 'vitest';
import { getNeeds, getResponseSkills, getCoachPrompt, getCoolingResponseSkills } from '../../src/game/coach.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { resolveBossDef } from '../../src/game/difficulty.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'self', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, name, small, ult, over = {}) => heroDef({ id, name, skills: [skill(small), skill({ cooldown: 20, ...ult })], base: { attackInterval: 999 }, ...over });
const smash = { id: 'smash', name: '重擊', hint: 'h', trigger: { type: 'interval', every: 30, first: 1 }, castTime: 3,
  interruptible: false, target: 'currentTarget', responds: ['mitigate'], effects: [{ type: 'damage', power: 1 }] };
const casting = (heroes) => run(battle({ heroes, boss: bossDef({ abilities: [smash], base: { attackInterval: 999 } }) }), 1.2).state;
const knight = hero('k', '騎士', { name: '聖盾', responds: ['mitigate'] }, { name: '結界', responds: ['mitigate'] }, { role: 'tank' });
const priest = hero('p', '祭司', { name: '治癒', responds: ['heal'] }, {}, { role: 'support' });

describe('getNeeds', () => {
  it('平靜時沒有需求', () => { expect(getNeeds(battle({ heroes: [knight] }))).toEqual([]); });
  it('讀條時取該招的 responds', () => { expect(getNeeds(casting([knight]))).toEqual(['mitigate']); });
  it('有英雄血量危險時需要 heal,排在讀條之後', () => {
    const s = casting([knight, priest]);
    const hurt = { ...s, heroes: s.heroes.map((h) => (h.id === 'k' ? { ...h, hp: 100 } : h)) };
    expect(getNeeds(hurt)).toEqual(['mitigate', 'heal']);
  });
});

describe('getCoachPrompt', () => {
  it('讀條時提示能應對的技能,小招優先', () => {
    expect(getCoachPrompt(casting([knight]))).toEqual({ heroId: 'k', skillIndex: 0, need: 'mitigate', text: '現在按騎士的【聖盾】!' });
  });
  it('小招冷卻中改提示大招', () => {
    const s = casting([knight]);
    const cooling = { ...s, heroes: s.heroes.map((h) => ({ ...h, cooldowns: [5, 0] })) };
    expect(getCoachPrompt(cooling)).toMatchObject({ skillIndex: 1, text: '現在按騎士的【結界】!' });
  });
  it('最優先的需求沒人能應對時,提示下一個需求', () => {
    const s = casting([priest, heroDef({ id: 'x', role: 'tank', base: { attackInterval: 999 } })]);
    const hurt = { ...s, heroes: s.heroes.map((h) => (h.id === 'x' ? { ...h, hp: 100 } : h)) };
    expect(getCoachPrompt(hurt)).toMatchObject({ heroId: 'p', need: 'heal' });
  });
  it('沒有需求、沒有可用技能、能應對的英雄已倒下時,回傳 null', () => {
    expect(getCoachPrompt(battle({ heroes: [knight] }))).toBeNull();
    const s = casting([knight]);
    expect(getCoachPrompt({ ...s, heroes: s.heroes.map((h) => ({ ...h, cooldowns: [5, 5] })) })).toBeNull();
    expect(getCoachPrompt({ ...s, heroes: s.heroes.map((h) => ({ ...h, hp: 0, alive: false })) })).toBeNull();
  });
});

describe('getResponseSkills', () => {
  it('列出所有可用且對得上需求的技能', () => {
    expect(getResponseSkills(casting([knight, priest]))).toEqual([{ heroId: 'k', skillIndex: 0 }, { heroId: 'k', skillIndex: 1 }]);
  });
});

describe('getCoachPrompt with a sealed hero', () => {
  const sealHero = (state, id) => ({ ...state, heroes: state.heroes.map((h) => (h.id === id ? { ...h, statuses: [{ kind: 'seal', value: 0, remaining: 8, cleansable: true }] } : h)) });
  const knight2 = hero('k2', '騎士二', { name: '二盾', responds: ['mitigate'] }, {}, { role: 'tank' });
  it('does not name or highlight a sealed hero when they are the only responder', () => {
    const s = sealHero(casting([knight, priest]), 'k');
    expect(getCoachPrompt(s)).toBeNull();
    expect(getResponseSkills(s)).toEqual([]);
  });
  it('picks another eligible hero when the first responder is sealed', () => {
    const s = sealHero(casting([knight, knight2]), 'k');
    expect(getCoachPrompt(s)).toMatchObject({ heroId: 'k2', skillIndex: 0 });
    expect(getResponseSkills(s).every((r) => r.heroId === 'k2')).toBe(true);
  });
});


const ambush = { ...smash, id: 'ambush', target: 'lowestHpBack', responds: ['mitigate', 'heal'] };
const cage = { id: 'cage', name: '牢籠', hint: 'h', trigger: { type: 'interval', every: 30, first: 1 }, castTime: 3,
  interruptible: false, target: 'topAtkNonCleanser', responds: ['cleanse'], effects: [{ type: 'status', kind: 'seal', value: 0, duration: 8, cleansable: true }] };
const castingWith = (ability, heroes) => run(battle({ heroes, boss: bossDef({ abilities: [ability], base: { attackInterval: 999 } }) }), 1.2).state;
const mage = hero('m', '術士', { name: '結界', target: 'allAllies', responds: ['mitigate'] }, {}, { role: 'mage' });
const singer = hero('s', '詩人', { name: '小調', target: 'lowestAlly', responds: ['mitigate', 'heal'] }, {}, { role: 'support' });
const cleanser = hero('c', '弓手', { name: '破咒', target: 'allAllies', responds: ['cleanse'] }, {}, { role: 'marksman' });

describe('第四章招式的提示', () => {
  it('暗影突襲:不叫坦克對自己開盾,改提示碰得到後排的全隊技能', () => {
    const s = castingWith(ambush, [knight, singer, mage]);
    expect(getCoachPrompt(s)).toMatchObject({ heroId: 'm', skillIndex: 0, need: 'mitigate' });
    expect(getResponseSkills(s)).not.toContainEqual({ heroId: 'k', skillIndex: 0 });
  });
  it('暗影突襲:最低血量技能只在剛好選中被點名者時才提示', () => {
    const base = castingWith(ambush, [knight, singer]);
    const hurt = (id) => ({ ...base, heroes: base.heroes.map((h) => (h.id === id ? { ...h, hp: h.maxHp - 1 } : h)) });
    expect(base.boss.cast.targetIds).toEqual(['s']);
    expect(getCoachPrompt(hurt('s'))).toMatchObject({ heroId: 's', skillIndex: 0 });
    expect(getResponseSkills(hurt('k'))).not.toContainEqual({ heroId: 's', skillIndex: 0 });
  });
  it('虛空牢籠讀條時不提示解除,有人被封印後才提示', () => {
    const s = castingWith(cage, [knight, cleanser]);
    expect(getNeeds(s)).toEqual([]);
    expect(getCoachPrompt(s)).toBeNull();
    const sealed = { ...s, heroes: s.heroes.map((h) => (h.id === 'k' ? { ...h, statuses: [{ kind: 'seal', value: 0, remaining: 8, cleansable: true }] } : h)) };
    expect(getCoachPrompt(sealed)).toMatchObject({ heroId: 'c', need: 'cleanse' });
  });
  it('第一到第三章的單體招式提示不變(騎士聖盾仍排第一)', () => {
    expect(getCoachPrompt(casting([knight, mage]))).toMatchObject({ heroId: 'k', skillIndex: 0 });
  });
});

describe('getCoolingResponseSkills', () => {
  const cooling = (state, ids) => ({ ...state, heroes: state.heroes.map((h) => (ids.includes(h.id) ? { ...h, cooldowns: [5, 5] } : h)) });
  it('讀條時列出對得上、但還在冷卻的技能', () => {
    expect(getCoolingResponseSkills(cooling(casting([knight, priest]), ['k']))).toEqual([{ heroId: 'k', skillIndex: 0 }, { heroId: 'k', skillIndex: 1 }]);
  });
  it('轉好的技能不列(它們已經在 getResponseSkills 裡)', () => {
    expect(getCoolingResponseSkills(casting([knight, priest]))).toEqual([]);
  });
  it('沒有讀條時不列,血量危險的補血需求也不算', () => {
    const calm = cooling(battle({ heroes: [knight, priest] }), ['p']);
    const hurt = { ...calm, heroes: calm.heroes.map((h) => (h.id === 'k' ? { ...h, hp: 100 } : h)) };
    expect(getCoolingResponseSkills(hurt)).toEqual([]);
  });
  it('虛空牢籠:有人被封印後,還在冷卻的解除技能要列', () => {
    const s0 = castingWith(cage, [knight, cleanser]);
    const sealed = { ...s0, boss: { ...s0.boss, cast: null }, heroes: s0.heroes.map((h) => (h.id === 'k'
      ? { ...h, statuses: [{ kind: 'seal', value: 0, remaining: 8, cleansable: true }] }
      : { ...h, cooldowns: [5, 5] })) };
    expect(getCoolingResponseSkills(sealed)).toEqual([{ heroId: 'c', skillIndex: 0 }]);
  });
  it('魔王開盾時,還在冷卻的爆發技能要列', () => {
    const blaster = hero('b', '刺客', { name: '爆', target: 'focus', responds: ['burst'] }, {}, { role: 'assassin' });
    const s0 = cooling(battle({ heroes: [knight, blaster] }), ['b']);
    const shielded = { ...s0, boss: { ...s0.boss, shield: { hp: 100, max: 100, remaining: 5 } } };
    expect(getCoolingResponseSkills(shielded)).toEqual([{ heroId: 'b', skillIndex: 0 }]);
  });
  it('倒下或被封印的英雄不列', () => {
    const s = cooling(casting([knight]), ['k']);
    expect(getCoolingResponseSkills({ ...s, heroes: s.heroes.map((h) => ({ ...h, alive: false, hp: 0 })) })).toEqual([]);
    expect(getCoolingResponseSkills({ ...s, heroes: s.heroes.map((h) => ({ ...h, statuses: [{ kind: 'seal', value: 0, remaining: 8, cleansable: true }] })) })).toEqual([]);
  });
  it('暗影突襲:碰不到被點名者的冷卻技能不列', () => {
    const s = cooling(castingWith(ambush, [knight, singer, mage]), ['k', 'm']);
    expect(getCoolingResponseSkills(s)).toContainEqual({ heroId: 'm', skillIndex: 0 });
    expect(getCoolingResponseSkills(s)).not.toContainEqual({ heroId: 'k', skillIndex: 0 });
  });
});

describe('全隊必殺時的教練', async () => {
  const { COMBOS } = await import('../../src/data/combos.js');
  const { HERO_BY_ID } = await import('../../src/data/heroes.js');
  const wave = { ...smash, id: 'wave', name: '巨浪', target: 'allHeroes', nuke: true, responds: ['mitigate', 'heal'] };
  const realParty = ['shield-knight', 'dawn-priest', 'tide-warden', 'seraph-healer', 'forest-guardian'].map((id) => HERO_BY_ID[id]);
  const nukeCasting = (heroes) => run(battle({ heroes, boss: bossDef({ abilities: [wave], base: { attackInterval: 999 } }) }), 1.2).state;

  it('巨浪讀條時,全隊技能排在自己用、補最低血的技能前面', () => {
    const state = nukeCasting(realParty);
    const targetOf = ({ heroId, skillIndex }) => state.heroes.find((h) => h.id === heroId).def.skills[skillIndex].target;
    const order = getResponseSkills(state).map(targetOf);
    expect(order.length).toBeGreaterThan(2);
    const lastTeam = order.lastIndexOf('allAllies');
    const firstOther = order.findIndex((t) => t !== 'allAllies');
    expect(lastTeam).toBeLessThan(firstOther);
  });
  it('5 秒的最終巨浪:讀條剩 3 秒以上不提示防守,剩 3 秒內才提示', () => {
    const long = { ...wave, id: 'final', castTime: 5 };
    const start = battle({ heroes: realParty, boss: bossDef({ abilities: [long], base: { attackInterval: 999 } }) });
    const early = run(start, 1.5).state;
    expect(early.boss.cast.remaining).toBeGreaterThan(3);
    const answers = (state) => getResponseSkills(state)
      .filter(({ heroId, skillIndex }) => state.heroes.find((h) => h.id === heroId).def.skills[skillIndex].responds.some((r) => long.responds.includes(r)));
    expect(answers(early)).toEqual([]);
    const late = run(early, 2.5).state;
    expect(late.boss.cast.remaining).toBeLessThanOrEqual(3);
    expect(answers(late).length).toBeGreaterThan(0);
  });
  it('教練的提示從不提到連攜', () => {
    const states = [nukeCasting(realParty), casting(realParty), battle({ heroes: realParty })];
    for (const state of states) {
      const text = getCoachPrompt(state)?.text ?? '';
      for (const c of COMBOS) expect(text).not.toContain(c.name);
    }
  });
});

describe('困難模式全隊必殺時的教練', async () => {
  const { HERO_BY_ID } = await import('../../src/data/heroes.js');
  const party = ['shield-knight', 'dawn-priest', 'tide-warden', 'seraph-healer', 'forest-guardian'].map((id) => HERO_BY_ID[id]);
  it.each([['void-mage', 'void-collapse'], ['fallen-angel', 'final-judgment']])('%s:%s 讀條時提示全隊防守技能', (bossId, abilityId) => {
    const boss = resolveBossDef(BOSS_BY_ID[bossId], { difficulty: 'hard', teamLevel: BOSS_BY_ID[bossId].recommendedLevel });
    const state = battle({ heroes: party, boss });
    state.boss.phase = 2;
    state.boss.cast = { abilityId, remaining: 2, total: 3, targetIds: state.heroes.map((h) => h.id), healedIds: [], otherIds: [], coveredIds: [] };
    const prompt = getCoachPrompt(state);
    expect(prompt).not.toBeNull();
    expect(state.heroes.find((h) => h.id === prompt.heroId).def.skills[prompt.skillIndex].target).toBe('allAllies');
    expect(['mitigate', 'heal']).toContain(prompt.need);
  });
});

describe('瘟疫的應對', () => {
  const cleanser = hero('c', '淨化者', { name: '淨化', responds: ['cleanse'], target: 'allAllies', effects: [{ type: 'cleanse' }] }, {}, { role: 'support' });
  const plague = { kind: 'plague', value: 0.1, remaining: 0, cleansable: true, sourceAtk: 100, sourceId: 'boss', spreadEvery: 6, spreadTimer: 6, growth: 1.25, generation: 0 };
  it('有英雄帶瘟疫時需要 cleanse,可用的解除技能發亮', () => {
    const s = battle({ heroes: [knight, cleanser] });
    const sick = { ...s, heroes: s.heroes.map((h) => (h.id === 'k' ? { ...h, statuses: [plague] } : h)) };
    expect(getNeeds(sick)).toContain('cleanse');
    expect(getResponseSkills(sick)).toContainEqual({ heroId: 'c', skillIndex: 0 });
  });

  const touch = { id: 'plague-touch', hint: 'h', trigger: { type: 'interval', every: 30, first: 1 }, castTime: 2.5,
    interruptible: false, target: 'lowestHpBack', responds: ['cleanse'],
    effects: [{ type: 'status', kind: 'plague', value: 0.1, cleansable: true, spread: { every: 6, growth: 1.25 } }] };
  const touching = (heroes) => run(battle({ heroes, boss: bossDef({ abilities: [touch], base: { attackInterval: 999 } }) }), 1.2).state;
  it('瘟疫之觸讀條時不要求解除(瘟疫要讀條結束才上身,現在解除只是白費)', () => {
    const s = touching([knight, cleanser]);
    expect(s.boss.cast?.abilityId).toBe('plague-touch');
    expect(getNeeds(s)).not.toContain('cleanse');
    expect(getResponseSkills(s)).toEqual([]);
    expect(getCoachPrompt(s)).toBeNull();
  });
  it('瘟疫上身後(讀條中也一樣)有英雄帶瘟疫就要求解除', () => {
    const s = touching([knight, cleanser]);
    const sick = { ...s, heroes: s.heroes.map((h) => (h.id === 'k' ? { ...h, statuses: [plague] } : h)) };
    expect(getNeeds(sick)).toContain('cleanse');
    expect(getCoachPrompt(sick)).toMatchObject({ heroId: 'c', need: 'cleanse' });
  });
  it('第一到六章的 [heal, cleanse] 讀條需求維持不變', () => {
    const wave = { ...smash, id: 'wave', responds: ['heal', 'cleanse'] };
    const s = run(battle({ heroes: [knight, cleanser], boss: bossDef({ abilities: [wave], base: { attackInterval: 999 } }) }), 1.2).state;
    expect(getNeeds(s)).toEqual(['heal', 'cleanse']);
  });
});
