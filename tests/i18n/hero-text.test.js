import { describe, it, expect } from 'vitest';
import { HEROES } from '../../src/data/heroes.js';
import { HERO_ART } from '../../src/data/art/heroes.js';
import { COMBOS } from '../../src/data/combos.js';
import { FORMATIONS } from '../../src/data/formations.js';
import { ROLES, ROLE_LABEL, ROLE_SHORT, ROLE_DESC, RESPONSE_CLASSES, RESPONSE_LABEL } from '../../src/data/vocab.js';
import {
  CHAPTER_CATALOG, chapterTitle, playableChapters, upcomingChapterBanner, chapterClearMessage,
} from '../../src/data/chapters.js';
import { setLang, CATALOGS } from '../../src/i18n/index.js';

const CJK = /[一-鿿]/;

const allTexts = () => [
  ...HEROES.flatMap((h) => [h.name, h.passive.name, h.passive.desc, ...h.skills.flatMap((s) => [s.name, s.desc])]),
  ...COMBOS.flatMap((c) => [c.name, c.desc]),
  ...FORMATIONS.flatMap((f) => [f.name, f.desc]),
  ...ROLES.flatMap((r) => [ROLE_LABEL[r], ROLE_SHORT[r], ROLE_DESC[r]]),
  ...RESPONSE_CLASSES.map((r) => RESPONSE_LABEL[r]),
  ...CHAPTER_CATALOG.map((c) => c.title),
  chapterTitle(99), upcomingChapterBanner([]), chapterClearMessage(1), chapterClearMessage(6),
];

const heroKeys = (h) => [
  `hero.${h.id}.name`, `hero.${h.id}.passive.name`, `hero.${h.id}.passive.desc`,
  ...h.skills.flatMap((_, i) => [`hero.${h.id}.skill.${i}.name`, `hero.${h.id}.skill.${i}.desc`]),
];
const namedKeys = (kind, entries) => entries.flatMap((e) => [`${kind}.${e.id}.name`, `${kind}.${e.id}.desc`]);
const hasKey = (lang, key) => Object.prototype.hasOwnProperty.call(CATALOGS[lang], key);

describe('hero, combo, formation, role and chapter text', () => {
  it('has a catalog entry in both languages for every derived key', () => {
    const keys = [...HEROES.flatMap(heroKeys), ...namedKeys('combo', COMBOS), ...namedKeys('formation', FORMATIONS)];
    for (const key of keys) {
      for (const lang of ['en', 'zh-Hant']) expect(hasKey(lang, key), `${lang}: ${key}`).toBe(true);
    }
  });

  it('is non-empty English with no CJK under en', () => {
    setLang('en');
    expect(HEROES).toHaveLength(20);
    for (const text of allTexts()) {
      expect(text).toBeTypeOf('string');
      expect(text.trim()).not.toBe('');
      expect(text).not.toMatch(CJK);
    }
    for (const svg of Object.values(HERO_ART)) expect(svg).not.toMatch(CJK);
  });

  it('keeps the Chinese verbatim under zh-Hant', () => {
    setLang('zh-Hant');
    expect(HEROES.find((h) => h.id === 'shield-knight').name).toBe('聖盾騎士');
    expect(HEROES[0].skills[1].name).toBe('守護結界');
    expect(chapterTitle(1)).toBe('第一章・迷霧森林');
    expect(chapterTitle(99)).toBe('第99章');
    expect(HERO_ART['shield-knight']).toContain('aria-label="聖盾騎士"');
    expect(chapterClearMessage(1)).toBe('第一章・迷霧森林通關！第二章・熔岩地穴已解鎖！');
    expect(chapterClearMessage(6)).toBe('第六章・深海遺跡通關！更多章節製作中，先回去挑戰三星吧！');
    expect(upcomingChapterBanner()).toBe('更多章節・製作中');
  });

  it('uses the agreed English hero skill names', () => {
    setLang('en');
    const skill = (id, i) => HEROES.find((h) => h.id === id).skills[i].name;
    expect(skill('shadow-blade', 0)).toBe('Blink Strike');
    expect(skill('shadow-blade', 1)).toBe('Backstab');
    expect(skill('moon-mystic', 0)).toBe('Moonlight Ward');
    expect(skill('curse-breaker', 0)).toBe('Cursebreak Arrow');
  });

  it('follows a language switch without re-import', () => {
    setLang('en');
    const en = ROLE_LABEL.tank;
    const enHero = HEROES[0].name;
    const enArt = HERO_ART['shield-knight'];
    setLang('zh-Hant');
    expect(ROLE_LABEL.tank).not.toBe(en);
    expect(HEROES[0].name).not.toBe(enHero);
    expect(HERO_ART['shield-knight']).not.toBe(enArt);
    expect(playableChapters()[0].title).toBe('第一章・迷霧森林');
    setLang('en');
    expect(playableChapters()[0].title).toBe('Chapter 1: Misty Forest');
  });
});
