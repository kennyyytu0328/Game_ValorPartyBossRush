import { describe, it, expect } from 'vitest';
import { validateHero, validateEffect } from '../../src/data/validate.js';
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
