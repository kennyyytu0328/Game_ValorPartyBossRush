import { describe, it, expect } from 'vitest';
import { getFailureAdvice, battleDefsFor } from '../../src/game/advice.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { resolveBossDef } from '../../src/game/difficulty.js';
import { HERO_BY_ID, heroDefFor } from '../../src/data/heroes.js';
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
  const LINE = '魔王變強後打得很痛,守一點的陣形會不會撐得住?';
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

describe('getFailureAdvice 全隊必殺', () => {
  const NUKE_LINE = '巨浪來的時候,全隊有一起防守嗎?';
  const nukeBoss = {
    ...chief,
    abilities: [{ id: 'wave', name: '巨浪', castTime: 3, interruptible: false, target: 'allHeroes', responds: ['mitigate', 'heal'], nuke: true, effects: [{ type: 'damage', power: 3 }] }],
  };
  const wave = (time, outcome) => ({ abilityId: 'wave', time, outcome });
  it('兩人以上倒在巨浪下時,只指方向、不點名技能', () => {
    const text = getFailureAdvice(result({ abilityUses: [wave(15, 'hit')], deaths: [death(15, 'wave'), death(15, 'wave')] }), nukeBoss, defs('shield-knight', 'dawn-priest'));
    expect(text).toBe(NUKE_LINE);
    for (const id of ['shield-knight', 'dawn-priest']) for (const s of HERO_BY_ID[id].skills) expect(text).not.toContain(s.name);
  });
  it('死亡要在巨浪打中後 1 秒內才算', () => {
    const text = getFailureAdvice(result({ abilityUses: [wave(15, 'hit')], deaths: [death(17, 'attack'), death(18, 'attack')] }), nukeBoss, defs('shield-knight'));
    expect(text).not.toBe(NUKE_LINE);
  });
  it('其他沒應對的讀條招式排在巨浪建議前面', () => {
    const both = { ...nukeBoss, abilities: [...chief.abilities, ...nukeBoss.abilities] };
    const text = getFailureAdvice(result({ abilityUses: [cry(10, 'hit'), wave(15, 'hit')], deaths: [death(15, 'wave'), death(15.5, 'wave')] }), both, defs('shield-knight', 'dawn-priest'));
    expect(text).toContain('戰吼');
  });
  it('只倒一人時不給巨浪建議', () => {
    const text = getFailureAdvice(result({ abilityUses: [wave(15, 'hit')], deaths: [death(15, 'wave'), death(40, 'attack')] }), nukeBoss, defs('shield-knight'));
    expect(text).not.toBe(NUKE_LINE);
  });
  it('一般的全體招式不給巨浪建議', () => {
    const plain = { ...nukeBoss, abilities: [{ ...nukeBoss.abilities[0], nuke: undefined }] };
    const text = getFailureAdvice(result({ abilityUses: [wave(15, 'hit')], deaths: [death(15, 'wave'), death(15, 'wave')] }), plain, defs('shield-knight'));
    expect(text).not.toBe(NUKE_LINE);
  });
});

describe('getFailureAdvice 困難模式的全隊必殺', () => {
  it.each([['void-mage', 'void-collapse', '虛空塌縮'], ['fallen-angel', 'final-judgment', '終末審判']])('%s:兩人倒在 %s 下時,點出那一招(不是巨浪)', (bossId, abilityId, name) => {
    const hard = resolveBossDef(BOSS_BY_ID[bossId], { difficulty: 'hard', teamLevel: BOSS_BY_ID[bossId].recommendedLevel });
    const use = { abilityId, time: 30, outcome: 'hit' };
    const text = getFailureAdvice(result({ abilityUses: [use], deaths: [death(30, abilityId), death(30.2, abilityId)] }), hard, defs('shield-knight', 'dawn-priest'));
    expect(text).toBe(`【${name}】來的時候,全隊有一起防守嗎?`);
    expect(text).not.toContain('巨浪');
  });
});

describe('getFailureAdvice reads the skills actually used', () => {
  const goo = { id: 'goo', name: '黏液', responds: ['cleanse'] };
  const gooBoss = { id: 'goo-boss', abilities: [goo] };
  const gooResult = () => result({ deaths: [death(30, 'dot'), death(40, 'dot')] });
  const knight = (variant) => [heroDefFor('shield-knight', variant)];

  it('names the variant skill the party had', () => {
    const text = getFailureAdvice(gooResult(), gooBoss, knight(true));
    expect(text).toContain(heroDefFor('shield-knight', true).skills[0].name);
  });
  it('names no knight skill for the base knight', () => {
    const text = getFailureAdvice(gooResult(), gooBoss, knight(false));
    expect(text).not.toContain(heroDefFor('shield-knight', true).skills[0].name);
    for (const skill of heroDefFor('shield-knight', false).skills) expect(text).not.toContain(skill.name);
  });
});

describe('battleDefsFor', () => {
  it('uses the def a hero fought with, and falls back to the base def for a missing hero', () => {
    const variant = heroDefFor('shield-knight', true);
    const state = { heroes: [{ id: 'shield-knight', def: variant }] };
    expect(battleDefsFor(state, ['shield-knight', 'dawn-priest'])).toEqual([variant, HERO_BY_ID['dawn-priest']]);
  });
});

describe('getFailureAdvice plague', () => {
  const matron = BOSS_BY_ID['plague-matron'];
  const party = defs('shield-knight', 'aurora-oracle');
  const lost = (peak, over = {}) => ({ ...result({ deaths: [death(40, 'plague'), death(44, 'plague')], ...over }), log: { ...log({ deaths: [death(40, 'plague'), death(44, 'plague')], ...over }), plaguePeak: peak } });

  it('a lost fight where three carried it at once asks if anyone cleared it', () => {
    const text = getFailureAdvice(lost(3), matron, party);
    expect(text).toBe('瘟疫蔓延開來之前,有人把它解掉嗎?');
    expect(text).not.toMatch(/護盾騎士|曙光/);
  });
  it('two carriers fall through to the older rules', () => {
    expect(getFailureAdvice(lost(2), matron, party)).not.toBe('瘟疫蔓延開來之前,有人把它解掉嗎?');
  });
  it('a won result never gets it', () => {
    const won = { ...lost(4), outcome: 'win' };
    expect(getFailureAdvice(won, matron, party)).not.toBe('瘟疫蔓延開來之前,有人把它解掉嗎?');
  });
  it('plague deaths count as grinding deaths, so no healer asks for healing', () => {
    const grind = { ...lost(1), log: { ...lost(1).log, deaths: [death(30, 'plague'), death(40, 'plague')] } };
    expect(getFailureAdvice(grind, chief, defs('shield-knight', 'star-mage'))).toContain('治療');
  });
  it('a worse unanswered cast still comes first', () => {
    const cast = BOSS_BY_ID['goblin-chief'];
    const text = getFailureAdvice({ ...lost(3), log: { ...lost(3).log, abilityUses: [cry(10, 'hit')] } }, cast, defs('shadow-blade'));
    expect(text).toContain('【狂暴戰吼】');
  });
});
