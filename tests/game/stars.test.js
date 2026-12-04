import { describe, it, expect } from 'vitest';
import { evaluateStars } from '../../src/game/stars.js';

const log = (over = {}) => ({ abilityUses: [], deaths: [], minHeroHpRatio: 1, minionSeconds: 0, bossShieldsExpired: 0, bossShieldsBroken: 0, healingDone: 0, ...over });
const result = (over = {}) => ({ bossId: 'b', outcome: 'win', duration: 100, heroesDowned: 0, partyIds: [], log: log(), ...over });
const countered = { star3: { type: 'allAbilityUsesCountered', abilityId: 'smash', outcome: 'mitigated', label: '' } };
const noSeal = { star3: { type: 'noStatusExpired', kind: 'seal', label: '' } };
const ratio = { star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3, label: '' } };

describe('evaluateStars', () => {
  it('輸了沒有星', () => { expect(evaluateStars(result({ outcome: 'lose' }), countered)).toEqual([false, false, false]); });
  it('有英雄倒下就沒有第二顆', () => { expect(evaluateStars(result({ heroesDowned: 1 }), countered)[1]).toBe(false); });
  it('每次都擋住才有第三顆;一次都沒放也算', () => {
    const use = (outcome) => ({ abilityId: 'smash', time: 1, outcome });
    expect(evaluateStars(result({ log: log({ abilityUses: [use('mitigated'), use('mitigated')] }) }), countered)[2]).toBe(true);
    expect(evaluateStars(result({ log: log({ abilityUses: [use('mitigated'), use('hit')] }) }), countered)[2]).toBe(false);
    expect(evaluateStars(result(), countered)[2]).toBe(true);
  });
  it('mitigatedOrHealed:擋住或補血都算,被打中就沒有第三顆', () => {
    const either = { star3: { ...countered.star3, outcome: 'mitigatedOrHealed' } };
    const use = (outcome) => ({ abilityId: 'smash', time: 1, outcome });
    expect(evaluateStars(result({ log: log({ abilityUses: [use('mitigated'), use('healed')] }) }), either)[2]).toBe(true);
    expect(evaluateStars(result({ log: log({ abilityUses: [use('healed'), use('hit')] }) }), either)[2]).toBe(false);
    expect(evaluateStars(result({ log: log({ abilityUses: [use('healed')] }) }), countered)[2]).toBe(false);
  });
  it('其他招式的結果不影響第三顆', () => {
    const uses = [{ abilityId: 'other', time: 1, outcome: 'hit' }];
    expect(evaluateStars(result({ log: log({ abilityUses: uses }) }), countered)[2]).toBe(true);
  });
  it('最低血量比例門檻', () => {
    expect(evaluateStars(result({ log: log({ minHeroHpRatio: 0.3 }) }), ratio)[2]).toBe(true);
    expect(evaluateStars(result({ log: log({ minHeroHpRatio: 0.29 }) }), ratio)[2]).toBe(false);
  });
  it('noStatusExpired:沒有紀錄或次數為 0 才有第三顆,前兩顆不受影響', () => {
    expect(evaluateStars(result(), noSeal)).toEqual([true, true, true]);
    expect(evaluateStars(result({ log: log({ statusExpiries: { seal: 0 } }) }), noSeal)[2]).toBe(true);
    expect(evaluateStars(result({ log: log({ statusExpiries: { slow: 2 } }) }), noSeal)[2]).toBe(true);
    expect(evaluateStars(result({ log: log({ statusExpiries: { seal: 1 } }) }), noSeal)).toEqual([true, true, false]);
  });
});
