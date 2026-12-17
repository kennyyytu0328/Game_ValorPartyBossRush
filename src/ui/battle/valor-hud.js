// Valor Strike HUD (Hard battles only): a gauge and one button. Reads state.valor; never writes it.
import { t } from '../../i18n/index.js';
import { canStrike } from '../../engine/valor.js';
import { h } from '../dom.js';

const PERCENT = 100;

export function makeValorHud(onClick) {
  const bar = h('div', { class: 'valor-fill' });
  const label = h('span', { class: 'valor-label', text: t('battle.valor.label') });
  const button = h('button', {
    class: 'btn valor-btn', text: t('battle.valor.strike'), disabled: true, onClick: () => onClick?.(),
  });
  const el = h('div', { class: 'valor-hud is-off' }, label, h('div', { class: 'valor-bar' }, bar), button);
  return { el, bar, label, button };
}

// What the button sends for this player, or null when there is nothing to send.
export function valorButtonCommand(state, myId) {
  const { valor } = state;
  if (!canStrike(state)) return null;
  const playerId = myId ?? null;
  if (!valor.needsConfirm) return { type: 'valorStrike', playerId };
  if (!valor.prep) return { type: 'valorPrep', playerId };
  if (valor.prep.playerId === playerId) return { type: 'valorCancel', playerId };
  return { type: 'valorStrike', playerId };
}

function buttonModel(state, myId) {
  const { valor } = state;
  if (valor.used) return { text: t('battle.valor.used'), cls: 'btn valor-btn', disabled: true };
  if (!canStrike(state)) return { text: t('battle.valor.strike'), cls: 'btn valor-btn', disabled: true };
  const prep = valor.needsConfirm ? valor.prep : null;
  if (!prep) return { text: t('battle.valor.strike'), cls: 'btn valor-btn is-ready', disabled: false };
  const mine = prep.playerId === (myId ?? null);
  return {
    text: t(mine ? 'battle.valor.waiting' : 'battle.valor.confirm'),
    cls: `btn valor-btn ${mine ? 'is-waiting' : 'is-ready is-confirm'}`,
    disabled: false,
  };
}

function setIf(cache, key, value, apply) {
  if (cache.get(key) === value) return;
  cache.set(key, value);
  apply(value);
}

export function patchValorHud(cache, view, state, { myId = null } = {}) {
  const { valor } = state;
  setIf(cache, 'valor:cls', !valor ? 'valor-hud is-off' : `valor-hud${valor.used ? ' is-used' : ''}`, (c) => { view.el.className = c; });
  if (!valor) return;
  const pct = Math.min(PERCENT, Math.round((valor.gauge / valor.max) * PERCENT));
  setIf(cache, 'valor:fill', `${pct}%`, (w) => { view.bar.style.width = w; });
  const model = buttonModel(state, myId);
  setIf(cache, 'valor:btncls', model.cls, (c) => { view.button.className = c; });
  setIf(cache, 'valor:btntext', model.text, (text) => { view.button.textContent = text; });
  setIf(cache, 'valor:dis', model.disabled, (d) => { view.button.disabled = d; });
}
