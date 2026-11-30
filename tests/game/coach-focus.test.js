import { describe, it, expect } from 'vitest';
import { getCoachPrompt } from '../../src/game/coach.js';
import { createMinion } from '../../src/engine/state.js';
import { heroDef, battle } from '../fixtures.js';

const minionDef = { name: '小怪', hp: 1000, atk: 10, attackInterval: 2, damageType: 'physical' };
const skill = (over) => ({ name: 's', desc: '', cooldown: 8, target: 'self', auto: false, responds: [], effects: [], upgrades: [{}, {}], ...over });
const mage = heroDef({
  id: 'm', name: '法師', role: 'mage', base: { attackInterval: 999 },
  skills: [skill({ name: '火雨', responds: ['aoe'] }), skill({ name: '大火', cooldown: 20 })],
});

function withMinions(hps, extra = {}) {
  const s = battle({ heroes: [mage] });
  const minions = hps.map((hp, i) => ({ ...createMinion(minionDef, `m${i}`), hp }));
  return { ...s, enemies: [...s.enemies, ...minions], ...extra };
}
const cool = (s) => ({ ...s, heroes: s.heroes.map((h) => ({ ...h, cooldowns: [5, 5] })) });

describe('coach focus prompt', () => {
  it('keeps the cast prompt (no kind field) when an AoE skill is usable', () => {
    expect(getCoachPrompt(withMinions([1000, 1000]))).toEqual({ heroId: 'm', skillIndex: 0, need: 'aoe', text: '現在按法師的【火雨】!' });
  });
  it('asks to tap the lowest-hp minion when no AoE is usable and the boss is focused', () => {
    expect(getCoachPrompt(cool(withMinions([900, 400, 700])))).toEqual({ kind: 'focus', enemyId: 'm1', need: 'aoe', text: '點一下小怪,全隊先打牠!' });
  });
  it('picks the first minion in enemies order on hp ties', () => {
    expect(getCoachPrompt(cool(withMinions([500, 500]))).enemyId).toBe('m0');
  });
  it('gives no prompt once a living minion is focused', () => {
    expect(getCoachPrompt(cool(withMinions([500, 500], { focusId: 'm1' })))).toBeNull();
  });
  it('prompts again when the focused minion is dead and others live', () => {
    const s = cool(withMinions([500, 600], { focusId: 'm0' }));
    const dead = { ...s, enemies: s.enemies.map((e) => (e.id === 'm0' ? { ...e, alive: false, hp: 0 } : e)) };
    expect(getCoachPrompt(dead)).toMatchObject({ kind: 'focus', enemyId: 'm1' });
  });
});
