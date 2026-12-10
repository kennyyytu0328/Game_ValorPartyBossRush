// Phase-2 formation switch: the one-time prompt (solo / co-op host) and the guests' waiting card.
import { canSwitchFormation } from '../../engine/formation.js';
import { availableFormations } from '../formation-view.js';
import { h } from '../dom.js';

const PHASE_TWO = 2;
export const PROMPT_TITLE = '魔王變強了!要換陣形嗎?';
export const SKIP_TEXT = '不換,繼續';
export const CURRENT_TEXT = '目前';
export const WAIT_TEXT = '房主正在選擇陣形…';

// A card in the same layer the tutorial / notice cards use. Returns a closer (idempotent).
function mountCard(container, cardClass, children) {
  const layer = h('div', { class: 'tutorial-layer' }, h('div', { class: `tutorial-card ${cardClass}` }, ...children));
  container.append(layer);
  return () => layer.remove();
}

function optionButton(def, currentId, pick) {
  const current = def.id === currentId;
  return h('button', {
    class: `btn formation-option${current ? ' active' : ''}`,
    attrs: { 'data-formation': def.id },
    onClick: () => pick(def.id),
  },
  h('strong', { text: current ? `${def.name}(${CURRENT_TEXT})` : def.name }),
  h('span', { class: 'formation-option-desc dim', text: def.desc }));
}

// onPick(formationId | null): null means 「不換,繼續」. The card closes itself on the first pick.
export function showFormationPrompt(container, { options, currentId, onPick }) {
  let close = () => {};
  let done = false;
  const pick = (id) => {
    if (done) return;
    done = true;
    close();
    onPick(id);
  };
  close = mountCard(container, 'formation-prompt', [
    h('p', { class: 'tutorial-text', text: PROMPT_TITLE }),
    h('div', { class: 'formation-prompt-options' }, ...options.map((def) => optionButton(def, currentId, pick))),
    h('button', { class: 'btn btn-primary', text: SKIP_TEXT, onClick: () => pick(null) }),
  ]);
  return () => { done = true; close(); };
}

export function showGuestWaitCard(container) {
  return mountCard(container, 'formation-wait', [h('p', { class: 'tutorial-text', text: WAIT_TEXT })]);
}

// The transform and the last hero's death can land in the same tick: nothing to switch on a finished battle.
const battleOver = (ui) => (ui.state?.outcome ?? null) !== null;

const hasPhaseTwo = (events) => (events ?? []).some((e) => e.type === 'phase' && e.phase === PHASE_TWO);

function closeModal(ui) {
  ui.formationModal?.();
  ui.formationModal = null;
}

function sendHostControl(ctx, paused) {
  if (ctx.coopMode === 'host') ctx.app.coop.hostSendControl({ paused, speed: ctx.ui.speed });
}

// Solo and co-op host: the boss just transformed and a switch is still allowed -> pause and ask once.
export function maybeShowFormationPrompt(ctx, events, refresh) {
  const { ui } = ctx;
  if (ctx.coopMode === 'guest' || ui.formationPromptShown || battleOver(ui) || !hasPhaseTwo(events)) return;
  const options = availableFormations(ctx.save);
  if (options.length === 0 || !canSwitchFormation(ui.state)) return;
  ui.formationPromptShown = true;
  ctx.loop.pause();
  ctx.stage.halt();
  sendHostControl(ctx, true);
  const currentId = ui.state.formationId;
  ui.formationModal = showFormationPrompt(ctx.screenEl, {
    options,
    currentId,
    onPick: (id) => {
      ui.formationModal = null;
      if (id !== null && id !== currentId) ctx.loop.queue({ type: 'setFormation', formationId: id });
      ui.lastTick = null;
      // another card (the first-summon notice) may still be open in the same frame: it resumes on its own close
      if (!ui.noticeOpen) ctx.loop.resume();
      sendHostControl(ctx, ctx.loop.isPaused());
      refresh();
    },
  });
  refresh();
}

// Guest: follow the host's pause. A paused tick that carries the transform opens the card;
// any unpaused tick/control, or `close` (battle end, host gone), removes it.
export function syncGuestWaitCard(ctx, { paused = false, events = [], close = false }) {
  const { ui } = ctx;
  if (close || !paused) {
    closeModal(ui);
    return;
  }
  if (!ui.formationModal && !battleOver(ui) && hasPhaseTwo(events)) ui.formationModal = showGuestWaitCard(ctx.screenEl);
}
