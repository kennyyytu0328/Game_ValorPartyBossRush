import { describe, it, expect } from 'vitest';
import { BOSSES } from '../../src/data/bosses.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { ABILITY_FX } from '../../src/ui/battle/impact-table.js';
import { blockedText, planCue, planUltimateTap, windupPulse } from '../../src/ui/battle/plan.js';

const ABILITY_BY_ID = Object.fromEntries(BOSSES.flatMap((b) => b.abilities).map((a) => [a.id, a]));
const ctx = (strong) => ({ strong, heroDef: (id) => HERO_BY_ID[id], abilityDef: (id) => ABILITY_BY_ID[id] });
const ult = (heroId, hitIds = ['boss']) => ({ kind: 'ultimate', heroId, hitIds });
const landing = (abilityId, outcome, damaging) => ({ kind: 'landing', abilityId, outcome, damaging, targetIds: ['shield-knight'] });

describe('planCue', () => {
  it('小技能:只有英雄自己的聲音;換成變化技能就用變化技能的聲音', () => {
    const plan = planCue({ kind: 'skill', heroId: 'gale-ranger', variant: false }, ctx(true));
    expect(plan).toMatchObject({ sound: 'skill-gale-ranger', shake: 'none', holdMs: 0, visual: null });
    expect(planCue({ kind: 'skill', heroId: 'gale-ranger', variant: true }, ctx(true)).sound).toBe('skill-clearing-wind');
  });
  it('英雄大招:聲音、震動與專屬畫面', () => {
    expect(planCue(ult('flame-swordsman'), ctx(true))).toMatchObject({
      sound: 'ult-flame-swordsman', shake: 'medium', holdMs: 0, flash: false, soft: false,
      visual: { name: 'fire-sweep', zone: 'enemies', unitIds: [] },
    });
    expect(planCue(ult('shadow-blade', ['minion-1']), ctx(true)).visual).toEqual({ name: 'slash', zone: 'target', unitIds: ['minion-1'] });
    expect(planCue(ult('gale-ranger', []), ctx(true))).toMatchObject({ shake: 'none', visual: { name: 'wind', zone: 'self', unitIds: ['gale-ranger'] } });
  });
  it('魔王傷害招式打中:重擊、閃光、停頓', () => {
    expect(planCue(landing('earth-smash', 'hit', true), ctx(true))).toMatchObject({
      sound: 'bossBoom', shake: 'heavy-v', holdMs: 120, flash: true,
      visual: { name: 'fist', zone: 'target', unitIds: ['shield-knight'] },
    });
  });
  it('魔王傷害招式被擋住:格擋聲、火花與字,沒有重擊', () => {
    expect(planCue(landing('earth-smash', 'mitigated', true), ctx(true))).toMatchObject({
      sound: 'bossBlock', shake: 'light', holdMs: 0, flash: false, visual: null, callout: blockedText(), sparks: ['shield-knight'],
    });
    expect(blockedText()).toBe('擋住了!');
  });
  it('不造成傷害的招式完成時不套用重擊那一套', () => {
    expect(planCue(landing('war-cry', 'hit', false), ctx(true))).toMatchObject({
      sound: 'bossRoar', shake: 'light', holdMs: 0, flash: false, visual: { name: 'shockwave', zone: 'boss', unitIds: ['boss'] },
    });
    expect(planCue({ kind: 'instant', abilityId: 'call-goblins' }, ctx(true))).toMatchObject({ sound: 'bossHorn', shake: 'light', visual: null });
  });
  it('打斷:碎裂與成功音', () => {
    expect(planCue({ kind: 'interrupted', abilityId: 'war-cry' }, ctx(true))).toMatchObject({ sound: 'bossInterrupt', shatter: true, shake: 'none', visual: null });
  });
  it('普攻只有聲音', () => {
    expect(planCue({ kind: 'hit', crit: false }, ctx(true))).toMatchObject({ sound: 'hit', shake: 'none', visual: null });
    expect(planCue({ kind: 'hit', crit: true }, ctx(true)).sound).toBe('hitCrit');
    expect(planCue({ kind: 'hurt' }, ctx(true)).sound).toBe('hurt');
  });
  it('關掉強烈特效:沒有震動、停頓、閃光,畫面變淡,聲音照舊', () => {
    for (const cue of [ult('flame-swordsman'), landing('earth-smash', 'hit', true), landing('earth-smash', 'mitigated', true), landing('war-cry', 'hit', false)]) {
      const strong = planCue(cue, ctx(true));
      const weak = planCue(cue, ctx(false));
      expect(weak).toMatchObject({ shake: 'none', holdMs: 0, flash: false, sound: strong.sound });
      if (weak.visual) expect(weak.soft).toBe(true);
    }
  });
});

describe('planUltimateTap', () => {
  it('平常點大招:出橫幅、停住 400 毫秒、蓄力聲', () => {
    expect(planUltimateTap({ strong: true, paused: false, cutInActive: false })).toEqual({ banner: true, holdMs: 400, sound: 'ultCharge' });
  });
  it.each([
    [{ strong: false, paused: false, cutInActive: false }],
    [{ strong: true, paused: true, cutInActive: false }],
    [{ strong: true, paused: false, cutInActive: true }],
  ])('%j 不出橫幅也不停住', (input) => {
    expect(planUltimateTap(input)).toEqual({ banner: false, holdMs: 0, sound: null });
  });
});

describe('windupPulse', () => {
  it('越接近讀完,脈衝越快、越高', () => {
    expect(windupPulse(0)).toEqual({ gapMs: 600, rate: 1 });
    expect(windupPulse(1)).toEqual({ gapMs: 250, rate: 1.6 });
    expect(windupPulse(5)).toEqual(windupPulse(1));
    expect(windupPulse(-1)).toEqual(windupPulse(0));
  });
});

describe('全隊必殺的演出', () => {
  const nukeCtx = (strong) => ({ ...ctx(strong), abilityDef: () => ({ id: 'wave', nuke: true, target: 'allHeroes', effects: [{ type: 'damage', power: 3 }] }) });
  it('預警:專屬音效與輕震', () => {
    expect(planCue({ kind: 'nukeWarning', abilityId: 'wave' }, nukeCtx(true))).toMatchObject({ sound: 'nukeWarning', shake: 'light' });
  });
  it('打中:重震、浪潮畫面、專屬音效', () => {
    const p = planCue({ kind: 'landing', abilityId: 'wave', outcome: 'hit', damaging: true, targetIds: ['h1'] }, nukeCtx(true));
    expect(p).toMatchObject({ sound: 'nukeCrash', shake: 'heavy' });
    expect(p.visual.name).toBe('boss-wave');
  });
  it('有專屬招式設定的全隊必殺用那一列,沒有的退回浪潮', () => {
    const own = (id) => ({ ...ctx(true), abilityDef: () => ({ id, nuke: true, target: 'allHeroes', effects: [{ type: 'damage', power: 3 }] }) });
    const land = (id) => planCue({ kind: 'landing', abilityId: id, outcome: 'hit', damaging: true, targetIds: ['h1'] }, own(id));
    const collapse = land('void-collapse');
    expect(collapse.visual.name).not.toBe('boss-wave');
    expect(collapse.visual.name).toBe(ABILITY_FX['void-collapse'].visual);
    expect(collapse).toMatchObject({ sound: 'nukeCrash', shake: 'heavy' });
    expect(land('final-judgment').visual.name).toBe(ABILITY_FX['final-judgment'].visual);
    expect(land('tidal-wave')).toMatchObject({ sound: 'nukeCrash', shake: 'heavy' });
    expect(land('tidal-wave').visual.name).toBe('boss-wave');
    expect(land('wave').visual.name).toBe('boss-wave');
  });
});
