import { describe, it, expect } from 'vitest';
import { setLang } from '../../src/i18n/index.js';
import { buildBattleReport } from '../../src/engine/result.js';
import { getFailureAdvice } from '../../src/game/advice.js';
import { getCoachPrompt } from '../../src/game/coach.js';
import { importErrorText } from '../../src/save/code.js';
import { soundOptions, strongFxOptions } from '../../src/ui/fx-settings.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';

const CJK = /[一-鿿]/;
const log = (over = {}) => ({ abilityUses: [], deaths: [], minHeroHpRatio: 0, minionSeconds: 0, bossShieldsExpired: 0, bossShieldsBroken: 0, healingDone: 0, ...over });
const result = (over) => ({ bossId: 'x', outcome: 'lose', duration: 60, heroesDowned: 5, partyIds: [], log: log(over) });
const defs = (...ids) => ids.map((id) => HERO_BY_ID[id]);

describe('game text', () => {
  it('badges carry ids and tones, not text', () => {
    const report = buildBattleReport(['a', 'b'], 60, { a: { damage: 900, crits: 5 }, b: { healing: 500 } });
    const badges = report.heroes.flatMap((h) => h.badges);
    expect(badges.length).toBeGreaterThan(0);
    for (const b of badges) {
      expect(b).not.toHaveProperty('label');
      expect(b.id).toBeTypeOf('string');
      expect(b.tone).toBeTypeOf('string');
    }
  });

  it('advice follows the language, with no CJK in English', () => {
    const chief = BOSS_BY_ID['goblin-chief'];
    const res = result({ abilityUses: [{ abilityId: 'war-cry', time: 10, outcome: 'hit' }], deaths: [{ heroId: 'h', time: 40, cause: 'attack' }] });
    const party = defs('shadow-blade', 'shield-knight');
    setLang('en');
    const en = getFailureAdvice(res, chief, party);
    setLang('zh-Hant');
    const zh = getFailureAdvice(res, chief, party);
    expect(CJK.test(en)).toBe(false);
    expect(CJK.test(zh)).toBe(true);
    expect(en).not.toBe(zh);
  });

  it('sealed-party advice has no CJK in English', () => {
    const boss = BOSS_BY_ID['abyss-gargoyle'] ?? Object.values(BOSS_BY_ID).find((b) => b.abilities.some((a) => a.target === 'seal'));
    setLang('en');
    const text = getFailureAdvice(result({ statusExpiries: {}, deaths: [] }), boss, defs('shield-knight'));
    expect(CJK.test(text)).toBe(false);
    const sealed = getFailureAdvice({ ...result({}), log: log({ statusExpiries: { seal: 1 } }) }, boss, defs('shield-knight'));
    expect(CJK.test(sealed)).toBe(false);
  });

  it('coach focus prompt follows the language', () => {
    const state = {
      boss: { cast: null, shield: 0, def: { abilities: [] } },
      heroes: [], enemies: [{ id: 'm1', kind: 'minion', alive: true, hp: 5 }],
    };
    setLang('en');
    const en = getCoachPrompt(state)?.text;
    setLang('zh-Hant');
    const zh = getCoachPrompt(state)?.text;
    expect(en).toBeTypeOf('string');
    expect(en).not.toBe(zh);
    expect(CJK.test(en)).toBe(false);
  });

  it('importErrorText switches language', () => {
    setLang('en');
    const en = importErrorText('checksum');
    setLang('zh-Hant');
    expect(importErrorText('checksum')).not.toBe(en);
    expect(importErrorText('nope')).toBe(importErrorText('invalid'));
  });

  it('sound and toggle labels follow a language switch', () => {
    setLang('en');
    expect(soundOptions(2).map((o) => o.label)).toEqual(['Off', 'Low', 'Mid', 'High']);
    expect(strongFxOptions('on', false).map((o) => o.label)).toEqual(['On', 'Off']);
    setLang('zh-Hant');
    expect(soundOptions(2).map((o) => o.label)).toEqual(['關', '小', '中', '大']);
  });
});
