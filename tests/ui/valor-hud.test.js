import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { stubDom, unstubDom } from './fake-dom.js';
import { makeValorHud, patchValorHud, valorButtonCommand } from '../../src/ui/battle/valor-hud.js';
import { createCueTracker } from '../../src/ui/battle/cues.js';
import { planCue } from '../../src/ui/battle/plan.js';
import { SHAKES, VISUALS } from '../../src/ui/battle/impact-table.js';
import { SOUNDS } from '../../src/ui/audio/sounds.js';
import { STYLESHEETS } from '../../tools/bundle.mjs';
import { render } from '../../src/ui/screens/result.js';
import { createNewSave } from '../../src/save/schema.js';
import { t } from '../../src/i18n/index.js';

vi.mock('../../src/ui/share/share-button.js', () => ({
  createShareButton: vi.fn(() => ({ el: null, dispose() {} })),
}));

const valor = (over = {}) => ({
  gauge: 0, max: 80, used: false, needsConfirm: false, prep: null, fullAt: null, ...over,
});
const stateWith = (v) => ({ valor: v, heroes: [], enemies: [{ id: 'boss', alive: true, hp: 100, maxHp: 100 }] });
const SUMMARY = {
  difficulty: 'hard', xpGained: 100, levelsGained: 0, skillPointsGained: 2, newStarCount: 2, firstClear: false,
  unlockedHeroes: [], unlockedFeatures: [], unlocks: { formations: [], combos: [] },
};
const full = (over = {}) => valor({ gauge: 80, ...over });

describe('valorButtonCommand', () => {
  it('solo or no confirm: strike', () => {
    expect(valorButtonCommand(stateWith(full()), 'p1')).toEqual({ type: 'valorStrike', playerId: 'p1' });
  });
  it('confirm needed, no prep: prep', () => {
    expect(valorButtonCommand(stateWith(full({ needsConfirm: true })), 'p1')).toEqual({ type: 'valorPrep', playerId: 'p1' });
  });
  it('prep by someone else: strike (not a second prep)', () => {
    const v = full({ needsConfirm: true, prep: { playerId: 'host', remaining: 4 } });
    expect(valorButtonCommand(stateWith(v), 'guest')).toEqual({ type: 'valorStrike', playerId: 'guest' });
  });
  it('prep by me: cancel', () => {
    const v = full({ needsConfirm: true, prep: { playerId: 'p1', remaining: 4 } });
    expect(valorButtonCommand(stateWith(v), 'p1')).toEqual({ type: 'valorCancel', playerId: 'p1' });
  });
  it('nothing to send when not ready, used, or absent', () => {
    expect(valorButtonCommand(stateWith(valor({ gauge: 10 })), 'p1')).toBeNull();
    expect(valorButtonCommand(stateWith(full({ used: true })), 'p1')).toBeNull();
    expect(valorButtonCommand(stateWith(null), 'p1')).toBeNull();
  });
});

describe('Valor HUD', () => {
  beforeEach(() => stubDom());
  afterEach(() => unstubDom());
  const patch = (state, opts = {}) => {
    const view = makeValorHud();
    const cache = new Map();
    patchValorHud(cache, view, state, { myId: null, coop: false, ...opts });
    return view;
  };

  it('is hidden when there is no valor state (Normal battles)', () => {
    const view = patch(stateWith(null));
    expect(view.el.className).toContain('is-off');
  });
  it('shows the gauge fill and a disabled button until full', () => {
    const view = patch(stateWith(valor({ gauge: 20 })));
    expect(view.el.className).not.toContain('is-off');
    expect(view.bar.style.width).toBe('25%');
    expect(view.button.disabled).toBe(true);
    expect(view.button.className).not.toContain('is-ready');
  });
  it('glows and enables the button when ready', () => {
    const view = patch(stateWith(full()));
    expect(view.button.disabled).toBe(false);
    expect(view.button.className).toContain('is-ready');
    expect(view.button.textContent).toBe(t('battle.valor.strike'));
  });
  it('after use: used text, disabled, dimmed bar', () => {
    const view = patch(stateWith(full({ used: true })));
    expect(view.button.textContent).toBe(t('battle.valor.used'));
    expect(view.button.disabled).toBe(true);
    expect(view.el.className).toContain('is-used');
  });
  it('preparer sees waiting, the partner sees confirm (guest view of the host prep)', () => {
    const v = full({ needsConfirm: true, prep: { playerId: 'host', remaining: 5 } });
    expect(patch(stateWith(v), { myId: 'host', coop: true }).button.textContent).toBe(t('battle.valor.waiting'));
    const guest = patch(stateWith(v), { myId: 'guest', coop: true });
    expect(guest.button.textContent).toBe(t('battle.valor.confirm'));
    expect(guest.button.disabled).toBe(false);
  });
  it('re-patching with a changed state updates the same nodes', () => {
    const view = makeValorHud();
    const cache = new Map();
    patchValorHud(cache, view, stateWith(valor({ gauge: 40 })), { myId: null, coop: false });
    patchValorHud(cache, view, stateWith(full()), { myId: null, coop: false });
    expect(view.bar.style.width).toBe('100%');
    expect(view.button.disabled).toBe(false);
  });
  it('the button click calls the handler', () => {
    const onClick = vi.fn();
    const view = makeValorHud(onClick);
    view.button.click();
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe('Valor Strike cue', () => {
  const state = { heroes: [{ id: 'h1' }], boss: { def: { abilities: [] } }, log: { abilityUses: [] } };
  it('the valorStrike event gives a valorStrike cue and no extra hit cue', () => {
    const cues = createCueTracker().read([
      { type: 'valorStrike', time: 3, amount: 500 },
      { type: 'damage', time: 3, sourceId: undefined, targetId: 'boss', amount: 500 },
      { type: 'damage', time: 3, sourceId: 'h1', targetId: 'boss', amount: 50 },
    ], state);
    expect(cues).toEqual([{ kind: 'valorStrike', amount: 500 }]);
  });
  it('the plan is a heavy shake with a known sound and visual', () => {
    const plan = planCue({ kind: 'valorStrike', amount: 500 }, { strong: true });
    expect(plan.shake).toBe('heavy');
    expect(plan.shake in SHAKES).toBe(true);
    expect(plan.sound in SOUNDS).toBe(true);
    expect(plan.visual.name in VISUALS).toBe(true);
  });
  it('fx-settings off removes the shake', () => {
    expect(planCue({ kind: 'valorStrike', amount: 1 }, { strong: false }).shake).toBe('none');
  });
});

describe('result line', () => {
  beforeEach(() => stubDom());
  afterEach(() => unstubDom());
  const run = (log) => {
    const base = createNewSave(0);
    const save = { ...base, teamLevel: 30, bosses: { ...base.bosses, 'goblin-chief': { ...base.bosses['goblin-chief'], cleared: true } } };
    const app = { state: { save, slot: 0 }, navigate: vi.fn(), music: { playStinger() {}, enterMenu() {} }, toast: vi.fn() };
    const result = { outcome: 'win', partyIds: [], duration: 60, log: { heroStats: {}, ...log } };
    const { el } = render(app, {
      bossId: 'goblin-chief', difficulty: 'hard', result, stars: [true, false, false], summary: SUMMARY, advice: null, coopMode: null,
    });
    return el.textContent;
  };
  it('shows the damage only when the strike was used', () => {
    expect(run({ valorStrike: { time: 5, damage: 1234, shieldAbsorbed: 0 } })).toContain(t('result.valorDamage', { n: '1,234' }));
    expect(run({})).not.toContain(t('result.valorDamage', { n: '1,234' }));
  });
});

describe('styles', () => {
  it('valor.css is linked before phone.css, and phone rules stay in the phone media query', () => {
    expect(STYLESHEETS).toContain('styles/valor.css');
    expect(STYLESHEETS.indexOf('styles/valor.css')).toBeLessThan(STYLESHEETS.indexOf('styles/phone.css'));
    const phone = readFileSync('styles/phone.css', 'utf8');
    const at = phone.indexOf('.valor-btn');
    expect(at).toBeGreaterThan(-1);
    expect(phone.lastIndexOf('@media (max-height: 520px)', at)).toBeGreaterThan(-1);
    expect(readFileSync('index.html', 'utf8')).toContain('styles/valor.css');
  });
});
