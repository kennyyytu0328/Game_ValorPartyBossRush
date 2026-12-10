// First-battle hint cards, shown one at a time. Each card has a single 「知道了」 button.
import { t } from '../../i18n/index.js';
import { clear, h } from '../dom.js';

const DOT_ON = '●';
const DOT_OFF = '○';

export const tutorialCards = () => t('battle.tutorial.cards');

export function showTutorial(container, onDone) {
  const layer = h('div', { class: 'tutorial-layer' });
  container.append(layer);
  let index = 0;

  function draw() {
    clear(layer);
    const cards = tutorialCards();
    layer.append(h('div', { class: 'tutorial-card' },
      h('p', { class: 'tutorial-step', text: cards.map((_, i) => (i === index ? DOT_ON : DOT_OFF)).join(' ') }),
      h('p', { class: 'tutorial-text', text: cards[index] }),
      h('button', { class: 'btn btn-primary', text: t('battle.gotIt'), onClick: next })));
  }

  function next() {
    index += 1;
    if (index < tutorialCards().length) {
      draw();
      return;
    }
    layer.remove();
    onDone();
  }

  draw();
}

export const summonCardText = () => t('battle.summonNotice');

// One-off notice card (same look as the tutorial cards). Calls onDone when dismissed.
export function showNoticeCard(container, text, onDone) {
  const layer = h('div', { class: 'tutorial-layer' });
  layer.append(h('div', { class: 'tutorial-card' },
    h('p', { class: 'tutorial-text', text }),
    h('button', {
      class: 'btn btn-primary',
      text: t('battle.gotIt'),
      onClick: () => {
        layer.remove();
        onDone();
      },
    })));
  container.append(layer);
}
