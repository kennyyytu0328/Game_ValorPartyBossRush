import { describe, it, expect, beforeEach } from 'vitest';
import { t } from '../../src/i18n/index.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { buildBattleReport } from '../../src/engine/result.js';
import {
  GAME_URL, buildShareCardModel, formatClock, shareFileName, shareText, starGlyphs,
} from '../../src/ui/share/card-model.js';

const BOSS = BOSS_BY_ID['abyss-leviathan'];
const FIVE = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'dawn-priest'];
const DAMAGE = { 'shield-knight': 800, 'flame-swordsman': 5000, 'star-mage': 9000, 'gale-ranger': 3000, 'dawn-priest': 200 };

function statsFor(ids, damage = DAMAGE) {
  return Object.fromEntries(ids.map((id) => [id, { damage: damage[id] ?? 0 }]));
}

function winResult(ids = FIVE, damage = DAMAGE) {
  const heroStats = statsFor(ids, damage);
  return {
    outcome: 'win', partyIds: ids, duration: 161.0, log: { heroStats },
    report: buildBattleReport(ids, 161.0, heroStats),
  };
}

const ALL_STARS = [true, true, true];

describe('formatClock', () => {
  it('formats m:ss with floored seconds', () => {
    expect(formatClock(161.0)).toBe('2:41');
    expect(formatClock(59.9)).toBe('0:59');
    expect(formatClock(600)).toBe('10:00');
  });
});

describe('starGlyphs', () => {
  it('draws filled and hollow stars', () => {
    expect(starGlyphs([true, true, false])).toBe('★★☆');
    expect(starGlyphs([false, false, false])).toBe('☆☆☆');
  });
});

describe('buildShareCardModel', () => {
  it('lists heroes by damage, flags the MVP, and shares sum to 1', () => {
    const result = winResult();
    const model = buildShareCardModel({ boss: BOSS, result, stars: ALL_STARS, coopMode: null });
    expect(model.heroes.map((x) => x.heroId)).toEqual(['star-mage', 'flame-swordsman', 'gale-ranger', 'shield-knight', 'dawn-priest']);
    expect(model.heroes[0].name).toBe('星辰魔導師');
    expect(model.mvpId).toBe(result.report.mvpId);
    expect(model.heroes.filter((x) => x.isMvp).map((x) => x.heroId)).toEqual([result.report.mvpId]);
    expect(model.heroes.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1);
    expect(model).toMatchObject({ bossId: 'abyss-leviathan', bossName: '深海巨獸', stage: '6-3', clock: '2:41', starText: '★★★', coop: false });
  });

  it('uses the real party size and gives a 0-damage hero a 0 share', () => {
    const ids = ['shield-knight', 'star-mage', 'dawn-priest'];
    const model = buildShareCardModel({ boss: BOSS, result: winResult(ids, { 'star-mage': 100 }), stars: ALL_STARS, coopMode: null });
    expect(model.heroes).toHaveLength(3);
    expect(model.heroes.find((x) => x.heroId === 'dawn-priest').share).toBe(0);
  });

  it('builds the report itself when a co-op guest has none', () => {
    const { report, ...guestResult } = winResult();
    const model = buildShareCardModel({ boss: BOSS, result: guestResult, stars: ALL_STARS, coopMode: 'guest' });
    expect(model.coop).toBe(true);
    expect(model.heroes).toHaveLength(5);
    expect(model.heroes[0].heroId).toBe('star-mage');
    expect(model.mvpId).toBe(report.mvpId);
  });
});

describe('share text and file name', () => {
  let model;
  // Built per test: the boss name is read from the catalog, so it must follow the language set by the setup file.
  beforeEach(() => {
    model = buildShareCardModel({ boss: BOSS, result: winResult(), stars: ALL_STARS, coopMode: null });
  });

  it('says the time, boss and stars', () => {
    expect(shareText(model)).toBe('我在《勇氣小隊:魔王討伐》用 2:41 打倒了深海巨獸 ★★★!你能更快嗎?');
  });

  it('names the file after the stage', () => {
    expect(shareFileName(model)).toBe('valor-party-6-3.png');
  });

  it('points at the public game URL', () => {
    expect(GAME_URL).toBe('https://kennyyytu0328.github.io/Game_ValorPartyBossRush/');
  });
});

describe('hard share card', () => {
  it('a hard win is marked on the card and in the share text', () => {
    const model = buildShareCardModel({ boss: BOSS, result: winResult(), stars: ALL_STARS, coopMode: null, difficulty: 'hard' });
    expect(model.hard).toBe(true);
    expect(shareText(model)).toContain(t('difficulty.hard'));
    expect(shareText(model)).toContain(model.bossName);
  });

  it('a normal win has no hard mark and the same text as before', () => {
    const model = buildShareCardModel({ boss: BOSS, result: winResult(), stars: ALL_STARS, coopMode: null });
    expect(model.hard).toBe(false);
    expect(shareText(model)).toBe(t('share.text', { clock: model.clock, boss: model.bossName, stars: model.starText }));
  });
});
