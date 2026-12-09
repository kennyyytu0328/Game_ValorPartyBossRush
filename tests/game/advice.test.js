import { describe, it, expect } from 'vitest';
import { getFailureAdvice } from '../../src/game/advice.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { FORMATIONS } from '../../src/data/formations.js';

const log = (over = {}) => ({ abilityUses: [], deaths: [], minHeroHpRatio: 0, minionSeconds: 0, bossShieldsExpired: 0, bossShieldsBroken: 0, healingDone: 0, ...over });
const result = (over) => ({ bossId: 'x', outcome: 'lose', duration: 60, heroesDowned: 5, partyIds: [], log: log(over) });
const defs = (...ids) => ids.map((id) => HERO_BY_ID[id]);
const chief = BOSS_BY_ID['goblin-chief'];
const cry = (time, outcome) => ({ abilityId: 'war-cry', time, outcome });
const death = (time, cause) => ({ heroId: 'h', time, cause });

describe('getFailureAdvice', () => {
  it('關鍵招式沒被應對,且隊上有人能應對:點出時間、招式與該留的技能', () => {
    const text = getFailureAdvice(result({ abilityUses: [cry(10.2, 'hit'), cry(26, 'hit')], deaths: [death(40, 'attack')] }), chief, defs('shadow-blade', 'shield-knight'));
    expect(text).toContain('第 10 秒');
    expect(text).toContain('【狂暴戰吼】');
    expect(text).toContain('暗影刀客');
    expect(text).toContain('【瞬步斷法】');
  });
  it('隊上沒人能應對:建議換英雄', () => {
    const text = getFailureAdvice(result({ abilityUses: [cry(10, 'hit')], deaths: [death(40, 'attack')] }), chief, defs('shield-knight', 'star-mage'));
    expect(text).toContain('打斷');
    expect(text).toContain('換');
  });
  it('招式都有應對時不怪罪招式', () => {
    const text = getFailureAdvice(result({ abilityUses: [cry(10, 'interrupted')], minionSeconds: 60, deaths: [death(40, 'minion')] }), chief, defs('shadow-blade'));
    expect(text).toContain('小怪');
  });
  it('護盾沒打破', () => {
    expect(getFailureAdvice(result({ bossShieldsExpired: 1, deaths: [death(40, 'attack')] }), chief, defs('shadow-blade'))).toContain('護盾');
  });
  it('被磨死且沒有補師:建議帶治療', () => {
    const text = getFailureAdvice(result({ deaths: [death(30, 'dot'), death(40, 'attack')] }), chief, defs('shield-knight', 'star-mage'));
    expect(text).toContain('治療');
  });
  it('其他情況給通用鼓勵,而且一定回傳非空字串', () => {
    expect(getFailureAdvice(result({}), chief, [])).toContain('再試一次');
    expect(getFailureAdvice(result({ deaths: [death(30, 'dot')] }), chief, defs('dawn-priest')).length).toBeGreaterThan(0);
  });
  it('被虛空牢籠關住的隊友自然解封:建議用解除狀態救人', () => {
    const mage = BOSS_BY_ID['void-mage'];
    const text = getFailureAdvice(result({ statusExpiries: { seal: 2 }, deaths: [death(40, 'attack')] }), mage, defs('shield-knight', 'curse-breaker'));
    expect(text).toBe('隊友被【虛空牢籠】關住時,用解除狀態的技能把他救出來!');
  });
  it('被虛空牢籠關住但隊上沒有人能解除:建議換一隻會解除狀態的英雄', () => {
    const mage = BOSS_BY_ID['void-mage'];
    const text = getFailureAdvice(result({ statusExpiries: { seal: 2 }, deaths: [death(40, 'attack')] }), mage, defs('shield-knight', 'star-mage'));
    expect(text).toBe('這隻王的【虛空牢籠】需要解除狀態。換一隻會解除狀態的英雄上場吧!');
  });
  it('沒人應對的讀條招式優先於封印建議', () => {
    const text = getFailureAdvice(result({ statusExpiries: { seal: 2 }, abilityUses: [cry(10, 'hit')], deaths: [death(40, 'attack')] }), chief, defs('shadow-blade'));
    expect(text).toContain('【狂暴戰吼】');
  });
});

describe('getFailureAdvice formation line', () => {
  const LINE = '魔王變身後打得很痛,守一點的陣形會不會撐得住?';
  const phased = { ...BOSS_BY_ID['goblin-chief'], phases: [1, 0.5] };
  const late = (over = {}) => ({ ...result({ deaths: [death(50, 'attack')], ...over }), bossPhase: 2, phase2Time: 40 });
  const opts = { formationsUnlocked: true };

  it('appears only when unlocked, boss has phases, phase 2 reached and a death came after it', () => {
    expect(getFailureAdvice(late(), phased, defs('shield-knight'), opts)).toContain(LINE);
    expect(getFailureAdvice(late(), phased, defs('shield-knight'))).not.toContain(LINE);
    expect(getFailureAdvice(late(), chief, defs('shield-knight'), opts)).not.toContain(LINE);
    expect(getFailureAdvice({ ...late(), bossPhase: 1 }, phased, defs('shield-knight'), opts)).not.toContain(LINE);
    expect(getFailureAdvice(late({ deaths: [death(20, 'attack')] }), phased, defs('shield-knight'), opts)).not.toContain(LINE);
    expect(getFailureAdvice({ ...late(), phase2Time: null }, phased, defs('shield-knight'), opts)).not.toContain(LINE);
  });
  it('is skipped when the current formation already defends or heals more', () => {
    for (const formationId of ['iron-wall', 'renewal']) {
      expect(getFailureAdvice(late(), phased, defs('shield-knight'), { ...opts, formationId })).not.toContain(LINE);
    }
    for (const formationId of ['assault', 'balanced']) {
      expect(getFailureAdvice(late(), phased, defs('shield-knight'), { ...opts, formationId })).toContain(LINE);
    }
  });
  it('never names a formation', () => {
    const text = getFailureAdvice(late(), phased, defs('shield-knight'), opts);
    for (const f of FORMATIONS) expect(text).not.toContain(f.name);
  });
});
