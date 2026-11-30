// Result screen: a pure view of its params plus the current save.
import { BOSS_BY_ID } from '../../data/bosses.js';
import { HERO_BY_ID } from '../../data/heroes.js';
import { assistsOffered } from '../../game/progression.js';
import { h } from '../dom.js';
import { portrait } from '../portrait.js';

const STAR_SLOTS = [0, 1, 2];
const SECOND_STAR_TEXT = '沒有英雄倒下';
const FEATURE_TEXT = { skillUpgrade: '技能升級開放了!' };
const CHAPTER_CLEAR_TEXT = '第一章通關!第二章製作中,先回去挑戰三星吧';
const ASSIST_HINT = '下次可以開啟鼓舞或技能提醒';

function starRow(stars, boss) {
  const conditions = ['', SECOND_STAR_TEXT, boss.star3.label];
  const cells = STAR_SLOTS.map((i) => h('div', { class: `result-star${stars[i] ? ' on' : ''}` },
    h('span', { class: 'star-glyph', text: stars[i] ? '★' : '☆' }),
    h('span', { class: 'star-cond', text: stars[i] ? '' : conditions[i] })));
  return h('div', { class: 'result-stars' }, ...cells);
}

function rewardLines(summary, save) {
  const lines = [h('p', { class: 'reward-line', text: `經驗 +${summary.xpGained}` })];
  if (summary.levelsGained > 0) {
    lines.push(h('p', { class: 'reward-line level-up', text: `升級了!隊伍等級 ${save.teamLevel}` }));
  }
  if (summary.skillPointsGained > 0) {
    lines.push(h('p', { class: 'reward-line', text: `技能點 +${summary.skillPointsGained}` }));
  }
  return lines;
}

function unlockBlocks(summary) {
  const heroes = summary.unlockedHeroes.map((id) => h('div', { class: 'unlock-hero' },
    portrait('hero', id),
    h('div', {}, h('strong', { text: HERO_BY_ID[id]?.name ?? '' }), h('p', { class: 'reward-line', text: '新夥伴加入!' }))));
  const features = summary.unlockedFeatures
    .filter((name) => FEATURE_TEXT[name])
    .map((name) => h('p', { class: 'reward-line feature-line', text: FEATURE_TEXT[name] }));
  return [...heroes, ...features];
}

function winBody(params, boss, save) {
  const { summary } = params;
  const chapterClear = boss.chapterBoss && summary.firstClear;
  return [
    h('h1', { class: 'result-title win', text: '勝利!' }),
    starRow(params.stars, boss),
    h('div', { class: 'result-rewards' }, ...rewardLines(summary, save), ...unlockBlocks(summary)),
    chapterClear ? h('p', { class: 'chapter-clear', text: CHAPTER_CLEAR_TEXT }) : null,
  ];
}

function loseBody(params, save) {
  const lossStreak = save.bosses[params.bossId]?.lossStreak ?? 0;
  return [
    h('h1', { class: 'result-title lose', text: '差一點!' }),
    h('div', { class: 'result-rewards' }, h('p', { class: 'reward-line', text: `經驗 +${params.summary.xpGained}` })),
    params.advice ? h('p', { class: 'advice', text: params.advice }) : null,
    assistsOffered(lossStreak) ? h('p', { class: 'assist-hint', text: ASSIST_HINT }) : null,
  ];
}

export function render(app, params) {
  const boss = BOSS_BY_ID[params?.bossId];
  if (!boss || !params.summary) {
    return { el: h('section', { class: 'screen result' }, h('button', { class: 'btn', text: '回地圖', onClick: () => app.navigate('map') })) };
  }
  const won = params.result.outcome === 'win';
  const { save } = app.state;
  const toParty = () => app.navigate('party', { bossId: boss.id });
  const buttons = [
    h('button', { class: 'btn', text: '回地圖', onClick: () => app.navigate('map') }),
    h('button', { class: 'btn btn-primary', text: won ? '再打一次' : '再試一次', onClick: toParty }),
  ];
  const el = h('section', { class: 'screen result' },
    h('div', { class: 'result-card' },
      h('p', { class: 'result-boss', text: `${boss.stage} ${boss.name}` }),
      ...(won ? winBody(params, boss, save) : loseBody(params, save)),
      h('div', { class: 'result-actions' }, ...(won ? buttons : [...buttons].reverse()))));
  return { el };
}
