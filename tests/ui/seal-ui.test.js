import { describe, it, expect } from 'vitest';
import { comboPresentation, skillButtonState } from '../../src/ui/battle/render.js';
import { COMBOS } from '../../src/data/combos.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { BOSS_BY_ID } from '../../src/data/bosses.js';
import { createBattle } from '../../src/engine/state.js';
import { buildBattleConfig } from '../../src/game/party.js';
import { createNewSave } from '../../src/save/schema.js';
import { canCastCombo } from '../../src/engine/skills.js';

const SEAL = { kind: 'seal', value: 0, remaining: 8, cleansable: true };
const ctx = { respond: new Set(), coach: '', queued: new Set(), bossCasting: false };

function comboBattle(combo) {
  const partyIds = [...combo.heroes, 'shield-knight', 'dawn-priest', 'star-mage'].slice(0, 5);
  const save = createNewSave(1000);
  const unlocked = { ...save, heroes: Object.fromEntries(Object.keys(HERO_BY_ID).map((id) => [id, { unlocked: true, skillLevels: [1, 1] }])) };
  const state = createBattle(buildBattleConfig({ save: unlocked, bossId: 'void-mage', partyIds, inspireStacks: 0, seed: 1 }));
  for (const hero of state.heroes) hero.cooldowns = [0, 0];
  return state;
}

describe('skillButtonState', () => {
  const knight = () => ({ id: 'k', alive: true, cooldowns: [0, 0], statuses: [], def: HERO_BY_ID['shield-knight'] });

  it('a cooling skill that answers the cast is flagged respond-cd, a ready one is not', () => {
    const busy = { ...ctx, respondCooling: new Set(['k:0']), bossCasting: true };
    expect(skillButtonState({ ...knight(), cooldowns: [4, 0] }, 0, busy, false).flags).toContain('respond-cd');
    expect(skillButtonState(knight(), 0, busy, false).flags).not.toContain('respond-cd');
    expect(skillButtonState({ ...knight(), cooldowns: [4, 0], statuses: [{ ...SEAL }] }, 0, busy, false).flags).not.toContain('respond-cd');
  });

  it('a sealed hero has disabled skill buttons flagged is-sealed', () => {
    const hero = { ...knight(), statuses: [{ ...SEAL }] };
    for (const i of [0, 1]) {
      const st = skillButtonState(hero, i, ctx, false);
      expect(st.disabled).toBe(true);
      expect(st.flags).toContain('is-sealed');
      expect(st.note).toBe('被封印');
    }
  });
  it('a sealed hero gets no respond, coach or bonus-window flag; an unsealed one gets all three', () => {
    const blade = (statuses) => ({ id: 'b', alive: true, cooldowns: [0, 0], statuses, def: HERO_BY_ID['shadow-blade'] });
    const ULTIMATE = 1; // 背刺 carries bonusIfCasting
    const busy = { respond: new Set(['b:1']), coach: 'b:1', queued: new Set(), bossCasting: true };
    const open = skillButtonState(blade([]), ULTIMATE, busy, false).flags;
    for (const flag of ['respond', 'coach', 'bonus-window']) expect(open).toContain(flag);
    const { flags } = skillButtonState(blade([{ ...SEAL }]), ULTIMATE, busy, false);
    for (const flag of ['respond', 'coach', 'bonus-window']) expect(flags).not.toContain(flag);
  });
  it('an unsealed ready hero is enabled with no is-sealed flag', () => {
    const st = skillButtonState(knight(), 0, ctx, false);
    expect(st.disabled).toBe(false);
    expect(st.flags).not.toContain('is-sealed');
  });
  it('a downed hero shows the down note, not sealed', () => {
    const hero = { ...knight(), alive: false, statuses: [{ ...SEAL }] };
    expect(skillButtonState(hero, 0, ctx, false).note).toBe('倒下');
  });
});

describe('comboPresentation with a sealed partner', () => {
  const combo = COMBOS[0];
  it('shows unavailable and disabled while either partner is sealed', () => {
    for (const idx of [0, 1]) {
      const state = comboBattle(combo);
      const partner = state.heroes.find((h) => h.id === combo.heroes[idx]);
      partner.statuses.push({ ...SEAL });
      expect(canCastCombo(state, combo.id)).toBe(false);
      const p = comboPresentation(combo, state, null);
      expect(p.disabled).toBe(true);
      expect(p.cls).toContain('is-cooling');
      expect(p.note).toBe('搭檔被封印');
    }
  });
  it('is ready when nobody is sealed', () => {
    const state = comboBattle(combo);
    expect(comboPresentation(combo, state, null).disabled).toBe(false);
  });
});
