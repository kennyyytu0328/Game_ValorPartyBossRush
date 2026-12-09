import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  maybeShowFormationPrompt, showFormationPrompt, showGuestWaitCard, syncGuestWaitCard,
} from '../../src/ui/battle/formation-prompt.js';
import { stubDom, unstubDom } from './fake-dom.js';

const container = () => document.createElement('div');
const buttons = (el) => el.byTag('button');
const layerOf = (el) => el.children[el.children.length - 1];

const OPTIONS = [
  { id: 'balanced', name: '均衡', desc: '沒有加成,也沒有代價' },
  { id: 'iron-wall', name: '鐵壁陣', desc: '全隊受到的傷害變少,但攻擊變慢' },
];

describe('showFormationPrompt', () => {
  beforeEach(stubDom);
  afterEach(unstubDom);

  it('renders the title, one button per option with name + desc, the current one marked, and the skip button', () => {
    const el = container();
    showFormationPrompt(el, { options: OPTIONS, currentId: 'balanced', onPick: () => {} });
    expect(el.textContent).toContain('魔王變身了!要換陣形嗎?');
    const labels = buttons(el).map((b) => b.textContent);
    expect(labels).toHaveLength(OPTIONS.length + 1);
    expect(labels[0]).toContain('均衡');
    expect(labels[0]).toContain('目前');
    expect(labels[1]).toContain('鐵壁陣');
    expect(labels[1]).toContain('全隊受到的傷害變少');
    expect(labels[1]).not.toContain('目前');
    expect(labels[2]).toBe('不換,繼續');
  });

  it('calls onPick with the id, or null for skip, closes the card, and fires only once', () => {
    const el = container();
    const onPick = vi.fn();
    showFormationPrompt(el, { options: OPTIONS, currentId: 'balanced', onPick });
    const layer = layerOf(el);
    buttons(el)[1].click();
    buttons(el)[2].click();
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith('iron-wall');
    expect(layer.removed).toBe(true);
  });

  it('skip reports null', () => {
    const el = container();
    const onPick = vi.fn();
    showFormationPrompt(el, { options: OPTIONS, currentId: 'balanced', onPick });
    buttons(el)[2].click();
    expect(onPick).toHaveBeenCalledWith(null);
  });

  it('the returned closer removes the card without calling onPick', () => {
    const el = container();
    const onPick = vi.fn();
    const close = showFormationPrompt(el, { options: OPTIONS, currentId: 'balanced', onPick });
    close();
    expect(layerOf(el).removed).toBe(true);
    expect(onPick).not.toHaveBeenCalled();
  });
});

describe('showGuestWaitCard', () => {
  beforeEach(stubDom);
  afterEach(unstubDom);

  it('shows the waiting text and the closer removes it', () => {
    const el = container();
    const close = showGuestWaitCard(el);
    expect(el.textContent).toContain('房主正在選擇陣形…');
    close();
    expect(layerOf(el).removed).toBe(true);
  });
});

function makeCtx(over = {}) {
  const el = container();
  const paused = { value: false };
  const ctx = {
    coopMode: null,
    save: { unlockedFormations: ['iron-wall'] },
    screenEl: el,
    ui: {
      state: { formationId: 'balanced', formationSwitched: false, boss: { phase: 2, def: { phases: [{}] } } },
      formationModal: null,
      formationPromptShown: false,
      speed: 1,
      lastTick: 123,
    },
    loop: {
      pause: vi.fn(() => { paused.value = true; }),
      resume: vi.fn(() => { paused.value = false; }),
      queue: vi.fn(),
      isPaused: () => paused.value,
    },
    stage: { halt: vi.fn() },
    app: { coop: { hostSendControl: vi.fn() } },
    ...over,
  };
  return { ctx, el };
}
const PHASE2 = [{ type: 'phase', phase: 2 }];

describe('maybeShowFormationPrompt', () => {
  beforeEach(stubDom);
  afterEach(unstubDom);

  it('pauses, halts the stage and shows the prompt on phase 2 (solo)', () => {
    const { ctx, el } = makeCtx();
    const refresh = vi.fn();
    maybeShowFormationPrompt(ctx, PHASE2, refresh);
    expect(ctx.loop.pause).toHaveBeenCalled();
    expect(ctx.stage.halt).toHaveBeenCalled();
    expect(el.textContent).toContain('魔王變身了!要換陣形嗎?');
    expect(buttons(el).map((b) => b.textContent)[0]).toContain('均衡');
    expect(buttons(el)).toHaveLength(3);
    expect(ctx.app.coop.hostSendControl).not.toHaveBeenCalled();
    expect(refresh).toHaveBeenCalled();
  });

  it('picking queues setFormation, then resumes with a fresh tick clock', () => {
    const { ctx, el } = makeCtx();
    maybeShowFormationPrompt(ctx, PHASE2, vi.fn());
    buttons(el)[1].click();
    expect(ctx.loop.queue).toHaveBeenCalledWith({ type: 'setFormation', formationId: 'iron-wall' });
    expect(ctx.loop.resume).toHaveBeenCalled();
    expect(ctx.ui.lastTick).toBeNull();
    expect(ctx.ui.formationModal).toBeNull();
  });

  it('skip queues nothing but still resumes', () => {
    const { ctx, el } = makeCtx();
    maybeShowFormationPrompt(ctx, PHASE2, vi.fn());
    buttons(el)[2].click();
    expect(ctx.loop.queue).not.toHaveBeenCalled();
    expect(ctx.loop.resume).toHaveBeenCalled();
  });

  it('picking the current formation is the same as skipping', () => {
    const { ctx, el } = makeCtx();
    maybeShowFormationPrompt(ctx, PHASE2, vi.fn());
    buttons(el)[0].click();
    expect(ctx.loop.queue).not.toHaveBeenCalled();
    expect(ctx.loop.resume).toHaveBeenCalled();
  });

  it('the co-op host also tells guests: paused then resumed, keeping the speed', () => {
    const { ctx, el } = makeCtx({ coopMode: 'host' });
    ctx.ui.speed = 2;
    maybeShowFormationPrompt(ctx, PHASE2, vi.fn());
    expect(ctx.app.coop.hostSendControl).toHaveBeenLastCalledWith({ paused: true, speed: 2 });
    buttons(el)[1].click();
    expect(ctx.app.coop.hostSendControl).toHaveBeenLastCalledWith({ paused: false, speed: 2 });
  });

  it('does nothing without unlocks, for guests, after a switch, without a phase-2 event, or on a boss without phases', () => {
    const cases = [
      [{ save: { unlockedFormations: [] } }, PHASE2],
      [{ coopMode: 'guest' }, PHASE2],
      [{}, [{ type: 'phase', phase: 3 }]],
      [{}, []],
    ];
    for (const [over, events] of cases) {
      const { ctx, el } = makeCtx(over);
      maybeShowFormationPrompt(ctx, events, vi.fn());
      expect(ctx.loop.pause).not.toHaveBeenCalled();
      expect(el.children).toHaveLength(0);
    }
    const switched = makeCtx();
    switched.ctx.ui.state = { ...switched.ctx.ui.state, formationSwitched: true };
    maybeShowFormationPrompt(switched.ctx, PHASE2, vi.fn());
    expect(switched.ctx.loop.pause).not.toHaveBeenCalled();
    const flat = makeCtx();
    flat.ctx.ui.state = { ...flat.ctx.ui.state, boss: { phase: 1, def: {} } };
    maybeShowFormationPrompt(flat.ctx, PHASE2, vi.fn());
    expect(flat.ctx.loop.pause).not.toHaveBeenCalled();
  });

  it('does not open on a battle that ended in the same tick as the transform', () => {
    const { ctx, el } = makeCtx();
    ctx.ui.state = { ...ctx.ui.state, outcome: 'lose' };
    maybeShowFormationPrompt(ctx, PHASE2, vi.fn());
    expect(ctx.loop.pause).not.toHaveBeenCalled();
    expect(ctx.ui.formationPromptShown).toBe(false);
    expect(el.children).toHaveLength(0);
  });

  it('leaves the loop paused when the summon notice is still open in the same frame', () => {
    const { ctx, el } = makeCtx({ coopMode: 'host' });
    ctx.ui.noticeOpen = true;
    ctx.loop.pause();
    maybeShowFormationPrompt(ctx, PHASE2, vi.fn());
    buttons(el)[1].click();
    expect(ctx.loop.resume).not.toHaveBeenCalled();
    expect(ctx.app.coop.hostSendControl).toHaveBeenLastCalledWith({ paused: true, speed: 1 });
  });

  it('asks only once per battle', () => {
    const { ctx, el } = makeCtx();
    maybeShowFormationPrompt(ctx, PHASE2, vi.fn());
    buttons(el)[2].click();
    ctx.loop.pause.mockClear();
    maybeShowFormationPrompt(ctx, PHASE2, vi.fn());
    expect(ctx.loop.pause).not.toHaveBeenCalled();
  });
});

describe('syncGuestWaitCard', () => {
  beforeEach(stubDom);
  afterEach(unstubDom);

  it('opens on a paused tick carrying phase 2 and closes on the next unpaused tick', () => {
    const { ctx, el } = makeCtx({ coopMode: 'guest' });
    syncGuestWaitCard(ctx, { paused: true, events: PHASE2 });
    expect(el.textContent).toContain('房主正在選擇陣形…');
    const layer = layerOf(el);
    syncGuestWaitCard(ctx, { paused: true, events: [] });
    expect(layer.removed).toBe(false);
    expect(el.children).toHaveLength(1);
    syncGuestWaitCard(ctx, { paused: false, events: [] });
    expect(layer.removed).toBe(true);
    expect(ctx.ui.formationModal).toBeNull();
  });

  it('closes on an unpaused control message too, and ignores a paused tick without phase 2', () => {
    const { ctx, el } = makeCtx({ coopMode: 'guest' });
    syncGuestWaitCard(ctx, { paused: true, events: [] });
    expect(el.children).toHaveLength(0);
    syncGuestWaitCard(ctx, { paused: true, events: PHASE2 });
    syncGuestWaitCard(ctx, { paused: false });
    expect(layerOf(el).removed).toBe(true);
  });

  it('does not open the wait card on a finished battle', () => {
    const { ctx, el } = makeCtx({ coopMode: 'guest' });
    ctx.ui.state = { ...ctx.ui.state, outcome: 'win' };
    syncGuestWaitCard(ctx, { paused: true, events: PHASE2 });
    expect(el.children).toHaveLength(0);
  });

  it('never opens two cards for a repeated phase-2 tick', () => {
    const { ctx, el } = makeCtx({ coopMode: 'guest' });
    syncGuestWaitCard(ctx, { paused: true, events: PHASE2 });
    syncGuestWaitCard(ctx, { paused: true, events: PHASE2 });
    expect(el.children).toHaveLength(1);
  });

  it('a forced close (battle end, host gone) removes the card', () => {
    const { ctx, el } = makeCtx({ coopMode: 'guest' });
    syncGuestWaitCard(ctx, { paused: true, events: PHASE2 });
    syncGuestWaitCard(ctx, { close: true });
    expect(layerOf(el).removed).toBe(true);
  });
});
