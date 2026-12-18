import { describe, it, expect } from 'vitest';
import { validateHero, validateEffect, validateHardBosses, validateHardRows } from '../../src/data/validate.js';
import { HEROES } from '../../src/data/heroes.js';

const valid = () => structuredClone(HEROES[0]);

describe('validateEffect', () => {
  it('不認得的 type 回報錯誤', () => {
    expect(validateEffect({ type: 'explode' })).not.toEqual([]);
  });
  it('damage 缺 power 回報錯誤', () => {
    expect(validateEffect({ type: 'damage' })).not.toEqual([]);
  });
  it('status 的 kind 必須在 STATUS_KINDS 內', () => {
    expect(validateEffect({ type: 'status', kind: 'sleepy', value: 1, duration: 1 })).not.toEqual([]);
    expect(validateEffect({ type: 'status', kind: 'slow', value: 0.3, duration: 5 })).toEqual([]);
  });
});

describe('validateEffect: plague 與 bonusIfStatus', () => {
  const plague = (over = {}) => ({ type: 'status', kind: 'plague', value: 0.1, cleansable: true, spread: { every: 6, growth: 1.25 }, ...over });
  it('合格的 plague 沒有錯誤', () => { expect(validateEffect(plague())).toEqual([]); });
  it.each([
    ['缺 spread', { spread: undefined }],
    ['growth 低於 1', { spread: { every: 6, growth: 0.9 } }],
    ['every 為 0', { spread: { every: 0, growth: 1.25 } }],
    ['不可解除', { cleansable: false }],
    ['帶 duration', { duration: 5 }],
  ])('plague %s 時回報錯誤', (_label, over) => {
    expect(validateEffect(plague(over))).not.toEqual([]);
  });
  it('spread 出現在非 plague 狀態時回報錯誤', () => {
    expect(validateEffect({ type: 'status', kind: 'dot', value: 0.1, duration: 5, spread: { every: 6, growth: 1.25 } })).not.toEqual([]);
  });
  it('其他狀態仍然需要 duration', () => {
    expect(validateEffect({ type: 'status', kind: 'dot', value: 0.1 })).not.toEqual([]);
  });
  it('bonusIfStatus 需要認得的 kind 且 mult > 1', () => {
    const dmg = (bonusIfStatus) => ({ type: 'damage', power: 1, bonusIfStatus });
    expect(validateEffect(dmg({ kind: 'plague', mult: 1.5 }))).toEqual([]);
    expect(validateEffect(dmg({ kind: 'plague', mult: 1 }))).not.toEqual([]);
    expect(validateEffect(dmg({ kind: 'nope', mult: 1.5 }))).not.toEqual([]);
  });
});

describe('validateHero', () => {
  it('合格的英雄沒有錯誤', () => { expect(validateHero(valid())).toEqual([]); });
  it.each([
    ['role', (h) => { h.role = 'bard'; }],
    ['gender', (h) => { h.gender = 'x'; }],
    ['skills 數量', (h) => { h.skills = [h.skills[0]]; }],
    ['小招冷卻低於 7', (h) => { h.skills[0].cooldown = 5; }],
    ['小招冷卻高於 12', (h) => { h.skills[0].cooldown = 13; }],
    ['大招冷卻低於 20', (h) => { h.skills[1].cooldown = 19; }],
    ['大招冷卻高於 26', (h) => { h.skills[1].cooldown = 27; }],
    ['大招不可 auto', (h) => { h.skills[1].auto = true; }],
    ['responds 不認得', (h) => { h.skills[0].responds = ['dance']; }],
    ['升級後冷卻低於下限', (h) => { h.skills[0].cooldown = 7; h.skills[0].upgrades[1].cooldownDelta = -1; }],
    ['passive type 不認得', (h) => { h.passive = { type: 'magic8ball' }; }],
    ['mitigation 超出 0..1', (h) => { h.base.mitigation = 1.2; }],
  ])('%s 不合格時回報錯誤', (_label, mutate) => {
    const hero = valid(); mutate(hero);
    expect(validateHero(hero)).not.toEqual([]);
  });
});

describe('validateCombo 與 unlockCombos', async () => {
  const { COMBOS } = await import('../../src/data/combos.js');
  const { validateCombo, validateBoss } = await import('../../src/data/validate.js');
  const { BOSSES } = await import('../../src/data/bosses.js');
  const { FIXTURE_COMBO, FIXTURE_COMBO_ID, installFixtureCombo } = await import('../combo-fixture.js');
  const { beforeEach, afterEach } = await import('vitest');
  const heroIds = HEROES.map((h) => h.id);
  let remove;
  beforeEach(() => { remove = installFixtureCombo(); });
  afterEach(() => remove());
  const withPart = (effects) => ({ ...FIXTURE_COMBO, parts: [{ ...FIXTURE_COMBO.parts[0], effects }, FIXTURE_COMBO.parts[1]] });
  const bossWith = (unlockCombos) => ({ ...structuredClone(BOSSES[0]), rewards: { ...BOSSES[0].rewards, unlockCombos } });

  it('現有的連攜和測試連攜都通過', () => {
    for (const c of COMBOS) expect(validateCombo(c), c.id).toEqual([]);
  });
  it('需解鎖的連攜不能有傷害或不屬於防守的狀態', () => {
    expect(validateCombo(withPart([{ type: 'damage', power: 2 }]))).not.toEqual([]);
    expect(validateCombo(withPart([{ type: 'status', kind: 'vulnerable', value: 0.2, duration: 5 }]))).not.toEqual([]);
    expect(validateCombo(withPart([{ type: 'status', kind: 'guard', value: 0.3, duration: 5 }]))).toEqual([]);
    expect(validateCombo({ ...FIXTURE_COMBO, requiresUnlock: 'yes' })).not.toEqual([]);
  });
  it('守護連攜的守護遵守技能的守護規則,也不能帶反傷', () => {
    const guard = (value) => ({ type: 'status', kind: 'guard', value, duration: 5 });
    expect(validateCombo(withPart([guard(0.6)]))).not.toEqual([]);
    const selfGuard = { ...FIXTURE_COMBO, parts: [{ ...FIXTURE_COMBO.parts[0], target: 'self', effects: [guard(0.3)] }, FIXTURE_COMBO.parts[1]] };
    expect(validateCombo(selfGuard)).not.toEqual([]);
    expect(validateCombo(withPart([{ type: 'status', kind: 'reflect', value: 0.3, duration: 5 }]))).not.toEqual([]);
  });
  it('每個需解鎖的正式連攜都有魔王會給', () => {
    const granted = new Set(BOSSES.flatMap((b) => b.rewards.unlockCombos ?? []));
    for (const c of COMBOS.filter((x) => x.requiresUnlock && x.id !== FIXTURE_COMBO_ID)) expect(granted.has(c.id), c.id).toBe(true);
  });
  it('rewards.unlockCombos 只能是存在、需解鎖、不重複的 id', () => {
    expect(validateBoss(bossWith([FIXTURE_COMBO_ID]), heroIds)).toEqual([]);
    expect(validateBoss(bossWith(['flame-meteor']), heroIds)).not.toEqual([]);
    expect(validateBoss(bossWith(['nope']), heroIds)).not.toEqual([]);
    expect(validateBoss(bossWith([FIXTURE_COMBO_ID, FIXTURE_COMBO_ID]), heroIds)).not.toEqual([]);
    expect(validateBoss(bossWith('x'), heroIds)).not.toEqual([]);
  });
});

describe('validateHardBosses', () => {
  it('every boss has a valid hard definition at its level, 30 and 70', () => {
    expect(validateHardBosses(HEROES.map((h) => h.id))).toEqual([]);
  });
  it('reports a hard row for a boss that does not exist', () => {
    const errors = validateHardRows({ 'no-such-boss': {} });
    expect(errors.join('\n')).toContain('no-such-boss');
  });
  it('reports a row that sets phases on a boss that already has them', () => {
    expect(validateHardRows({ 'fallen-angel': { phases: [1, 0.2] } }).join('\n')).toContain('fallen-angel');
  });
  it('a row attack interval below the floor is floored by the builder, so validation passes', () => {
    const ids = HEROES.map((h) => h.id);
    const table = { 'fallen-angel': { phaseStats: { 2: { atkMult: 1, attackInterval: 0.5 } } } };
    // the builder floors it, so the resolved definition stays valid
    expect(validateHardBosses(ids, table)).toEqual([]);
  });
});

describe('rewards.unlockFeature', async () => {
  const { validateBoss } = await import('../../src/data/validate.js');
  const { BOSSES } = await import('../../src/data/bosses.js');
  const heroIds = HEROES.map((h) => h.id);
  const bossWith = (unlockFeature) => ({ ...structuredClone(BOSSES[0]), rewards: { ...BOSSES[0].rewards, unlockFeature } });
  it('只接受已知的功能 id', () => {
    expect(validateBoss(bossWith('nope'), heroIds)).not.toEqual([]);
    expect(validateBoss(bossWith('valorStrike'), heroIds)).toEqual([]);
    expect(validateBoss(bossWith('skillUpgrade'), heroIds)).toEqual([]);
  });
});
