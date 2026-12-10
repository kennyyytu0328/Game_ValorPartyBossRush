import { BOSSES } from '../../data/bosses.js';
import { playableChapters } from '../../data/chapters.js';
import { HEROES } from '../../data/heroes.js';
import { ROLES } from '../../data/vocab.js';
import { shouldRemindBackup } from '../../save/code.js';
import { SLOT_COUNT } from '../../save/storage.js';
import { findLatestSave as findLatest, slotSummary } from '../app.js';
import { t } from '../../i18n/index.js';
import { clear, h } from '../dom.js';
import { languageToggle } from '../lang-toggle.js';

const HOW_TO_ICONS = ['🛡', '⚡', '🔥'];
const slotName = (n) => t(`menu.slotName.${n}`);

function howToPlay() {
  return HOW_TO_ICONS.map((icon, i) => ({
    icon,
    title: t(`menu.howto.${i + 1}.title`),
    text: t(`menu.howto.${i + 1}.text`, { roles: ROLES.length, heroes: HEROES.length }),
  }));
}

function confirmDelete(app, n) {
  app.confirm(t('menu.deleteConfirm'), () => {
    app.storage.deleteSlot(n);
    app.navigate('menu', { showSlots: true });
  });
}

const findLatestSave = (app) => findLatest(app.storage);

function slotBody(app, n, loaded, summary) {
  if (summary.kind === 'empty') {
    return [
      h('p', { class: 'dim', text: t('menu.slot.empty') }),
      h('button', { class: 'btn btn-primary', text: t('menu.newGame'), onClick: () => app.newGame(n) }),
    ];
  }
  if (summary.kind === 'corrupt') {
    return [
      h('p', { class: 'warn', text: t('menu.slot.corrupt') }),
      h('button', { class: 'btn btn-danger', text: t('menu.delete'), onClick: () => confirmDelete(app, n) }),
    ];
  }
  const text = t('menu.slot.summary', { level: summary.level, cleared: summary.clearedCount, stars: summary.starCount });
  const body = [
    h('p', { text }),
    h('button', { class: 'btn btn-primary', text: t('menu.continue'), onClick: () => app.openSlot(n) }),
  ];
  if (shouldRemindBackup(loaded.save, app.now())) {
    body.push(h('button', { class: 'btn btn-remind', text: t('menu.backupDue'), onClick: () => app.openSlot(n, 'settings') }));
  }
  return body;
}

function slotCard(app, n) {
  const loaded = app.storage.loadSlot(n);
  return h('article', { class: 'slot-card' },
    h('h2', { text: slotName(n) }),
    ...slotBody(app, n, loaded, slotSummary(loaded)));
}

function howToModal(onClose) {
  const close = () => onClose();
  return h('div', { class: 'backdrop', onClick: (e) => { if (e.target === e.currentTarget) close(); } },
    h('div', { class: 'dialog howto-dialog' },
      h('h2', { class: 'howto-title', text: t('menu.howto.heading') }),
      h('div', { class: 'howto-list' }, ...howToPlay().map((item) => h('div', { class: 'howto-item' },
        h('span', { class: 'howto-icon', text: item.icon }),
        h('div', {}, h('strong', { text: item.title }), h('p', { text: item.text }))))),
      h('div', { class: 'dialog-actions' },
        h('button', { class: 'btn btn-primary', text: t('menu.howto.ok'), onClick: close }))));
}

export function render(app, params = {}) {
  let showSlots = Boolean(params.showSlots);
  let howtoOpen = false;
  const latest = findLatestSave(app);

  const stageBg = h('div', { class: 'home-art-bg', attrs: { 'aria-hidden': 'true' } });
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
          h('button', { class: 'btn', text: t('menu.backHome'), onClick: () => { showSlots = false; draw(); } }),
          h('h1', { class: 'slots-heading', text: t('menu.chooseSave') })));
      if (!app.storage.available) content.append(h('p', { class: 'banner-warn', text: t('menu.noStorage') }));
      content.append(h('div', { class: 'slot-row' }, ...slots));
      return;
    }

    const primaryLabel = latest ? t('menu.play.continue') : t('menu.play.start');
    const primaryAction = () => {
      if (latest) app.openSlot(latest.slot);
      else app.newGame(1);
    };
    const saveHint = latest
      ? t('menu.saveHint.latest', { slot: slotName(latest.slot), level: latest.summary.level, cleared: latest.summary.clearedCount, stars: latest.summary.starCount })
      : t('menu.saveHint.new', { chapters: playableChapters().length, bosses: BOSSES.length, heroes: HEROES.length });

    content.append(
      h('div', { class: 'home-layout' },
        languageToggle(app),
        h('div', { class: 'home-top-banner' },
          h('span', { class: 'home-badge', text: t('menu.subtitle') }),
          h('h1', { class: 'game-title home-title', text: t('menu.title') }),
          h('p', { class: 'home-tagline', text: t('menu.tagline') })),
        h('div', { class: 'home-bottom-dock' },
          app.storage.available ? null : h('p', { class: 'banner-warn', text: t('menu.noStorage') }),
          h('div', { class: 'home-actions' },
            h('button', { class: 'btn btn-primary home-play-btn', text: primaryLabel, onClick: primaryAction }),
            h('button', { class: 'btn home-coop-btn', text: t('menu.coop'), onClick: () => app.navigate('coop') }),
            h('button', { class: 'btn home-sub-btn', text: t('menu.switchSave'), onClick: () => { showSlots = true; draw(); } }),
            h('button', { class: 'btn home-sub-btn', text: t('menu.howtoBtn'), onClick: () => { howtoOpen = true; drawModal(); } })),
          h('p', { class: 'home-save-hint', text: saveHint }))));
  }

  draw();
  drawModal();

  const el = h('section', { class: 'screen menu home-screen' }, stageBg, content, modalHost);
  return { el, dispose() {} };
}
