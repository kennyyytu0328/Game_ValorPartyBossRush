import { describe, it, expect } from 'vitest';
import { createCueTracker } from '../../src/ui/battle/cues.js';
import { battle, bossDef, heroDef, run } from '../fixtures.js';

const state = (abilityUses = []) => ({
  heroes: [{ id: 'h1' }, { id: 'h2' }],
  boss: { def: { abilities: [
    { id: 'smash', effects: [{ type: 'damage', power: 2 }] },
    { id: 'cry', effects: [{ type: 'status', kind: 'atkUp', value: 1, duration: 5 }] },
  ] } },
  log: { abilityUses },
});
const dmg = (sourceId, targetId, extra = {}) => ({ type: 'damage', time: 1, sourceId, targetId, amount: 50, ...extra });

describe('createCueTracker', () => {
  it('大招產生 ultimate,附上被打到的目標,而且不再另外產生普攻聲', () => {
    const cues = createCueTracker().read([
      { type: 'skillUsed', time: 1, sourceId: 'h1', skillIndex: 1 },
      dmg('h1', 'boss'), dmg('h1', 'minion-1'), dmg('h1', 'boss'),
      { type: 'heal', time: 1, sourceId: 'h1', targetId: 'h1', amount: 20 },
    ], state());
    expect(cues).toEqual([{ kind: 'ultimate', heroId: 'h1', hitIds: ['boss', 'minion-1'] }]);
  });
  it('小技能有自己的 cue(只出聲),同一格的普攻聲還是有', () => {
    const cues = createCueTracker().read([{ type: 'skillUsed', time: 1, sourceId: 'h1', skillIndex: 0 }, dmg('h1', 'boss')], state());
    expect(cues).toEqual([{ kind: 'skill', heroId: 'h1', variant: false }, { kind: 'hit', crit: false }]);
  });
  it('換成變化技能的英雄,小技能 cue 會標記 variant', () => {
    const swapped = { ...state(), heroes: [{ id: 'h1', skillVariant: true }] };
    expect(createCueTracker().read([{ type: 'skillUsed', time: 1, sourceId: 'h1', skillIndex: 0 }], swapped))
      .toEqual([{ kind: 'skill', heroId: 'h1', variant: true }]);
  });
  it('讀條結束產生 landing,目標來自先前的 castStart,結果來自戰鬥紀錄', () => {
    const tracker = createCueTracker();
    expect(tracker.read([{ type: 'castStart', time: 2, abilityId: 'smash', targetIds: ['h1'] }], state())).toEqual([]);
    const cues = tracker.read(
      [{ type: 'castEnd', time: 3, abilityId: 'smash', interrupted: false }, { ...dmg('boss', 'h1'), time: 3 }],
      state([{ abilityId: 'smash', time: 3, outcome: 'mitigated' }]),
    );
    expect(cues).toEqual([{ kind: 'landing', abilityId: 'smash', outcome: 'mitigated', damaging: true, targetIds: ['h1'] }]);
  });
  it('紀錄裡找不到時當作打中;沒有傷害的招式 damaging 為 false', () => {
    const cues = createCueTracker().read([{ type: 'castEnd', time: 3, abilityId: 'cry', interrupted: false }], state());
    expect(cues).toEqual([{ kind: 'landing', abilityId: 'cry', outcome: 'hit', damaging: false, targetIds: [] }]);
  });
  it('打斷與沒有讀條的招式', () => {
    const tracker = createCueTracker();
    expect(tracker.read([{ type: 'castEnd', time: 3, abilityId: 'cry', interrupted: true }], state())).toEqual([{ kind: 'interrupted', abilityId: 'cry' }]);
    expect(tracker.read([{ type: 'abilityUsed', time: 4, abilityId: 'cry' }], state())).toEqual([{ kind: 'instant', abilityId: 'cry' }]);
  });
  it('很多次普攻在同一個影格只產生一個 hit 與一個 hurt', () => {
    const cues = createCueTracker().read([
      dmg('h1', 'boss'), dmg('h2', 'boss', { crit: true }), dmg('h1', 'minion-1'), dmg('boss', 'h1'), dmg('minion-1', 'h2'),
    ], state());
    expect(cues).toEqual([{ kind: 'hit', crit: true }, { kind: 'hurt' }]);
  });
  it('沒有傷害、免疫、持續傷害(沒有來源)都不出聲', () => {
    const cues = createCueTracker().read([
      dmg('h1', 'boss', { amount: 0 }), dmg('h1', 'boss', { immune: true, amount: 0 }), dmg(undefined, 'h1'),
    ], state());
    expect(cues).toEqual([]);
  });
  it('用真的引擎跑一次:讀條招式落下時得到 landing', () => {
    const boss = bossDef({
      base: { hp: 100000 },
      abilities: [{
        id: 'smash', name: '重擊', hint: '開護盾', trigger: { type: 'interval', every: 15, first: 0.5 },
        castTime: 1, interruptible: false, target: 'currentTarget', responds: ['mitigate'],
        effects: [{ type: 'damage', power: 2 }],
      }],
    });
    const result = run(battle({ heroes: [heroDef()], boss }), 3);
    const landing = createCueTracker().read(result.events, result.state).find((c) => c.kind === 'landing');
    expect(landing).toEqual({ kind: 'landing', abilityId: 'smash', outcome: 'hit', damaging: true, targetIds: ['hero'] });
  });
  it('phase 事件產生 phase cue,附上該階段的提示;沒有提示時 hint 為 null', () => {
    const withHint = { ...state(), boss: { def: { abilities: [], phaseHints: { 2: '它變快了' } } } };
    expect(createCueTracker().read([{ type: 'phase', time: 5, phase: 2 }], withHint))
      .toEqual([{ kind: 'phase', phase: 2, hint: '它變快了' }]);
    expect(createCueTracker().read([{ type: 'phase', time: 5, phase: 2 }], state()))
      .toEqual([{ kind: 'phase', phase: 2, hint: null }]);
  });
});

describe('全隊必殺的 cue', () => {
  it('nuke 讀條開始時給 nukeWarning', () => {
    const cues = createCueTracker().read([{ type: 'castStart', time: 1, abilityId: 'wave', nuke: true, targetIds: ['h1'] }], state());
    expect(cues).toContainEqual({ kind: 'nukeWarning', abilityId: 'wave' });
  });
  it('一般讀條沒有 nukeWarning', () => {
    const cues = createCueTracker().read([{ type: 'castStart', time: 1, abilityId: 'cry', targetIds: ['h1'] }], state());
    expect(cues.some((c) => c.kind === 'nukeWarning')).toBe(false);
  });
});

describe('plagueSpread cue', () => {
  const spread = (time) => ({ type: 'plagueSpread', time, sourceId: 'h1', targetId: 'h2', generation: 1 });
  const lines = (cues) => cues.filter((c) => c.kind === 'plagueSpread' && c.line);

  it('shows the spread line once for two spreads one second apart, and again after four seconds', () => {
    const tracker = createCueTracker();
    const first = tracker.read([spread(10)], state());
    expect(first).toEqual([{ kind: 'plagueSpread', sourceId: 'h1', targetId: 'h2', line: true }]);
    expect(lines(tracker.read([spread(11)], state()))).toHaveLength(0);
    expect(tracker.read([spread(11.5)], state())).toHaveLength(1);
    expect(lines(tracker.read([spread(14.2)], state()))).toHaveLength(1);
  });
  it('never suppresses the sound or the 3D line', () => {
    const tracker = createCueTracker();
    tracker.read([spread(10)], state());
    expect(tracker.read([spread(11)], state())).toEqual([{ kind: 'plagueSpread', sourceId: 'h1', targetId: 'h2', line: false }]);
  });
});
