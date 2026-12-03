import { BOSSES } from '../../data/bosses.js';
import { playableChapters } from '../../data/chapters.js';
import { HEROES } from '../../data/heroes.js';
import { ROLES } from '../../data/vocab.js';
import { shouldRemindBackup } from '../../save/code.js';
import { SLOT_COUNT } from '../../save/storage.js';
import { slotSummary } from '../app.js';
import { clear, h } from '../dom.js';
import { createTitleShowcase } from '../3d/showcase.js';

const TITLE = '勇氣小隊：魔王討伐';
const SUBTITLE = '3D 奇幻組隊・魔王討伐冒險';
const TAGLINE = '挑選 5 位英雄，看穿魔王讀條，用護盾、治療與打斷逆轉戰局！';
const SLOT_NAMES = ['存檔一', '存檔二', '存檔三'];
const NO_STORAGE_TEXT = '這個瀏覽器目前無法保存進度';

const HOW_TO_PLAY = [
  { icon: '🛡', title: '1. 自由組成 5 人小隊', text: `從 ${ROLES.length} 大職業、${HEROES.length} 位英雄中挑選前排與後排，依魔王特性搭配陣容。` },
  { icon: '⚡', title: '2. 看穿讀條、見招拆招', text: '英雄會自動普攻！你的任務是在關鍵時刻按下護盾、補血、打斷與大招。' },
  { icon: '🔥', title: '3. 升級技能、挑戰各大章節', text: '打贏魔王解鎖新英雄與技能點，一步步攻略各大章節與終極魔王！' },
];

function confirmDelete(app, n) {
  app.confirm('要刪除這個存檔嗎?刪掉就找不回來了。', () => {
    app.storage.deleteSlot(n);
    app.navigate('menu', { showSlots: true });
  });
}

function findLatestSave(app) {
  let latest = null;
  for (let n = 1; n <= SLOT_COUNT; n += 1) {
    const loaded = app.storage.loadSlot(n);
    const summary = slotSummary(loaded);
    if (summary.kind !== 'save') continue;
    const updatedAt = loaded.save?.updatedAt ?? 0;
    if (!latest || updatedAt >= latest.updatedAt) {
      latest = { slot: n, summary, loaded, updatedAt };
    }
  }
  return latest;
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

function howToModal(onClose) {
  const close = () => onClose();
  return h('div', { class: 'backdrop', onClick: (e) => { if (e.target === e.currentTarget) close(); } },
    h('div', { class: 'dialog howto-dialog' },
      h('h2', { class: 'howto-title', text: '📖 玩法說明' }),
      h('div', { class: 'howto-list' }, ...HOW_TO_PLAY.map((item) => h('div', { class: 'howto-item' },
        h('span', { class: 'howto-icon', text: item.icon }),
        h('div', {}, h('strong', { text: item.title }), h('p', { text: item.text }))))),
      h('div', { class: 'dialog-actions' },
        h('button', { class: 'btn btn-primary', text: '知道了，出發！', onClick: close }))));
}

export function render(app, params = {}) {
  let showSlots = Boolean(params.showSlots);
  let howtoOpen = false;
  const latest = findLatestSave(app);

  const stageBg = h('div', { class: 'home-3d-bg' });
  const content = h('div', { class: 'home-content' });
  const modalHost = h('div', { class: 'home-modal-host' });

  function drawModal() {
    clear(modalHost);
    if (howtoOpen) modalHost.append(howToModal(() => { howtoOpen = false; drawModal(); }));
  }

  function draw() {
    clear(content);
    if (showSlots) {
      const slots = [];
      for (let n = 1; n <= SLOT_COUNT; n += 1) slots.push(slotCard(app, n));
      content.append(
        h('div', { class: 'screen-head home-slots-head' },
          h('button', { class: 'btn', text: '← 回首頁', onClick: () => { showSlots = false; draw(); } }),
          h('h1', { class: 'slots-heading', text: '選擇存檔' })));
      if (!app.storage.available) content.append(h('p', { class: 'banner-warn', text: NO_STORAGE_TEXT }));
      content.append(h('div', { class: 'slot-row' }, ...slots));
      return;
    }

    const primaryLabel = latest ? '▶ 繼續冒險' : '⚔ 開始冒險';
    const primaryAction = () => {
      if (latest) app.openSlot(latest.slot);
      else app.newGame(1);
    };
    const saveHint = latest
      ? `${SLOT_NAMES[latest.slot - 1]}・隊伍 Lv ${latest.summary.level}・已通關 ${latest.summary.clearedCount} 隻魔王・★ ${latest.summary.starCount}`
      : `${playableChapters().length} 大章節・${BOSSES.length} 隻 3D 魔王・${HEROES.length} 位英雄等你集結`;

    content.append(
      h('div', { class: 'home-layout' },
        h('div', { class: 'home-top-banner' },
          h('span', { class: 'home-badge', text: SUBTITLE }),
          h('h1', { class: 'game-title home-title', text: TITLE }),
          h('p', { class: 'home-tagline', text: TAGLINE })),
        h('div', { class: 'home-bottom-dock' },
          app.storage.available ? null : h('p', { class: 'banner-warn', text: NO_STORAGE_TEXT }),
          h('div', { class: 'home-actions' },
            h('button', { class: 'btn btn-primary home-play-btn', text: primaryLabel, onClick: primaryAction }),
            h('button', { class: 'btn home-coop-btn', text: '👥 多人組隊', onClick: () => app.navigate('coop') }),
            h('button', { class: 'btn home-sub-btn', text: '💾 切換存檔', onClick: () => { showSlots = true; draw(); } }),
            h('button', { class: 'btn home-sub-btn', text: '📖 玩法說明', onClick: () => { howtoOpen = true; drawModal(); } })),
          h('p', { class: 'home-save-hint', text: saveHint }))));
  }

  draw();
  drawModal();

  const el = h('section', { class: 'screen menu home-screen' }, stageBg, content, modalHost);
  const showcase = createTitleShowcase({ container: stageBg });
  return { el, dispose: () => showcase.dispose() };
}
