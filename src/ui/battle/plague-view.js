// Plague on a hero card: a ring that fills as the next spread nears, and a tag on the hero who will catch it next.
// Pure state reading plus a small patcher; render.js only wires these in.
import { PLAGUE_KIND } from '../../data/vocab.js';
import { nextPlagueTarget } from '../../engine/plague.js';
import { t } from '../../i18n/index.js';
import { h } from '../dom.js';

const PROGRESS_STEPS = 100;
const PROGRESS_VAR = '--plague-progress';
const RING_ON = 'plague-ring';
const RING_OFF = 'plague-ring is-off';
const NEXT_ON = 'plague-next';
const NEXT_OFF = 'plague-next is-off';

const clamp01 = (n) => Math.min(1, Math.max(0, n));

// A dead hero keeps the status object (death never clears it), so everything here requires `alive`.
export function plagueCardState(hero, state) {
  const status = hero.alive ? hero.statuses.find((s) => s.kind === PLAGUE_KIND) : null;
  const next = nextPlagueTarget(state)?.id === hero.id;
  if (!status) return { infected: false, progress: 0, next };
  const progress = status.spreadEvery > 0 ? clamp01(1 - status.spreadTimer / status.spreadEvery) : 0;
  return { infected: true, progress, next };
}

export function makePlagueParts() {
  return {
    ring: h('div', { class: RING_OFF, attrs: { 'aria-hidden': 'true' } }),
    nextMark: h('div', { class: NEXT_OFF, text: t('battle.plagueNext') }),
  };
}

function setFlag(cache, key, el, className) {
  if (cache.get(key) === className) return;
  cache.set(key, className);
  el.className = className;
}

export function patchPlague(cache, parts, cardState) {
  const { ring, nextMark } = parts;
  setFlag(cache, ring, ring, cardState.infected ? RING_ON : RING_OFF);
  setFlag(cache, nextMark, nextMark, cardState.next ? NEXT_ON : NEXT_OFF);
  if (!cardState.infected) return;
  const value = String(Math.round(cardState.progress * PROGRESS_STEPS) / PROGRESS_STEPS);
  if (cache.get(PROGRESS_VAR) === undefined) cache.set(PROGRESS_VAR, new Map());
  const seen = cache.get(PROGRESS_VAR);
  if (seen.get(ring) === value) return;
  seen.set(ring, value);
  ring.style.setProperty(PROGRESS_VAR, value);
}
