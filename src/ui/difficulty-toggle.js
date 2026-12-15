import { DIFFICULTY_HARD, DIFFICULTY_NORMAL } from '../data/hard.js';
import { t } from '../i18n/index.js';
import { h } from './dom.js';

// Two-way Normal / Hard switch. Hard stays disabled (with the reason beside it) until Normal is cleared.
export function difficultyToggle({ value, hardUnlocked, onChange }) {
  const option = (id, label, disabled) => h('button', {
    class: `btn choice${value === id ? ' active' : ''}`,
    text: label,
    disabled,
    attrs: { 'aria-pressed': value === id },
    onClick: () => { if (!disabled) onChange(id); },
  });
  return h('div', { class: 'difficulty-toggle' },
    option(DIFFICULTY_NORMAL, t('difficulty.normal'), false),
    option(DIFFICULTY_HARD, t('difficulty.hard'), !hardUnlocked),
    hardUnlocked ? null : h('span', { class: 'dim difficulty-locked', text: t('boss.hardLocked') }));
}
