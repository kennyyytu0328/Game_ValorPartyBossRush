import { describe, it, expect } from 'vitest';
import { dealDamage } from '../../src/engine/damage.js';
import { addStatus } from '../../src/engine/statuses.js';
import { GUARD_MAX_SHARE, guardSplit } from '../../src/engine/guard.js';
import { STATUS_KINDS } from '../../src/data/vocab.js';
import { validateHero } from '../../src/data/validate.js';
import { HEROES, HERO_BY_ID as HERO_BY_ID_REAL } from '../../src/data/heroes.js';
import { heroDef, bossDef, battle, run } from '../fixtures.js';

const quiet = { attackInterval: 999 };
const guardian = (over = {}) => heroDef({ id: 'g', role: 'tank', base: quiet, ...over });
const ally = (over = {}) => heroDef({ id: 'a', role: 'mage', base: quiet, ...over });
const quietBoss = () => bossDef({ base: { attackInterval: 999, atk: 100 } });
const guardStatus = (value, guardianId = 'g', remaining = 5) => ({
  kind: 'guard', value, remaining, guardianId, sourceId: guardianId, cleansable: false, sourceAtk: 0,
});

function setup({ g = guardian(), a = ally(), share = 0.3 } = {}) {
  const state = battle({ heroes: [g, a], boss: quietBoss() });
  const [gu, al] = state.heroes;
  if (share !== null) addStatus(al, guardStatus(share));
  return { state, gu, al, bossUnit: state.enemies[0] };
}
const hit = (state, source, target, power = 1, extra = {}) => dealDamage(state, {
  source, target, power, damageType: 'physical', cause: 'attack', ...extra,
});

describe('guard status', () => {
  it('is a known status kind with a share cap of one half', () => {
    expect(STATUS_KINDS).toContain('guard');
    expect(GUARD_MAX_SHARE).toBe(0.5);
  });
  it('splits a hit 70/30 between the guarded ally and the guardian', () => {
    const { state, gu, al, bossUnit } = setup();
    const out = hit(state, bossUnit, al);
    expect(al.maxHp - al.hp).toBe(70);
    expect(gu.maxHp - gu.hp).toBe(30);
    expect(out.amount).toBe(100);
    expect(out.events.filter((e) => e.type === 'damage').map((e) => [e.targetId, e.amount])).toEqual([['a', 70], ['g', 30]]);
  });
  it("applies the guardian's own mitigation to its half", () => {
    const { state, gu, al, bossUnit } = setup();
    addStatus(gu, { kind: 'mitigate', value: 0.5, remaining: 5, cleansable: false, sourceId: 'g', sourceAtk: 0 });
    hit(state, bossUnit, al);
    expect(gu.maxHp - gu.hp).toBe(15);
    expect(al.maxHp - al.hp).toBe(70);
  });
  it('an immune guardian takes nothing of its half', () => {
    const { state, gu, al, bossUnit } = setup();
    addStatus(gu, { kind: 'immune', value: 0, remaining: 5, cleansable: false, sourceId: 'g', sourceAtk: 0 });
    hit(state, bossUnit, al);
    expect(gu.hp).toBe(gu.maxHp);
    expect(al.maxHp - al.hp).toBe(70);
  });
  it('a dead guardian redirects nothing', () => {
    const { state, gu, al, bossUnit } = setup();
    gu.alive = false;
    expect(guardSplit(state, al, 'physical')).toBeNull();
    hit(state, bossUnit, al);
    expect(al.maxHp - al.hp).toBe(100);
  });
  it('an immune guarded ally takes nothing and redirects nothing', () => {
    const { state, gu, al, bossUnit } = setup();
    addStatus(al, { kind: 'immune', value: 0, remaining: 5, cleansable: false, sourceId: 'x', sourceAtk: 0 });
    hit(state, bossUnit, al);
    expect(al.hp).toBe(al.maxHp);
    expect(gu.hp).toBe(gu.maxHp);
  });
  it('a guard pointing at its own holder does nothing', () => {
    const { state, gu, bossUnit } = setup({ share: null });
    addStatus(gu, guardStatus(0.3, 'g'));
    expect(guardSplit(state, gu, 'physical')).toBeNull();
    hit(state, bossUnit, gu);
    expect(gu.maxHp - gu.hp).toBe(100);
  });
  it('the redirected half is never split again (no recursion through a guarded guardian)', () => {
    const { state, gu, al, bossUnit } = setup();
    addStatus(gu, guardStatus(0.5, 'a'));
    hit(state, bossUnit, al);
    expect(al.maxHp - al.hp).toBe(70);
    expect(gu.maxHp - gu.hp).toBe(30);
  });
  it('a DoT tick on a guarded ally is shared too', () => {
    const { state, gu, al } = setup();
    addStatus(al, { kind: 'dot', value: 1, remaining: 5, cleansable: true, sourceId: 'boss', sourceAtk: 100, damageType: 'physical' });
    const { state: after } = run(state, 1.05);
    const [g2, a2] = after.heroes;
    expect(a2.maxHp - a2.hp).toBe(70);
    expect(g2.maxHp - g2.hp).toBe(30);
    expect(gu.id).toBe('g');
    expect(al.id).toBe('a');
  });
  it('iron-wall blocks the same total with or without guard', () => {
    const plain = battle({ heroes: [guardian(), ally()], boss: quietBoss() });
    Object.assign(plain, { formationId: 'iron-wall' });
    const { state, al, bossUnit } = setup();
    Object.assign(state, { formationId: 'iron-wall' });
    hit(plain, plain.enemies[0], plain.heroes[1], 10);
    hit(state, bossUnit, al, 10);
    expect(state.log.formation[0].damageBlocked).toBe(plain.log.formation[0].damageBlocked);
  });
  it('a skill that gives guard to all allies skips the caster and names it guardian', () => {
    const ult = {
      name: '潮汐守護', desc: '', cooldown: 22, target: 'allAllies', auto: false, responds: ['mitigate'], upgrades: [{}, {}],
      effects: [{ type: 'status', kind: 'guard', value: 0.3, duration: 5 }],
    };
    const small = { ...ult, name: 's', cooldown: 8, target: 'self', effects: [] };
    const g = guardian({ skills: [small, ult] });
    const state = battle({ heroes: [g, ally()], boss: quietBoss() });
    const { state: after } = run(state, 0.2, { 0: [{ type: 'cast', heroId: 'g', skillIndex: 1 }] });
    const [g2, a2] = after.heroes;
    expect(g2.statuses.some((s) => s.kind === 'guard')).toBe(false);
    expect(a2.statuses.find((s) => s.kind === 'guard')).toMatchObject({ value: 0.3, guardianId: 'g' });
  });
  it("tide-warden's ultimate guards every living ally but itself and mitigates itself", () => {
    const ids = ['tide-warden', 'star-mage', 'dawn-priest'];
    const state = battle({ heroes: ids.map((id) => HERO_BY_ID_REAL[id]), boss: quietBoss() });
    state.heroes[2].alive = false;
    state.heroes[2].hp = 0;
    const { state: after } = run(state, 0.2, { 0: [{ type: 'cast', heroId: 'tide-warden', skillIndex: 1 }] });
    const [tw, mage, priest] = after.heroes;
    expect(tw.statuses.some((s) => s.kind === 'guard')).toBe(false);
    expect(tw.statuses.some((s) => s.kind === 'mitigate')).toBe(true);
    expect(mage.statuses.find((s) => s.kind === 'guard')).toMatchObject({ guardianId: 'tide-warden' });
    expect(mage.statuses.some((s) => s.kind === 'mitigate')).toBe(false);
    expect(priest.statuses.some((s) => s.kind === 'guard')).toBe(false);
  });
  it('validation rejects a guard share above the cap or on a non-team skill', () => {
    const base = HEROES.find((h) => h.id === 'shield-knight');
    const withUlt = (ult) => ({ ...base, skills: [base.skills[0], { ...base.skills[1], ...ult }] });
    const ok = withUlt({ target: 'allAllies', effects: [{ type: 'status', kind: 'guard', value: 0.3, duration: 5 }] });
    expect(validateHero(ok)).toEqual([]);
    expect(validateHero(withUlt({ target: 'allAllies', effects: [{ type: 'status', kind: 'guard', value: 0.6, duration: 5 }] }))).not.toEqual([]);
    expect(validateHero(withUlt({ target: 'self', effects: [{ type: 'status', kind: 'guard', value: 0.3, duration: 5 }] }))).not.toEqual([]);
  });
});
