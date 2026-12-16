import { latestUnlockedChapter, playableChapters, upcomingChapterBanner } from '../../data/chapters.js';
import { levelCap, xpToNext } from '../../game/progression.js';
import { t } from '../../i18n/index.js';
import { clear, h } from '../dom.js';
import { portrait } from '../portrait.js';
import { levelCapMessage, mapNodes } from '../view-models.js';
import { createMapShowcase } from '../3d/showcase.js';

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
    h('span', { class: 'xp-text', text: capped ? t('map.levelMax') : t('map.xp', { xp: save.xp, need }) }),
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
      title: t('map.levelHelp.title'),
      'aria-label': t('map.helpAria'),
      'aria-expanded': String(helpOpen),
    },
    onClick: onToggleLevelHelp,
  });
  return h('header', { class: 'map-bar' },
    chip(t('map.teamLevel'), save.teamLevel, helpBtn),
    xpBar(save),
    chip(t('ui.skillPoints'), save.skillPoints, null, 'stat-skill'),
    h('div', { class: 'bar-actions' },
      h('button', { class: 'btn', text: t('map.coop'), onClick: () => app.navigate('coop') }),
      h('button', { class: 'btn', text: t('map.heroes'), onClick: () => app.navigate('heroes') }),
      h('button', { class: 'btn', text: t('map.settings'), onClick: () => app.navigate('settings') }),
      h('button', { class: 'btn', text: t('map.toMenu'), onClick: () => app.closeSlot() })));
}

function levelHelpBox(save, onClose) {
  const cap = levelCap(save);
  return h('div', { class: 'level-help-box', attrs: { role: 'note' } },
    h('div', { class: 'level-help-body' },
      h('strong', { text: t('map.help.heading') }),
      h('ul', { class: 'level-help-list' },
        h('li', { text: t('map.help.1') }),
        h('li', { text: t('map.help.2') }),
        h('li', { text: t('map.help.3', { cap }) }))),
    h('button', { class: 'btn', text: t('map.gotIt'), onClick: onClose }));
}

function starRow(flags, className, label) {
  const stars = flags.map((on) => h('span', { class: on ? 'star on' : 'star', text: on ? STAR_FULL : STAR_EMPTY }));
  return h('span', { class: className, attrs: { 'aria-label': label } }, ...stars);
}

// Hard stars show only on a cleared node whose Hard is unlocked; null otherwise.
function hardStarsLabel(node) {
  if (node.status !== 'cleared' || !node.hardUnlocked) return null;
  return t('map.hardStarsAria', { n: node.hardStars.filter(Boolean).length });
}

// The button's label replaces its content for screen readers, so once a Hard row shows it names both star rows.
function nodeLabel(node, starCount, hardLabel) {
  const base = `${node.stage} ${node.name}`;
  if (!hardLabel) return base;
  return [base, t('map.starsAria', { n: starCount }), hardLabel].join(t('list.sep'));
}

function nodeCard(app, node) {
  const locked = node.status === 'locked';
  const starCount = node.stars.filter(Boolean).length;
  const hardLabel = hardStarsLabel(node);
  return h('button', {
    class: `node-card node-${node.status}`,
    disabled: locked,
    attrs: { 'aria-label': nodeLabel(node, starCount, hardLabel) },
    onClick: () => app.navigate('bossInfo', { bossId: node.bossId }),
  },
  h('span', { class: 'node-stage', text: node.stage }),
  locked ? h('div', { class: 'portrait portrait-enemy node-lock', text: '🔒' }) : portrait('enemy', node.bossId),
  h('strong', { class: 'node-name', text: node.name }),
  starRow(node.stars, 'node-stars', t('map.starsAria', { n: starCount })),
  hardLabel ? starRow(node.hardStars, 'node-stars node-stars-hard', hardLabel) : null,
  h('span', { class: `node-status status-${node.status}`, text: t(`map.status.${node.status}`) }),
  locked ? null : h('span', { class: 'dim node-level', text: t('ui.recLevel', { level: node.recommendedLevel }) }));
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
    stageBox.append(h('span', { class: 'showcase-badge', text: t('map.showcaseBadge') }));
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
