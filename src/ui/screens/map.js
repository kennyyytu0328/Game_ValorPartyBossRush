import { latestUnlockedChapter, playableChapters, upcomingChapterBanner } from '../../data/chapters.js';
import { levelCap, xpToNext } from '../../game/progression.js';
import { clear, h } from '../dom.js';
import { portrait } from '../portrait.js';
import { levelCapMessage, mapNodes } from '../view-models.js';
import { createMapShowcase } from '../3d/showcase.js';

const STATUS_TEXT = { locked: '先打贏前一隻', open: '可以挑戰', cleared: '已通關' };
const LEVEL_HELP_TITLE = '打魔王拿經驗值就能全隊一起升級，每升 1 級所有英雄的血量與攻擊力都會變強！';
const STAR_FULL = '★';
const STAR_EMPTY = '☆';
const PERCENT = 100;

function xpBar(save) {
  const capped = save.teamLevel >= levelCap(save);
  const need = xpToNext(save.teamLevel);
  const ratio = capped ? 1 : Math.min(save.xp / need, 1);
  const percent = Math.round(ratio * PERCENT);
  const fill = h('div', { class: 'xp-fill' });
  fill.style.setProperty('--fill', `${percent}%`);
  return h('div', { class: 'xp-block' },
    h('div', { class: 'xp-bar', attrs: { role: 'progressbar', 'aria-valuenow': percent, 'aria-valuemin': 0, 'aria-valuemax': PERCENT } }, fill),
    h('span', { class: 'xp-text', text: capped ? '等級已滿' : `經驗 ${save.xp} / ${need}` }),
    capped ? h('p', { class: 'cap-hint', text: levelCapMessage(save) }) : null);
}

function chip(label, value, helpBtn = null, modifier = '') {
  const head = helpBtn
    ? h('span', { class: 'stat-label-row' }, h('span', { class: 'stat-label', text: label }), helpBtn)
    : h('span', { class: 'stat-label', text: label });
  return h('div', { class: `stat-chip${modifier ? ` ${modifier}` : ''}` }, head, h('strong', { text: String(value) }));
}

function topBar(app, save, onToggleLevelHelp, helpOpen) {
  const helpBtn = h('button', {
    class: `help-dot${helpOpen ? ' active' : ''}`,
    text: '?',
    attrs: {
      type: 'button',
      title: LEVEL_HELP_TITLE,
      'aria-label': '隊伍等級說明',
      'aria-expanded': String(helpOpen),
    },
    onClick: onToggleLevelHelp,
  });
  return h('header', { class: 'map-bar' },
    chip('隊伍等級', save.teamLevel, helpBtn),
    xpBar(save),
    chip('技能點', save.skillPoints, null, 'stat-skill'),
    h('div', { class: 'bar-actions' },
      h('button', { class: 'btn', text: '👥 組隊', onClick: () => app.navigate('coop') }),
      h('button', { class: 'btn', text: '英雄', onClick: () => app.navigate('heroes') }),
      h('button', { class: 'btn', text: '設定', onClick: () => app.navigate('settings') }),
      h('button', { class: 'btn', text: '回主選單', onClick: () => app.closeSlot() })));
}

function levelHelpBox(save, onClose) {
  const cap = levelCap(save);
  return h('div', { class: 'level-help-box', attrs: { role: 'note' } },
    h('div', { class: 'level-help-body' },
      h('strong', { text: '💡 什麼是隊伍等級？' }),
      h('ul', { class: 'level-help-list' },
        h('li', { text: '怎麼升級：打魔王就能拿到經驗值（打輸也會拿到一點！），也可以重打前面的魔王練等。' }),
        h('li', { text: '升級效果：全隊共用同一個等級！每升 1 級，所有英雄的血量和攻擊力都會一起變強，新夥伴加入也會直接跟上。' }),
        h('li', { text: `等級上限：目前最高可升到 ${cap} 級，打贏章節魔王就能再提高上限！` }))),
    h('button', { class: 'btn', text: '知道了', onClick: onClose }));
}

function nodeCard(app, node) {
  const locked = node.status === 'locked';
  const starCount = node.stars.filter(Boolean).length;
  const stars = node.stars.map((on) => h('span', { class: on ? 'star on' : 'star', text: on ? STAR_FULL : STAR_EMPTY }));
  return h('button', {
    class: `node-card node-${node.status}`,
    disabled: locked,
    attrs: { 'aria-label': `${node.stage} ${node.name}` },
    onClick: () => app.navigate('bossInfo', { bossId: node.bossId }),
  },
  h('span', { class: 'node-stage', text: node.stage }),
  locked ? h('div', { class: 'portrait portrait-enemy node-lock', text: '🔒' }) : portrait('enemy', node.bossId),
  h('strong', { class: 'node-name', text: node.name }),
  h('span', { class: 'node-stars', attrs: { 'aria-label': `${starCount} 顆星` } }, ...stars),
  h('span', { class: `node-status status-${node.status}`, text: STATUS_TEXT[node.status] }),
  locked ? null : h('span', { class: 'dim node-level', text: `建議等級 ${node.recommendedLevel}` }));
}

export function render(app, params = {}) {
  const save = app.state.save;
  const allNodes = mapNodes(save);
  const chapters = playableChapters();
  let activeChapter = params.chapter ?? latestUnlockedChapter(allNodes, chapters[0]?.id ?? 1);
  let showcase = null;
  let showLevelHelp = false;

  const headerSlot = h('div', { class: 'map-header-slot' });
  const tabsRow = h('div', { class: 'chapter-tabs' });
  const stageBox = h('div', { class: 'map-3d-stage' });
  const nodeRow = h('div', { class: 'node-row' });

  function drawHeader() {
    clear(headerSlot);
    const toggle = () => { showLevelHelp = !showLevelHelp; drawHeader(); };
    headerSlot.append(topBar(app, save, toggle, showLevelHelp));
    if (showLevelHelp) {
      headerSlot.append(levelHelpBox(save, () => { showLevelHelp = false; drawHeader(); }));
    }
  }

  function drawChapter() {
    if (showcase) showcase.dispose();
    showcase = null;
    el.setAttribute('data-chapter', String(activeChapter));
    clear(tabsRow);
    for (const ch of chapters) {
      tabsRow.append(h('button', {
        class: `btn chapter-tab${ch.id === activeChapter ? ' active' : ''}`,
        text: ch.title,
        attrs: { 'aria-pressed': ch.id === activeChapter, 'data-chapter': ch.id },
        onClick: () => {
          if (activeChapter === ch.id) return;
          activeChapter = ch.id;
          drawChapter();
        },
      }));
    }

    const nodes = allNodes.filter((n) => n.chapter === activeChapter);
    clear(stageBox);
    stageBox.style.display = '';
    stageBox.append(h('span', { class: 'showcase-badge', text: '3D 地圖・點魔王直接挑戰' }));
    showcase = createMapShowcase({
      container: stageBox,
      nodes,
      chapter: activeChapter,
      onSelect: (bossId) => app.navigate('bossInfo', { bossId }),
    });
    if (!showcase.active) stageBox.style.display = 'none';

    clear(nodeRow);
    nodeRow.append(...nodes.map((n) => nodeCard(app, n)));
  }

  const el = h('section', { class: 'screen map' },
    headerSlot,
    tabsRow,
    stageBox,
    nodeRow,
    h('div', { class: 'chapter-locked', text: upcomingChapterBanner() }));
  drawHeader();
  drawChapter();
  return { el, dispose: () => showcase?.dispose() };
}
