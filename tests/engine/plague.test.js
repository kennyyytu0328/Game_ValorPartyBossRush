import { describe, it, expect } from 'vitest';
import { applyEffects } from '../../src/engine/effects.js';
import { nextPlagueTarget } from '../../src/engine/plague.js';
import { step } from '../../src/engine/step.js';
import { TICK } from '../../src/engine/constants.js';
import { getNeeds, getResponseSkills } from '../../src/game/coach.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const PLAGUE = { type: 'status', kind: 'plague', value: 0.1, cleansable: true, spread: { every: 6, growth: 1.25 } };
const plagueBoss = (over = {}) => bossDef({
  base: { attackInterval: 999 },
  abilities: [{
    id: 'plague', name: '瘟疫', hint: 'h', trigger: { type: 'interval', every: 999, first: 0.1 }, castTime: 0,
    interruptible: false, target: 'currentTarget', responds: ['cleanse'], effects: [PLAGUE],
  }],
  ...over,
});
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'self', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const hero = (id, over = {}) => heroDef({
  id, skills: [skill({}), skill({ cooldown: 20 })], base: { attackInterval: 999 }, ...over,
});
const ids = ['a', 'b', 'c', 'd', 'e'];
const team = (n = 5) => ids.slice(0, n).map((id) => hero(id));
const cleanser = hero('c0', { skills: [skill({ target: 'allAllies', responds: ['cleanse'], effects: [{ type: 'cleanse' }] }), skill({ cooldown: 20 })] });
const plagueOf = (h) => h.statuses.find((s) => s.kind === 'plague');
const infected = (state) => state.heroes.filter((h) => plagueOf(h));
const spreads = (events) => events.filter((e) => e.type === 'plagueSpread');
const setHp = (state, hpById) => ({ ...state, heroes: state.heroes.map((h) => (h.id in hpById ? { ...h, hp: hpById[h.id] } : h)) });
const hurtTeam = () => setHp(battle({ heroes: team(), boss: plagueBoss() }), { a: 900, b: 800, c: 300, d: 700, e: 600 });

describe('瘟疫傳染', () => {
  it('約 6 秒後傳給血量比例最低的未中招英雄,數值 ×1.25、世代 1,原帶病者仍帶病', () => {
    const { state, events } = run(hurtTeam(), 6.5);
    const carriers = infected(state);
    expect(carriers.map((h) => h.id).sort()).toEqual(['a', 'c']);
    const [first, second] = [plagueOf(carriers[0]), plagueOf(carriers[1])];
    expect(first).toMatchObject({ value: 0.1, generation: 0, remaining: 0, cleansable: true });
    expect(second).toMatchObject({ generation: 1 });
    expect(second.value).toBeCloseTo(0.125);
    expect(spreads(events)).toHaveLength(1);
  });
  it('五人無解除:12 秒內至少四人中招,全員中招後不再有 plagueSpread', () => {
    const start = battle({ heroes: team(), boss: plagueBoss() });
    const mid = run(start, 12.5);
    expect(infected(mid.state).length).toBeGreaterThanOrEqual(4);
    const late = run(mid.state, 40);
    expect(infected(late.state)).toHaveLength(5);
    const lateAll = run(late.state, 30);
    expect(spreads(lateAll.events)).toHaveLength(0);
  });
  it('同一格到點的兩位帶病者傳給兩位不同英雄', () => {
    const base = run(hurtTeam(), 6.5).state;
    const aligned = {
      ...base,
      heroes: base.heroes.map((h) => (plagueOf(h) ? { ...h, statuses: h.statuses.map((s) => (s.kind === 'plague' ? { ...s, spreadTimer: TICK } : s)) } : h)),
    };
    const { state, events } = step(aligned, TICK);
    const hits = spreads(events);
    expect(hits).toHaveLength(2);
    expect(new Set(hits.map((e) => e.targetId)).size).toBe(2);
    expect(infected(state)).toHaveLength(4);
  });
  it('同一格兩位帶病者到點但只剩一位未中招:只傳一次,兩位的計時都重置', () => {
    const base = run(battle({ heroes: team(3), boss: plagueBoss() }), 6.5).state;
    expect(infected(base)).toHaveLength(2);
    const due = {
      ...base,
      heroes: base.heroes.map((h) => (plagueOf(h) ? { ...h, statuses: h.statuses.map((s) => (s.kind === 'plague' ? { ...s, spreadTimer: TICK } : s)) } : h)),
    };
    const { state, events } = step(due, TICK);
    expect(spreads(events)).toHaveLength(1);
    expect(infected(state)).toHaveLength(3);
    for (const h of due.heroes.filter(plagueOf)) {
      expect(plagueOf(state.heroes.find((x) => x.id === h.id)).spreadTimer).toBeCloseTo(6);
    }
  });
  it('帶病者在 5 秒倒下就不會傳染', () => {
    const s0 = run(battle({ heroes: team(), boss: plagueBoss() }), 5).state;
    const carrierId = infected(s0)[0].id;
    const killed = { ...s0, heroes: s0.heroes.map((h) => (h.id === carrierId ? { ...h, hp: 0, alive: false } : h)) };
    const { state, events } = run(killed, 12);
    expect(spreads(events)).toHaveLength(0);
    expect(infected(state).filter((h) => h.alive)).toHaveLength(0);
  });
  it('帶病者在 5 秒被解除就不會傳染,nextPlagueTarget 變成 null', () => {
    const s0 = run(battle({ heroes: [...team(3), cleanser], boss: plagueBoss() }), 5).state;
    expect(nextPlagueTarget(s0)).not.toBeNull();
    const cleansed = structuredClone(s0);
    applyEffects(cleansed, { source: cleansed.heroes[3], targets: cleansed.heroes, effects: [{ type: 'cleanse' }] });
    expect(infected(cleansed)).toHaveLength(0);
    expect(nextPlagueTarget(cleansed)).toBeNull();
    expect(spreads(run(cleansed, 12).events)).toHaveLength(0);
  });
  it('nextPlagueTarget 與下一次真的被傳染的英雄一致;全員中招時為 null', () => {
    const s0 = run(hurtTeam(), 5).state;
    const predicted = nextPlagueTarget(s0).id;
    const { events } = run(s0, 2);
    expect(spreads(events)[0].targetId).toBe(predicted);
    const all = run(battle({ heroes: team(2), boss: plagueBoss() }), 8).state;
    expect(nextPlagueTarget(all)).toBeNull();
  });
  it('血量比例相同時傳給陣列較前面的英雄', () => {
    const { events } = run(battle({ heroes: team(), boss: plagueBoss() }), 6.5);
    expect(spreads(events)[0].targetId).toBe('b');
  });
  it('無敵英雄不受瘟疫傷害但照樣傳染;無敵的未中招者仍會被傳染', () => {
    const immune = { kind: 'immune', value: 0, remaining: 999, cleansable: false };
    const s0 = battle({ heroes: team(2), boss: plagueBoss() });
    const withImmune = { ...s0, heroes: s0.heroes.map((h) => ({ ...h, statuses: [{ ...immune }] })) };
    const { state, events } = run(withImmune, 7);
    expect(state.heroes.every((h) => h.hp === h.maxHp)).toBe(true);
    expect(spreads(events)).toHaveLength(1);
    expect(infected(state)).toHaveLength(2);
  });
  it('瘟疫傷害每秒結算,擊倒時死因為 plague', () => {
    const solo = battle({ heroes: team(1), boss: plagueBoss() });
    expect(run(solo, 2.5).state.heroes[0].hp).toBe(1000 - 2 * 10);
    const dying = run(setHp(solo, { a: 15 }), 3).state;
    expect(dying.log.deaths).toEqual([expect.objectContaining({ heroId: 'a', cause: 'plague' })]);
  });
  it('60 秒後瘟疫仍在', () => {
    const state = run(battle({ heroes: team(1), boss: plagueBoss({ base: { hp: 1e9, attackInterval: 999 } }) }), 60).state;
    const s0 = { ...state, heroes: state.heroes.map((h) => ({ ...h, hp: 1e9, maxHp: 1e9 })) };
    expect(plagueOf(run(s0, 5).state.heroes[0])).toBeDefined();
  });
  it('JSON 複製後的感染狀態逐格一致', () => {
    const s0 = run(hurtTeam(), 8).state;
    const copy = JSON.parse(JSON.stringify(s0));
    expect(JSON.stringify(run(copy, 10).state)).toBe(JSON.stringify(run(s0, 10).state));
  });
  it('重新施放在帶病者身上:世代歸零、計時重置', () => {
    const s0 = run(hurtTeam(), 7).state;
    const second = s0.heroes.find((h) => plagueOf(h)?.generation === 1);
    const work = structuredClone(s0);
    applyEffects(work, { source: work.enemies[0], targets: [work.heroes.find((h) => h.id === second.id)], effects: [PLAGUE] });
    expect(plagueOf(work.heroes.find((h) => h.id === second.id))).toMatchObject({ generation: 0, spreadTimer: 6, value: 0.1 });
  });
});

describe('瘟疫統計與加成', () => {
  it('log.statusSpreads.plague 計次,plaguePeak 含魔王第一次施放', () => {
    const first = run(battle({ heroes: team(), boss: plagueBoss() }), 1);
    expect(first.state.log.plaguePeak).toBe(1);
    expect(first.state.log.statusSpreads.plague ?? 0).toBe(0);
    const later = run(first.state, 12);
    const count = spreads(later.events).length;
    expect(later.state.log.statusSpreads.plague).toBe(count);
    expect(later.state.log.plaguePeak).toBe(infected(later.state).length);
  });
  it('bonusIfStatus 對中招者 1.5 倍、其他人 1 倍', () => {
    const s0 = run(battle({ heroes: team(3), boss: plagueBoss() }), 0.5).state;
    const work = structuredClone(s0);
    const effects = [{ type: 'damage', power: 1, bonusIfStatus: { kind: 'plague', mult: 1.5 } }];
    const hpBefore = work.heroes.map((h) => h.hp);
    applyEffects(work, { source: work.enemies[0], targets: work.heroes, effects });
    const lost = work.heroes.map((h, i) => hpBefore[i] - h.hp);
    const idx = work.heroes.findIndex((h) => plagueOf(h));
    const other = lost.find((_, i) => i !== idx);
    expect(lost[idx]).toBe(Math.round(other * 1.5));
  });
});

describe('瘟疫的應對提示', () => {
  const state = () => battle({ heroes: [...team(2), cleanser], boss: plagueBoss() });
  it('帶病時 getNeeds 含 cleanse,可用的解除技能發亮', () => {
    const s = run(state(), 0.5).state;
    expect(getNeeds(s)).toContain('cleanse');
    expect(getResponseSkills(s)).toContainEqual({ heroId: 'c0', skillIndex: 0 });
  });
});
