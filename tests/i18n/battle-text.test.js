import { describe, it, expect } from 'vitest';
import { setLang } from '../../src/i18n/index.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { createMinion } from '../../src/engine/state.js';
import { statusLabel, unitName, skillButtonState, skillBadgesFor } from '../../src/ui/battle/render.js';
import { blockedText } from '../../src/ui/battle/plan.js';
import { tutorialCards } from '../../src/ui/battle/tutorial.js';

const CJK = /[一-鿿]/;
const boss = BOSS_BY_ID['stone-golem'];

describe('battle text', () => {
  it('unitName resolves a boss from its id, not the stored name snapshot', () => {
    const unit = { kind: 'boss', id: 'boss', name: '石巨人', def: { id: 'stone-golem' } };
    setLang('en');
    expect(unitName(unit)).toBe('Mossback Golem');
    setLang('zh-Hant');
    expect(unitName(unit)).toBe(boss.name);
  });

  it('unitName never returns undefined for a stripped net snapshot', () => {
    setLang('en');
    expect(unitName({ kind: 'boss', id: 'boss', def: { name: 'Mystery' } })).toBe('Mystery');
    expect(unitName({ kind: 'hero', id: 'ghost-hero' })).toBe('');
    expect(unitName({ kind: 'boss', id: 'boss' })).toBe('');
  });

  it('control badges say Freeze or Slow by effect kind, in both languages', () => {
    const skill = (kind, aoe) => ({ responds: aoe ? ['aoe'] : [], effects: [{ type: 'status', kind }] });
    setLang('en');
    expect(skillBadgesFor(skill('freeze', false)).map((b) => b.label)).toEqual(['Freeze']);
    expect(skillBadgesFor(skill('slow', false)).map((b) => b.label)).toEqual(['Slow']);
    expect(skillBadgesFor(skill('freeze', true)).map((b) => b.label)).toEqual(['Freeze All']);
    expect(skillBadgesFor(skill('slow', true)).map((b) => b.label)).toEqual(['Slow All']);
    setLang('zh-Hant');
    expect(skillBadgesFor(skill('freeze', true)).map((b) => b.label)).toEqual(['群控']);
    expect(skillBadgesFor(skill('slow', false)).map((b) => b.label)).toEqual(['控']);
  });

  it('unitName resolves heroes and minions from ids', () => {
    const hero = { kind: 'hero', id: 'shield-knight', name: '盾騎士', def: HERO_BY_ID['shield-knight'] };
    const [minionId, minionDef] = Object.entries(boss.minions)[0] ?? Object.entries(BOSS_BY_ID['goblin-chief'].minions)[0];
    const minion = createMinion(minionDef, 'minion-1', minionId);
    setLang('en');
    expect(unitName(hero)).toBe('Shield Knight');
    expect(unitName(minion)).not.toMatch(CJK);
    expect(minion.minionId).toBe(minionId);
    setLang('zh-Hant');
    expect(unitName(hero)).toBe('聖盾騎士');
  });

  it('HUD labels follow the language after a round trip', () => {
    setLang('en');
    const en = [statusLabel('freeze'), blockedText(), tutorialCards().join('|')];
    setLang('zh-Hant');
    const zh = [statusLabel('freeze'), blockedText(), tutorialCards().join('|')];
    expect(zh[0]).toBe('凍');
    expect(zh[1]).toBe('擋住了!');
    for (let i = 0; i < en.length; i += 1) {
      expect(en[i]).not.toBe(zh[i]);
      expect(en[i]).not.toMatch(CJK);
    }
    setLang('en');
    expect(statusLabel('freeze')).toBe(en[0]);
  });

  it('skill button notes switch language', () => {
    const hero = { id: 'shield-knight', alive: false, cooldowns: [0, 0], statuses: [] };
    setLang('en');
    const note = skillButtonState(hero, 0, {}).note;
    setLang('zh-Hant');
    expect(skillButtonState(hero, 0, {}).note).toBe('倒下');
    expect(note).not.toMatch(CJK);
    expect(note).not.toBe('倒下');
  });
});
