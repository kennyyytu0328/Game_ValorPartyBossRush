import { HEROES, HERO_BY_ID } from '../../data/heroes.js';
import { ROLE_DESC, ROLE_LABEL, ROLE_ROW } from '../../data/vocab.js';
import { heroStatsAtLevel } from '../../game/party.js';
import { upgradeSkill } from '../../game/progression.js';
import { t } from '../../i18n/index.js';
import { h } from '../dom.js';
import { portrait } from '../portrait.js';
import { bossNameUnlocking, skillRows, upgradeRecommendations } from '../view-models.js';
import { createTurntableShowcase } from '../3d/showcase.js';

function rosterButton(goHero, hero, unlocked, active, recommended) {
  return h('button', {
    class: `hero-tab${active ? ' active' : ''}${unlocked ? '' : ' locked'}${recommended ? ' has-rec' : ''}`,
    attrs: { 'aria-pressed': active, 'data-role': hero.role },
    onClick: () => goHero(hero.id),
  },
  h('span', { class: `role-dot role-${hero.role}` }),
  h('span', { class: 'hero-tab-name', text: unlocked ? hero.name : `🔒 ${hero.name}` }),
  recommended ? h('span', { class: 'rec-pill', text: t('heroes.rec') }) : null);
}

function guideBanner(goHero, guide, currentHeroId) {
  if (!guide.targetBoss) {
    return h('div', { class: 'upgrade-guide' },
      h('strong', { class: 'guide-title', text: t('heroes.guide.allDone') }));
  }
  const needText = guide.needs.map((n) => n.label).join(t('list.sep'));
  const head = h('div', { class: 'guide-head' },
    h('strong', { class: 'guide-title', text: t('heroes.guide.next', { stage: guide.targetBoss.stage, name: guide.targetBoss.name, needs: needText }) }),
    h('span', { class: 'guide-tip', text: t('heroes.guide.tip') }));
  const picks = guide.picks.length > 0
    ? h('div', { class: 'guide-picks' }, ...guide.picks.map((p) => h('button', {
      class: `btn guide-pick-btn${p.heroId === currentHeroId ? ' active' : ''}`,
      text: t('heroes.guide.pick', { hero: p.heroName, skill: p.skillName, tags: p.tags.join('/') }),
      onClick: () => goHero(p.heroId),
    })))
    : h('p', { class: 'dim guide-done', text: t('heroes.guide.pickDone') });
  return h('div', { class: 'upgrade-guide' }, head, picks);
}

function skillCard(row, onUpgrade, bossName) {
  const tags = row.tags?.length
    ? h('div', { class: 'skill-tags' }, ...row.tags.map((tag) => h('span', { class: 'skill-tag', text: tag })))
    : null;
  const recNote = bossName
    ? h('div', { class: 'skill-rec-badge', text: t('heroes.recBadge', { boss: bossName }) })
    : null;
  return h('article', { class: `skill-card${bossName ? ' recommended' : ''}` },
    recNote,
    h('div', { class: 'skill-head' },
      h('strong', { text: row.name }),
      h('span', { class: 'skill-level', text: `Lv ${row.level}` })),
    tags,
    h('p', { text: row.desc }),
    h('p', { class: 'dim', text: t('heroes.cooldown', { n: row.cooldown }) }),
    row.nextText ? h('p', { class: 'skill-next', text: t('heroes.next', { text: row.nextText }) }) : null,
    h('button', { class: 'btn btn-primary', text: row.canUpgrade ? t('heroes.upgradeCost', { cost: row.cost }) : t('heroes.upgrade'), disabled: !row.canUpgrade, onClick: onUpgrade }),
    h('p', { class: 'skill-note dim', text: row.blockedText }));
}

function detail(app, hero, stageBox, guide, goHero) {
  const save = app.state.save;
  const unlocked = Boolean(save.heroes[hero.id]?.unlocked);
  const rowLabel = ROLE_ROW[hero.role] === 'front' ? t('heroes.front') : t('heroes.back');
  const head = h('div', { class: 'hero-head' },
    stageBox,
    h('div', { class: 'hero-meta' },
      h('h2', { text: hero.name }),
      h('div', { class: 'hero-role-line' },
        h('span', { class: `role-tag role-${hero.role}`, text: t('heroes.roleLine', { role: ROLE_LABEL[hero.role], row: rowLabel }) })),
      h('p', { class: 'role-desc', text: ROLE_DESC[hero.role] }),
      h('p', { class: 'dim drag-hint', text: t('heroes.dragHint') })));
  const stats = heroStatsAtLevel(hero, save.teamLevel);
  const lockedNote = unlocked ? null : h('p', { class: 'warn', text: t('hero.lockedUntil', { boss: bossNameUnlocking('unlockHero', hero.id) }) });
  const doUpgrade = (index) => {
    app.updateSave((s) => {
      const result = upgradeSkill(s, hero.id, index);
      return result.ok ? result.save : s;
    });
    goHero(hero.id);
  };
  const upgrade = (row) => () => app.confirm(
    t('heroes.upgradeConfirm', { cost: row.cost, name: row.name, level: row.level + 1 }),
    () => doUpgrade(row.skillIndex));
  return h('div', { class: 'hero-detail', attrs: { 'data-role': hero.role } },
    head,
    lockedNote,
    h('p', { class: 'hero-stats', text: t('heroes.stats', { hp: stats.maxHp, atk: stats.atk }) }),
    h('p', { text: t('heroes.passive', { name: hero.passive.name, desc: hero.passive.desc }) }),
    h('div', { class: 'skill-grid' }, ...skillRows(save, hero).map((row) => {
      const isRec = guide.skillKeys.has(`${hero.id}:${row.skillIndex}`);
      return skillCard(row, upgrade(row), isRec ? guide.targetBoss.name : null);
    })));
}

// 換英雄或升級會重畫整個畫面:沿用名單原本的捲動位置,並確保選中的英雄看得到
function restoreListScroll(list, previousTop) {
  list.scrollTop = previousTop ?? 0;
  const active = list.querySelector('.hero-tab.active');
  if (!active) return;
  const box = list.getBoundingClientRect();
  const item = active.getBoundingClientRect();
  const fit = box.height / (list.offsetHeight || box.height) || 1; // on-screen px per layout px (see fit-scale.js)
  if (item.top < box.top) list.scrollTop -= (box.top - item.top) / fit;
  else if (item.bottom > box.bottom) list.scrollTop += (item.bottom - box.bottom) / fit;
}

export function render(app, params) {
  const save = app.state.save;
  const guide = upgradeRecommendations(save);
  const hero = HERO_BY_ID[params.heroId] ?? HEROES[0];
  const stageBox = h('div', { class: 'turntable-3d-box' });
  const showcase = createTurntableShowcase({ container: stageBox, kind: 'hero', id: hero.id });
  if (!showcase.active) stageBox.replaceWith(portrait('hero', hero.id));
  const visual = showcase.active ? stageBox : portrait('hero', hero.id);
  const list = h('div', { class: 'hero-list' });
  // 舊畫面已被換掉時 list 已脫離畫面,沿用上次記下的位置
  const goHero = (heroId) => app.navigate('heroes', { heroId, listScroll: list.isConnected ? list.scrollTop : params.listScroll });
  list.append(...HEROES.map((x) => rosterButton(
    goHero, x, Boolean(save.heroes[x.id]?.unlocked), x.id === hero.id, guide.heroIds.has(x.id),
  )));
  const el = h('section', { class: 'screen heroes' },
    h('div', { class: 'screen-head' },
      h('button', { class: 'btn', text: t('nav.toMap'), onClick: () => app.navigate('map') }),
      h('h1', { text: t('heroes.title') }),
      h('div', { class: 'stat-chip stat-skill' }, h('span', { class: 'stat-label', text: t('ui.skillPoints') }), h('strong', { text: String(save.skillPoints) }))),
    guideBanner(goHero, guide, hero.id),
    h('div', { class: 'heroes-grid' },
      list,
      detail(app, hero, visual, guide, goHero)));
  // render 回傳後畫面才掛上,下一個畫格前再調整捲動(不會閃到最上面)
  const frame = requestAnimationFrame(() => restoreListScroll(list, params.listScroll));
  return { el, dispose: () => { cancelAnimationFrame(frame); showcase.dispose(); } };
}
