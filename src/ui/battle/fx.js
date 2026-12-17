// Turns engine events into transient effects (floating numbers, flashes). Never reads or writes game state.
import { t } from '../../i18n/index.js';
import { BOSS_ID } from '../../engine/constants.js';
import { h } from '../dom.js';

export const FLOAT_MS = 900;
// Matches the 1.1 s animation of .float-valor in styles/valor.css
export const VALOR_FLOAT_MS = 1100;
const FLASH_MS = 260;
const MAX_FLOATS_PER_UNIT = 6;
const STEP_PX = 24;
const PCT_CENTER = 50;


export function layerOf(viewEl, unitId) {
  if (unitId === undefined) return null;
  const unit = viewEl.querySelector(`[data-unit="${CSS.escape(unitId)}"]`);
  return unit ? unit.querySelector('.fx-layer') : null;
}

// Alternate left/right of center so several numbers on one target do not stack.
function offsetFor(n) {
  const side = n % 2 === 0 ? 1 : -1;
  return side * Math.ceil(n / 2) * STEP_PX;
}

function spawn(layer, className, text, ms) {
  const node = h('span', { class: className, text });
  layer.append(node);
  setTimeout(() => node.remove(), ms);
  return node;
}

function floatText(layer, count, className, text, ms = FLOAT_MS) {
  if (count >= MAX_FLOATS_PER_UNIT) return;
  const node = spawn(layer, `float ${className}`, text, ms);
  node.style.left = `calc(${PCT_CENTER}% + ${offsetFor(count)}px + var(--fx-dx, 0px))`;
}

function flash(layer, className) {
  const node = h('div', { class: `flash ${className}` });
  layer.append(node);
  setTimeout(() => node.remove(), FLASH_MS);
}

function onDamage(layer, event, count) {
  if (event.immune) {
    floatText(layer, count, 'float-info', t('battle.fx.immune'));
    return;
  }
  if (!(event.amount > 0)) return;
  // A Valor Strike already floats its own number; its damage event only flashes
  if (event.cause === 'valor') {
    flash(layer, 'flash-hit');
    return;
  }
  const tone = layer.parentElement.classList.contains('hero-card') ? 'float-hurt' : 'float-dmg';
  floatText(layer, count, event.crit ? `${tone} float-crit` : tone, `${event.amount}${event.crit ? '!' : ''}`);
  flash(layer, 'flash-hit');
}

function dispatch(layer, event, count) {
  switch (event.type) {
    case 'damage': onDamage(layer, event, count); break;
    case 'heal': floatText(layer, count, 'float-heal', `+${event.amount}`); break;
    case 'shield':
      floatText(layer, count, 'float-shield', `+${event.amount}`);
      flash(layer, 'flash-shield');
      break;
    case 'unitDown': floatText(layer, count, 'float-info', t('battle.down')); break;
    case 'valorStrike': floatText(layer, count, 'float-valor', `${event.amount}!`, VALOR_FLOAT_MS); break;
    case 'skillUsed': flash(layer, 'flash-cast'); break;
    case 'bossShieldBroken': floatText(layer, count, 'float-info', t('battle.fx.shieldBroken')); break;
    case 'enrage': floatText(layer, count, 'float-info', t('battle.fx.enrage')); break;
    case 'statusApplied':
      if (event.kind === 'stagger') floatText(layer, count, 'float-info', t('battle.fx.stagger'));
      if (event.kind === 'atkUp') flash(layer, 'flash-rage');
      break;
    default: break;
  }
}

// The unit an event is drawn on; skillUsed shows on the caster, everything else on the target.
function anchorOf(event) {
  if (event.type === 'valorStrike') return BOSS_ID;
  return event.type === 'skillUsed' ? event.sourceId : event.targetId;
}

export function playEvents(viewEl, events) {
  const counts = new Map();
  for (const event of events) {
    const id = anchorOf(event);
    const layer = layerOf(viewEl, id);
    if (!layer) continue;
    const count = counts.get(id) ?? 0;
    counts.set(id, count + 1);
    dispatch(layer, event, count);
  }
}
