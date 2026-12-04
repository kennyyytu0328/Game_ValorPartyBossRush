import { describe, it, expect } from 'vitest';
import { getNeeds, getResponseSkills, getCoachPrompt } from '../../src/game/coach.js';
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

