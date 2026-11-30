import { h } from '../dom.js';

export function makePlaceholder(title) {
  return {
    render(app) {
      const el = h('section', { class: 'screen placeholder' },
        h('h1', { text: title }),
        h('p', { class: 'dim', text: '這個畫面還在準備中。' }),
        h('button', { class: 'btn', text: '回主選單', onClick: () => app.closeSlot() }));
      return { el };
    },
  };
}
