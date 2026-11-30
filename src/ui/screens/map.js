import { levelCap, xpToNext } from '../../game/progression.js';
import { h } from '../dom.js';
import { portrait } from '../portrait.js';
import { mapNodes } from '../view-models.js';

const CHAPTER_TITLE = '迷霧森林';
const LOCKED_CHAPTER_TEXT = '熔岩地穴・製作中';
const CAP_HINT = '打贏本章魔王可以繼續升級';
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
    capped ? h('p', { class: 'cap-hint', text: CAP_HINT }) : null);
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

export function render(app) {
  const save = app.state.save;
  const el = h('section', { class: 'screen map' },
    topBar(app, save),
    h('h1', { class: 'chapter-title', text: CHAPTER_TITLE }),
    h('div', { class: 'node-row' }, ...mapNodes(save).map((n) => nodeCard(app, n))),
    h('div', { class: 'chapter-locked', text: LOCKED_CHAPTER_TEXT }));
  return { el };
}
