import { describe, it, expect } from 'vitest';
import * as party from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { GROWTH_PER_LEVEL, INSPIRE_PER_STACK } from '../../src/data/progression.js';
import { resolveBossDef } from '../../src/game/difficulty.js';

const starters = ['shield-knight', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade'];
const save = () => createNewSave(0);

describe('validateParty', () => {
  it('5 隻已解鎖且不重複的英雄合格', () => { expect(party.validateParty(save(), starters)).toEqual({ ok: true }); });
  it.each([
    ['size', starters.slice(0, 4)],
    ['size', [...starters, 'dawn-priest']],
    ['duplicate', ['shield-knight', 'shield-knight', 'star-mage', 'gale-ranger', 'shadow-blade']],
    ['locked', ['frost-queen', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade']],
    ['unknown', ['nobody', 'flame-swordsman', 'star-mage', 'gale-ranger', 'shadow-blade']],
  ])('%s', (reason, ids) => { expect(party.validateParty(save(), ids)).toEqual({ ok: false, reason }); });
  it('不是陣列時回報 size', () => { expect(party.validateParty(save(), null)).toEqual({ ok: false, reason: 'size' }); });
});

describe('其他', () => {
  it('roleDistribution 統計各職業數量', () => {
    expect(party.roleDistribution(starters)).toEqual({ tank: 1, fighter: 1, assassin: 1, mage: 1, marksman: 1, support: 0 });
  });
  it('partyCoverage 找出缺少的必備應對', () => {
    const noHealer = party.partyCoverage(starters, BOSS_BY_ID['spore-king']);
    expect(noHealer.missingRequired).toEqual(['heal']);
    const withHealer = party.partyCoverage([...starters.slice(0, 4), 'dawn-priest'], BOSS_BY_ID['spore-king']);
    expect(withHealer.missingRequired).toEqual([]);
  });
  it('heroStatsAtLevel:1 級等於基礎值,等級越高越強', () => {
    const def = HERO_BY_ID['shield-knight'];
    expect(party.heroStatsAtLevel(def, 1)).toEqual({ maxHp: def.base.hp, atk: def.base.atk });
    expect(party.heroStatsAtLevel(def, 5).maxHp).toBe(Math.round(def.base.hp * (1 + GROWTH_PER_LEVEL * 4)));
  });
  it('usableLastParty:失效的隊伍回傳 null', () => {
    expect(party.usableLastParty({ ...save(), lastParty: starters })).toEqual(starters);
    expect(party.usableLastParty({ ...save(), lastParty: ['frost-queen', ...starters.slice(1)] })).toBeNull();
    expect(party.usableLastParty(save())).toBeNull();
  });
  it('buildBattleConfig:鼓舞層數放大血量與攻擊', () => {
    const base = party.buildBattleConfig({ save: save(), bossId: 'stone-golem', partyIds: starters, inspireStacks: 0, seed: 1 });
    const boosted = party.buildBattleConfig({ save: save(), bossId: 'stone-golem', partyIds: starters, inspireStacks: 2, seed: 1 });
    expect(base.heroes).toHaveLength(5);
    expect(base.boss.id).toBe('stone-golem');
    const factor = 1 + INSPIRE_PER_STACK * 2;
    expect(boosted.heroes[0].maxHp).toBe(Math.round(base.heroes[0].maxHp * factor));
    expect(boosted.heroes[0].atk).toBe(Math.round(base.heroes[0].atk * factor));
  });
});

describe('buildBattleConfig formationId', () => {
  const base = { bossId: 'goblin-chief', partyIds: starters, inspireStacks: 0, seed: 1 };
  const withFormations = (ids) => ({ ...save(), unlockedFormations: ids });

  it('defaults to balanced', () => {
    expect(party.buildBattleConfig({ save: save(), ...base }).formationId).toBe('balanced');
  });
  it('passes an unlocked formation through', () => {
    const cfg = party.buildBattleConfig({ save: withFormations(['assault']), ...base, formationId: 'assault' });
    expect(cfg.formationId).toBe('assault');
  });
  it('falls back to balanced for locked, unknown or inherited ids', () => {
    for (const formationId of ['assault', 'nope', 'toString', '__proto__', 5, null]) {
      const cfg = party.buildBattleConfig({ save: withFormations(['iron-wall']), ...base, formationId });
      expect(cfg.formationId).toBe('balanced');
    }
  });
  it('an id in the save list that no longer exists still falls back', () => {
    const cfg = party.buildBattleConfig({ save: withFormations(['ghost']), ...base, formationId: 'ghost' });
    expect(cfg.formationId).toBe('balanced');
  });
});

describe('hard battle config', () => {
  const clearedLv30 = (() => {
    const base = createNewSave(0);
    return { ...base, teamLevel: 30, bosses: { ...base.bosses, 'stone-golem': { ...base.bosses['stone-golem'], cleared: true } } };
  })();
  it('hard config uses the hard definition at the save level', () => {
    const cfg = party.buildBattleConfig({ save: clearedLv30, bossId: 'stone-golem', partyIds: starters, inspireStacks: 3, seed: 1, difficulty: 'hard' });
    expect(cfg.boss).toBe(resolveBossDef(BOSS_BY_ID['stone-golem'], { difficulty: 'hard', teamLevel: 30 }));
    expect(cfg.heroes[0].maxHp).toBe(party.heroStatsAtLevel(cfg.heroes[0].def, 30).maxHp);
  });
  it('hard asked for a locked boss falls back to normal', () => {
    const cfg = party.buildBattleConfig({ save: createNewSave(0), bossId: 'stone-golem', partyIds: starters, inspireStacks: 0, seed: 1, difficulty: 'hard' });
    expect(cfg.boss).toBe(BOSS_BY_ID['stone-golem']);
  });
});

describe('battle config valor', () => {
  const unlocked = (() => {
    const base = createNewSave(0);
    return {
      ...base,
      features: { ...base.features, valorStrike: true },
      bosses: { ...base.bosses, 'stone-golem': { ...base.bosses['stone-golem'], cleared: true } },
    };
  })();
  const locked = { ...unlocked, features: { ...unlocked.features, valorStrike: false } };
  const config = (save, difficulty) => party.buildBattleConfig({
    save, bossId: 'stone-golem', partyIds: starters, inspireStacks: 0, seed: 1, difficulty,
  });
  it('Hard 且已解鎖時啟用,先不需要確認', () => {
    expect(config(unlocked, 'hard').valor).toEqual({ enabled: true, needsConfirm: false });
  });
  it('Normal 不啟用', () => { expect(config(unlocked, 'normal').valor.enabled).toBe(false); });
  it('Hard 但未解鎖不啟用', () => { expect(config(locked, 'hard').valor.enabled).toBe(false); });
});
