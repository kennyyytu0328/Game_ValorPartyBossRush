import { shouldRemindBackup } from '../../save/code.js';
import { SLOT_COUNT } from '../../save/storage.js';
import { slotSummary } from '../app.js';
import { h } from '../dom.js';

const TITLE = '勇氣小隊:魔王討伐';
const SLOT_NAMES = ['存檔一', '存檔二', '存檔三'];
const NO_STORAGE_TEXT = '這個瀏覽器目前無法保存進度';

function confirmDelete(app, n) {
  app.confirm('要刪除這個存檔嗎?刪掉就找不回來了。', () => {
    app.storage.deleteSlot(n);
    app.navigate('menu');
  });
}

function slotBody(app, n, loaded, summary) {
  if (summary.kind === 'empty') {
    return [
      h('p', { class: 'dim', text: '還沒有進度' }),
      h('button', { class: 'btn btn-primary', text: '新遊戲', onClick: () => app.newGame(n) }),
    ];
  }
  if (summary.kind === 'corrupt') {
    return [
      h('p', { class: 'warn', text: '這個存檔讀不出來' }),
      h('button', { class: 'btn btn-danger', text: '刪除', onClick: () => confirmDelete(app, n) }),
    ];
  }
  const text = `隊伍等級 ${summary.level}・已通關 ${summary.clearedCount} 隻・★ ${summary.starCount}`;
  const body = [
    h('p', { text }),
    h('button', { class: 'btn btn-primary', text: '繼續', onClick: () => app.openSlot(n) }),
  ];
  if (shouldRemindBackup(loaded.save, app.now())) {
    body.push(h('button', { class: 'btn btn-remind', text: '該備份了', onClick: () => app.openSlot(n, 'settings') }));
  }
  return body;
}

function slotCard(app, n) {
  const loaded = app.storage.loadSlot(n);
  return h('article', { class: 'slot-card' },
    h('h2', { text: SLOT_NAMES[n - 1] }),
    ...slotBody(app, n, loaded, slotSummary(loaded)));
}

export function render(app) {
  const slots = [];
  for (let n = 1; n <= SLOT_COUNT; n += 1) slots.push(slotCard(app, n));
  const el = h('section', { class: 'screen menu' },
    h('h1', { class: 'game-title', text: TITLE }),
    app.storage.available ? null : h('p', { class: 'banner-warn', text: NO_STORAGE_TEXT }),
    h('div', { class: 'slot-row' }, ...slots));
  return { el };
}
