import { describe, it, expect } from 'vitest';
import { evaluateStars, star3Uses } from '../../src/game/stars.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { star3Breakdown } from '../../src/ui/view-models.js';

const log = (over = {}) => ({ abilityUses: [], deaths: [], minHeroHpRatio: 1, minionSeconds: 0, bossShieldsExpired: 0, bossShieldsBroken: 0, healingDone: 0, ...over });
const result = (over = {}) => ({ bossId: 'b', outcome: 'win', duration: 100, heroesDowned: 0, partyIds: [], log: log(), ...over });
const countered = { star3: { type: 'allAbilityUsesCountered', abilityId: 'smash', outcome: 'mitigated', label: '' } };
const noSeal = { star3: { type: 'noStatusExpired', kind: 'seal', label: '' } };
const ratio = { star3: { type: 'minHeroHpRatioAtLeast', threshold: 0.3, label: '' } };

describe('noStatusSpread', () => {
  const noSpread = { star3: { type: 'noStatusSpread', kind: 'plague', label: '' } };
  it('0 次傳染達成,1 次不達成', () => {
    expect(evaluateStars(result(), noSpread)[2]).toBe(true);
    expect(evaluateStars(result({ log: log({ statusSpreads: { plague: 0 } }) }), noSpread)[2]).toBe(true);
    expect(evaluateStars(result({ log: log({ statusSpreads: { plague: 1 } }) }), noSpread)[2]).toBe(false);
  });
});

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
  it('無敵擋住(mitigated, via immune)兩種 outcome 都算擋住', () => {
    const either = { star3: { ...countered.star3, outcome: 'mitigatedOrHealed' } };
    const uses = [{ abilityId: 'smash', time: 1, outcome: 'mitigated', via: 'immune' }];
    expect(evaluateStars(result({ log: log({ abilityUses: uses }) }), countered)[2]).toBe(true);
    expect(evaluateStars(result({ log: log({ abilityUses: uses }) }), either)[2]).toBe(true);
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

describe('star3Uses', () => {
  const use = (outcome, extra = {}) => ({ abilityId: 'smash', time: 1, outcome, ...extra });
  it('只列第三顆星指定招式的每一次,並標出算不算', () => {
    const uses = [use('mitigated'), { abilityId: 'other', time: 2, outcome: 'hit' }, use('healed'), use('hit')];
    expect(star3Uses(result({ log: log({ abilityUses: uses }) }), countered).map((u) => u.ok)).toEqual([true, false, false]);
  });
  it('mitigatedOrHealed 時補血接住也算', () => {
    const either = { star3: { ...countered.star3, outcome: 'mitigatedOrHealed' } };
    expect(star3Uses(result({ log: log({ abilityUses: [use('healed')] }) }), either)[0].ok).toBe(true);
  });
  it('第三顆星不是招式類型時回傳 null', () => {
    expect(star3Uses(result(), ratio)).toBeNull();
  });
});

describe('第三顆星涵蓋多個招式(alsoAbilityIds)', () => {
  const both = { abilities: [{ id: 'smash', name: '重擊' }, { id: 'final', name: '終擊' }],
    star3: { ...countered.star3, alsoAbilityIds: ['final'] } };
  const use = (abilityId, outcome, time) => ({ abilityId, time, outcome, targetIds: [] });
  it('主招式與 alsoAbilityIds 的每一次都要擋住', () => {
    const ok = result({ log: log({ abilityUses: [use('smash', 'mitigated', 1), use('final', 'mitigated', 9)] }) });
    const miss = result({ log: log({ abilityUses: [use('smash', 'mitigated', 1), use('final', 'hit', 9)] }) });
    expect(evaluateStars(ok, both)[2]).toBe(true);
    expect(evaluateStars(miss, both)[2]).toBe(false);
  });
  it('結算紀錄依時間列出,非主招式的那一行寫出招式名', () => {
    const r = result({ log: log({ abilityUses: [use('smash', 'mitigated', 1), use('final', 'hit', 9)] }) });
    const { title, lines } = star3Breakdown(r, both);
    expect(title).toBe('重擊紀錄');
    expect(lines.map((l) => l.ok)).toEqual([true, false]);
    expect(lines[0].text).not.toContain('終擊');
    expect(lines[1].text).toContain('終擊');
  });
});

describe('6-3 的第三顆星也算最終巨浪', () => {
  it('star3 涵蓋巨浪與最終巨浪', () => {
    const levi = BOSS_BY_ID['abyss-leviathan'];
    expect(levi.star3).toMatchObject({ abilityId: 'tidal-wave', alsoAbilityIds: ['final-wave'], outcome: 'mitigated' });
    const miss = result({ log: log({ abilityUses: [{ abilityId: 'tidal-wave', time: 20, outcome: 'mitigated' }, { abilityId: 'final-wave', time: 200, outcome: 'hit' }] }) });
    expect(evaluateStars(miss, levi)[2]).toBe(false);
  });
});

describe('5-3 墮落天使的第三顆星', () => {
  const angel = BOSS_BY_ID['fallen-angel'];
  it('第二階段暗黑突襲還沒出手就贏了:第三顆星維持空集合為真,結算不列失敗行', () => {
    const won = result({ bossId: 'fallen-angel', log: log({ abilityUses: [{ abilityId: 'holy-chant', time: 12, outcome: 'interrupted' }] }) });
    expect(evaluateStars(won, angel)).toEqual([true, true, true]);
    expect(star3Uses(won, angel)).toEqual([]);
    expect(star3Breakdown(won, angel)).toBeNull();
  });
});

describe('6-3 第三顆星的邊界', async () => {
  const { BOSS_BY_ID } = await import('../../src/data/bosses.js');
  const { star3Breakdown } = await import('../../src/ui/view-models.js');
  const boss = BOSS_BY_ID['abyss-leviathan'];
  const win = (abilityUses) => ({ bossId: boss.id, outcome: 'win', duration: 14, heroesDowned: 0, partyIds: [], log: { abilityUses, deaths: [] } });
  it('第一波巨浪來之前就打贏:第三顆星成立,結果畫面沒有失敗的行', () => {
    const result = win([]);
    expect(evaluateStars(result, boss)).toEqual([true, true, true]);
    expect(star3Breakdown(result, boss)).toBeNull();
  });
});
