// First-battle hint cards, shown one at a time. Each card has a single 「知道了」 button.
import { clear, h } from '../dom.js';

const DOT_ON = '●';
const DOT_OFF = '○';

export const TUTORIAL_CARDS = [
  '普通攻擊會自動進行',
  '點下面的按鈕放技能',
  '魔王頭上出現紅色讀條時,快用發亮的技能應對!',
];

export function showTutorial(container, onDone) {
  const layer = h('div', { class: 'tutorial-layer' });
  container.append(layer);
  let index = 0;

  function draw() {
    clear(layer);
    layer.append(h('div', { class: 'tutorial-card' },
      h('p', { class: 'tutorial-step', text: TUTORIAL_CARDS.map((_, i) => (i === index ? DOT_ON : DOT_OFF)).join(' ') }),
      h('p', { class: 'tutorial-text', text: TUTORIAL_CARDS[index] }),
      h('button', { class: 'btn btn-primary', text: '知道了', onClick: next })));
  }

  function next() {
    index += 1;
    if (index < TUTORIAL_CARDS.length) {
      draw();
      return;
    }
    layer.remove();
    onDone();
  }

  draw();
}

export const SUMMON_CARD_TEXT = '小怪出現了!點一下小怪,全隊就會先打牠。';

// One-off notice card (same look as the tutorial cards). Calls onDone when dismissed.
export function showNoticeCard(container, text, onDone) {
  const layer = h('div', { class: 'tutorial-layer' });
  layer.append(h('div', { class: 'tutorial-card' },
    h('p', { class: 'tutorial-text', text }),
    h('button', {
      class: 'btn btn-primary',
      text: '知道了',
      onClick: () => {
        layer.remove();
        onDone();
      },
    })));
  container.append(layer);
}
