import { describe, it, expect } from 'vitest';
import { BOSSES } from '../../src/data/bosses.js';
import { HEROES } from '../../src/data/heroes.js';
import { SOUNDS } from '../../src/ui/audio/sounds.js';
import {
  ABILITY_FX, SHAKES, ULTIMATE_FX, VISUALS, abilityFx, isDamaging, ultimateFx,
} from '../../src/ui/battle/impact-table.js';
import { heroDef } from '../fixtures.js';

const ZONES = ['heroes', 'enemies', 'self', 'target', 'boss', 'none'];
const abilities = BOSSES.flatMap((b) => b.abilities);
function expectValid(entry) {
  expect(entry.visual === 'none' || entry.visual in VISUALS).toBe(true);
  expect(ZONES).toContain(entry.zone);
  expect(entry.sound in SOUNDS).toBe(true);
  expect(entry.shake === 'none' || entry.shake in SHAKES).toBe(true);
}

describe('招式對應表', () => {
  it('每個英雄的大招都有專屬設定', () => {
    for (const hero of HEROES) {
      expect(ULTIMATE_FX[hero.id], hero.id).toBeDefined();
      expectValid(ULTIMATE_FX[hero.id]);
    }
  });
  it('每個魔王招式都有專屬設定', () => {
    for (const ability of abilities) {
      expect(ABILITY_FX[ability.id], ability.id).toBeDefined();
      expectValid(ABILITY_FX[ability.id]);
    }
  });
  it('不會造成傷害的魔王招式不用強烈震動', () => {
    for (const ability of abilities.filter((a) => !isDamaging(a))) {
      expect(['none', 'light']).toContain(abilityFx(ability).shake);
    }
  });
  it('畫面的節點數與長度有上限,震動不超過規定', () => {
    for (const v of Object.values(VISUALS)) {
      expect(v.parts).toBeGreaterThanOrEqual(1);
      expect(v.parts).toBeLessThanOrEqual(12);
      expect(v.ms).toBeLessThanOrEqual(900);
    }
    expect(SHAKES).toMatchObject({ light: { px: 3 }, medium: { px: 6 }, heavy: { px: 12 }, 'heavy-v': { px: 12 } });
    for (const s of Object.values(SHAKES)) expect(s.ms).toBeLessThanOrEqual(400);
  });
  it('the plague rows land on a hero: plague-touch and rot-bloom both play on the target', () => {
    expect(ABILITY_FX['plague-touch'].zone).toBe('target');
    expect(ABILITY_FX['rot-bloom'].zone).toBe('target');
    expect(ABILITY_FX['rot-bloom'].visual).toBe('poison-cloud');
  });
  it('the swamp jaguar ultimate is a single-target focus strike: its fx plays on the target, not on every enemy', () => {
    expect(ULTIMATE_FX['swamp-jaguar']).toMatchObject({ visual: 'slash', zone: 'target' });
  });
  it('沒有專屬設定的新英雄依大招類型套用通用畫面', () => {
    const withUlt = (ult) => { const d = heroDef({ id: 'new-hero' }); d.skills[1] = { ...d.skills[1], ...ult }; return d; };
    expect(ultimateFx(withUlt({}))).toMatchObject({ visual: 'burst', zone: 'target', sound: 'ultGeneric' });
    expect(ultimateFx(withUlt({ target: 'allEnemies' }))).toMatchObject({ visual: 'burst', zone: 'enemies' });
    expect(ultimateFx(withUlt({ target: 'allAllies', effects: [{ type: 'shield', percentMaxHp: 0.2, duration: 5 }] }))).toEqual(ULTIMATE_FX['shield-knight']);
    expect(ultimateFx(withUlt({ target: 'allAllies', effects: [{ type: 'cleanse' }] }))).toEqual(ULTIMATE_FX['dawn-priest']);
    expect(ultimateFx(withUlt({ target: 'self', effects: [{ type: 'status', kind: 'haste', value: 1, duration: 6 }] }))).toEqual(ULTIMATE_FX['gale-ranger']);
  });
  it('沒有專屬設定的新魔王招式依類型套用通用畫面', () => {
    const ability = (extra) => ({ id: 'new-move', target: 'allHeroes', effects: [{ type: 'damage', power: 1 }], ...extra });
    expect(abilityFx(ability({}))).toMatchObject({ visual: 'boss-wave', zone: 'heroes', shake: 'heavy' });
    expect(abilityFx(ability({ target: 'currentTarget' }))).toEqual(ABILITY_FX['earth-smash']);
    expect(abilityFx(ability({ target: 'lowestHpBack' }))).toEqual(ABILITY_FX['earth-smash']);
    expect(abilityFx(ability({ target: 'self', effects: [{ type: 'summon', unitId: 'x', count: 2 }] }))).toEqual(ABILITY_FX['call-goblins']);
    expect(abilityFx(ability({ target: 'allEnemies', effects: [{ type: 'status', kind: 'atkUp', value: 1, duration: 5 }] }))).toEqual(ABILITY_FX['war-cry']);
  });
  it('困難模式的全隊必殺有自己的畫面,不是浪潮', () => {
    for (const id of ['void-collapse', 'final-judgment']) {
      expect(ABILITY_FX[id], id).toBeDefined();
      expectValid(ABILITY_FX[id]);
      expect(ABILITY_FX[id].zone).toBe('heroes');
      expect(ABILITY_FX[id].visual).not.toBe('boss-wave');
    }
  });
});
