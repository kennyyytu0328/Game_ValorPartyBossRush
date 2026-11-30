import { describe, it, expect } from 'vitest';
import { step } from '../../src/engine/step.js';
import { summarize } from '../../src/engine/result.js';
import { getBossTarget } from '../../src/engine/targeting.js';
import { heroDef, bossDef, battle, run, deepFreeze } from '../fixtures.js';

describe('createBattle', () => {
  it('站位依職業;魔王 id 為 boss;初始沒有勝負', () => {
    const s = battle({ heroes: [heroDef({ id: 'm', role: 'mage' }), heroDef({ id: 't', role: 'tank' })] });
    expect(s.heroes.map((h) => h.row)).toEqual(['back', 'front']);
    expect(s.enemies[0].id).toBe('boss');
    expect(s.focusId).toBe('boss');
    expect(s.time).toBe(0);
    expect(s.outcome).toBeNull();
  });
});

describe('普攻', () => {
  it('攻擊間隔 2 秒、攻擊 50:2 秒後魔王少 50', () => {
    const { state } = run(battle(), 2.0);
    expect(state.enemies[0].hp).toBe(10000 - 50);
  });
  it('魔王物理減傷 0.5 時只受一半', () => {
    const boss = bossDef({ base: { mitigation: { physical: 0.5, magic: 0 } } });
    const { state } = run(battle({ boss }), 2.0);
    expect(state.enemies[0].hp).toBe(10000 - 25);
  });
  it('英雄減傷 0.3:魔王一擊 100 只扣 70', () => {
    const tank = heroDef({ id: 't', role: 'tank', base: { mitigation: 0.3 } });
    const { state } = run(battle({ heroes: [tank] }), 2.5);
    expect(state.heroes[0].hp).toBe(1000 - 70);
  });
});

describe('魔王的目標', () => {
  const party = [
    heroDef({ id: 'm', role: 'mage' }), heroDef({ id: 'f', role: 'fighter' }), heroDef({ id: 't', role: 'tank' }),
  ];
  it('先打坦克,坦克倒下後打戰士', () => {
    const s = battle({ heroes: party });
    expect(getBossTarget(s).id).toBe('t');
    const downed = { ...s, heroes: s.heroes.map((h) => (h.id === 't' ? { ...h, hp: 0, alive: false } : h)) };
    expect(getBossTarget(downed).id).toBe('f');
  });
  it('同職業時取隊伍順序在前的', () => {
    const s = battle({ heroes: [heroDef({ id: 'a', role: 'mage' }), heroDef({ id: 'b', role: 'support' })] });
    expect(getBossTarget(s).id).toBe('a');
  });
});

describe('step 的性質', () => {
  it('不修改傳入的 state', () => {
    const s = deepFreeze(battle());
    expect(() => step(s, 0.1, [])).not.toThrow();
  });
  it('同樣的種子與指令得到同樣的結果', () => {
    expect(run(battle({ seed: 9 }), 30).state).toEqual(run(battle({ seed: 9 }), 30).state);
  });
  it('不認得的指令與代號直接忽略', () => {
    const cmds = [{ type: 'dance' }, { type: 'focus', enemyId: 'ghost' }, null];
    expect(() => step(battle(), 0.1, cmds)).not.toThrow();
    expect(step(battle(), 0.1, cmds).state.focusId).toBe('boss');
  });
});

describe('勝負', () => {
  it('魔王血量歸零為 win,並產生 outcome 事件', () => {
    const { state, events } = run(battle({ boss: bossDef({ base: { hp: 40 } }) }), 2.0);
    expect(state.outcome).toBe('win');
    expect(events.some((e) => e.type === 'outcome' && e.outcome === 'win')).toBe(true);
  });
  it('英雄全倒為 lose', () => {
    const { state } = run(battle({ heroes: [heroDef({ base: { hp: 50 } })] }), 2.5);
    expect(state.outcome).toBe('lose');
  });
  it('魔王與所有英雄同時倒下算 win', () => {
    const s = battle();
    const both = {
      ...s,
      heroes: s.heroes.map((h) => ({ ...h, hp: 0, alive: false })),
      enemies: s.enemies.map((e) => ({ ...e, hp: 0, alive: false })),
    };
    expect(step(both, 0.1, []).state.outcome).toBe('win');
  });
  it('分出勝負後 step 不再前進', () => {
    const { state } = run(battle({ boss: bossDef({ base: { hp: 40 } }) }), 2.0);
    const after = step(state, 0.1, [{ type: 'focus', enemyId: 'boss' }]);
    expect(after.state).toBe(state);
    expect(after.events).toEqual([]);
  });
  it('summarize 回報結果、時間與倒下人數', () => {
    const { state } = run(battle({ heroes: [heroDef({ base: { hp: 50 } })] }), 2.5);
    const r = summarize(state);
    expect(r.outcome).toBe('lose');
    expect(r.heroesDowned).toBe(1);
    expect(r.duration).toBeCloseTo(2.5, 5);
    expect(r.log.deaths[0]).toMatchObject({ heroId: state.heroes[0].id, cause: 'attack' });
  });
});
