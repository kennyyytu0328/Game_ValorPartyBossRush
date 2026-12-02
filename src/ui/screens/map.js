import { levelCap, xpToNext } from '../../game/progression.js';
import { clear, h } from '../dom.js';
import { portrait } from '../portrait.js';
import { levelCapMessage, mapNodes } from '../view-models.js';
import { createMapShowcase } from '../3d/showcase.js';

const CHAPTERS = [
  { id: 1, title: '第一章・迷霧森林' },
  { id: 2, title: '第二章・熔岩地穴' },
];
const LOCKED_CHAPTER_TEXT = '第三章・寒霜雪原・製作中';
const STATUS_TEXT = { locked: '先打贏前一隻', open: '可以挑戰', cleared: '已通關' };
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

function chip(label, value) {
  return h('div', { class: 'stat-chip' }, h('span', { class: 'stat-label', text: label }), h('strong', { text: String(value) }));
}

function topBar(app, save) {
  return h('header', { class: 'map-bar' },
    chip('隊伍等級', save.teamLevel),
    xpBar(save),
    chip('技能點', save.skillPoints),
    h('div', { class: 'bar-actions' },
      h('button', { class: 'btn', text: '👥 組隊', onClick: () => app.navigate('coop') }),
      h('button', { class: 'btn', text: '英雄', onClick: () => app.navigate('heroes') }),
      h('button', { class: 'btn', text: '設定', onClick: () => app.navigate('settings') }),
      h('button', { class: 'btn', text: '回主選單', onClick: () => app.closeSlot() })));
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
  const ch2Open = allNodes.some((n) => n.chapter === 2 && n.status !== 'locked');
  let activeChapter = params.chapter ?? (ch2Open ? 2 : 1);
  let showcase = null;

  const tabsRow = h('div', { class: 'chapter-tabs' });
  const stageBox = h('div', { class: 'map-3d-stage' });
  const nodeRow = h('div', { class: 'node-row' });

  function drawChapter() {
    if (showcase) showcase.dispose();
    showcase = null;
    clear(tabsRow);
    for (const ch of CHAPTERS) {
      tabsRow.append(h('button', {
        class: `btn chapter-tab${ch.id === activeChapter ? ' active' : ''}`,
        text: ch.title,
        attrs: { 'aria-pressed': ch.id === activeChapter },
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

  drawChapter();
  const el = h('section', { class: 'screen map' },
    topBar(app, save),
    tabsRow,
    stageBox,
    nodeRow,
    h('div', { class: 'chapter-locked', text: LOCKED_CHAPTER_TEXT }));
  return { el, dispose: () => showcase?.dispose() };
}
