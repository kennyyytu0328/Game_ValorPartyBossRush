import { describe, it, expect } from 'vitest';
import { BOSSES } from '../../src/data/bosses.js';
import { ENEMY_ART } from '../../src/data/art/enemies.js';
import { HEROES } from '../../src/data/heroes.js';
import { setLang, CATALOGS } from '../../src/i18n/index.js';

const CH = [1, 2, 3, 4, 5, 6];
const CJK = /[一-鿿]/;
const bosses = BOSSES.filter((b) => CH.includes(b.chapter));
const heroSkillNames = () => HEROES.flatMap((h) => h.skills.map((s) => s.name));

const texts = (b) => [
  b.name,
  ...b.info.traits,
  ...b.info.tips,
  b.star3.label,
  ...Object.values(b.phaseHints ?? {}),
  ...b.abilities.flatMap((a) => [a.name, a.hint]),
  ...Object.values(b.minions).map((m) => m.name),
];

const bossKeys = (b) => {
  const prefix = `boss.${b.id}`;
  return [
    `${prefix}.name`, `${prefix}.traits`, `${prefix}.tips`, `${prefix}.star3`,
    ...Object.keys(b.phaseHints ?? {}).map((phase) => `${prefix}.phaseHint.${phase}`),
    ...b.abilities.flatMap((a) => [`${prefix}.ability.${a.id}.name`, `${prefix}.ability.${a.id}.hint`]),
    ...Object.keys(b.minions).map((id) => `enemy.${id}.name`),
  ];
};

describe('boss text (chapters 1-6)', () => {
  it('has a catalog entry in both languages for every derived key', () => {
    for (const b of bosses) {
      for (const key of bossKeys(b)) {
        for (const lang of ['en', 'zh-Hant']) {
          expect(Object.prototype.hasOwnProperty.call(CATALOGS[lang], key), `${lang}: ${key}`).toBe(true);
        }
      }
    }
  });

  it('has English text with no CJK for every boss, ability, minion and star', () => {
    setLang('en');
    expect(bosses).toHaveLength(18);
    for (const b of bosses) {
      for (const text of texts(b)) {
        expect(text, b.id).toBeTypeOf('string');
        expect(text.trim(), b.id).not.toBe('');
        expect(text, b.id).not.toMatch(CJK);
      }
      expect(b.info.traits.length, b.id).toBeGreaterThan(0);
      expect(b.info.tips.length, b.id).toBeGreaterThan(0);
    }
  });

  it('quotes exact English ability names in tips', () => {
    setLang('en');
    for (const b of bosses) {
      for (const quoted of b.info.tips.flatMap((tip) => [...tip.matchAll(/"([^"]+)"/g)].map((m) => m[1]))) {
        const known = b.abilities.some((a) => a.name === quoted) || heroSkillNames().includes(quoted);
        expect(known, `${b.id}: ${quoted}`).toBe(true);
      }
    }
  });

  it('keeps the Chinese verbatim under zh-Hant', () => {
    setLang('zh-Hant');
    const golem = BOSSES.find((b) => b.id === 'stone-golem');
    expect(golem.name).toBe('森林石巨人');
    expect(golem.abilities[0].name).toBe('大地重擊');
    expect(golem.star3.label).toBe('每次大地重擊都用護盾或減傷擋住');
    expect(BOSSES.find((b) => b.id === 'goblin-chief').minions.goblin.name).toBe('小哥布林');
  });

  it('switches language without re-import', () => {
    const golem = BOSSES.find((b) => b.id === 'stone-golem');
    setLang('en');
    const en = golem.name;
    const enTips = golem.info.tips;
    setLang('zh-Hant');
    expect(golem.name).not.toBe(en);
    expect(golem.info.tips).not.toEqual(enTips);
    setLang('en');
    expect(golem.name).toBe(en);
  });

  it('localizes phase hints at read time', () => {
    const angel = BOSSES.find((b) => b.id === 'fallen-angel');
    setLang('en');
    expect(angel.phaseHints[2]).toMatch(/^The Fallen Angel has transformed/);
    expect(angel.phaseHints[2]).not.toMatch(CJK);
    setLang('zh-Hant');
    expect(angel.phaseHints[2]).toBe('墮落天使變身了!她長出黑暗荊棘,打她的英雄都會被刺傷!');
  });

  it('returns a fresh tips array each read', () => {
    const golem = BOSSES.find((b) => b.id === 'stone-golem');
    expect(golem.info.tips).not.toBe(golem.info.tips);
  });

  it('localizes the portrait aria-label at call time', () => {
    setLang('en');
    expect(ENEMY_ART['stone-golem']).toContain('aria-label="Mossback Golem"');
    expect(ENEMY_ART.goblin).toContain('aria-label="Little Goblin"');
    setLang('zh-Hant');
    expect(ENEMY_ART['stone-golem']).toContain('aria-label="森林石巨人"');
  });
});
