import { HEROES, HERO_BY_ID } from '../../data/heroes.js';
import { ROLE_DESC, ROLE_LABEL, ROLE_ROW } from '../../data/vocab.js';
import { heroStatsAtLevel } from '../../game/party.js';
import { upgradeSkill } from '../../game/progression.js';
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
  recommended ? h('span', { class: 'rec-pill', text: '推薦' }) : null);
}

function guideBanner(goHero, guide, currentHeroId) {
  if (!guide.targetBoss) {
    return h('div', { class: 'upgrade-guide' },
      h('strong', { class: 'guide-title', text: '★ 全關卡已通關！可自由強化你最喜歡的英雄技能。' }));
  }
  const needText = guide.needs.map((n) => n.label).join('、');
  const head = h('div', { class: 'guide-head' },
    h('strong', { class: 'guide-title', text: `★ 升級指引：下一關【${guide.targetBoss.stage} ${guide.targetBoss.name}】建議優先強化：${needText}` }),
    h('span', { class: 'guide-tip', text: '升到 Lv 3 多數反制招可減 1 秒冷卻' }));
  const picks = guide.picks.length > 0
    ? h('div', { class: 'guide-picks' }, ...guide.picks.map((p) => h('button', {
      class: `btn guide-pick-btn${p.heroId === currentHeroId ? ' active' : ''}`,
      text: `${p.heroName}・${p.skillName}（${p.tags.join('/')}）`,
      onClick: () => goHero(p.heroId),
    })))
    : h('p', { class: 'dim guide-done', text: '對應此魔王的關鍵技能都已經滿級了，可自由強化輸出大招！' });
  return h('div', { class: 'upgrade-guide' }, head, picks);
}

function skillCard(row, onUpgrade, bossName) {
  const tags = row.tags?.length
    ? h('div', { class: 'skill-tags' }, ...row.tags.map((t) => h('span', { class: 'skill-tag', text: t })))
    : null;
  const recNote = bossName
    ? h('div', { class: 'skill-rec-badge', text: `★ 克制【${bossName}】・推薦優先升級` })
    : null;
  return h('article', { class: `skill-card${bossName ? ' recommended' : ''}` },
    recNote,
    h('div', { class: 'skill-head' },
      h('strong', { text: row.name }),
      h('span', { class: 'skill-level', text: `Lv ${row.level}` })),
    tags,
    h('p', { text: row.desc }),
    h('p', { class: 'dim', text: `冷卻 ${row.cooldown} 秒` }),
    row.nextText ? h('p', { class: 'skill-next', text: `下一級:${row.nextText}` }) : null,
    h('button', { class: 'btn btn-primary', text: row.canUpgrade ? `升級(${row.cost} 點)` : '升級', disabled: !row.canUpgrade, onClick: onUpgrade }),
    h('p', { class: 'skill-note dim', text: row.blockedText }));
}

function detail(app, hero, stageBox, guide, goHero) {
  const save = app.state.save;
  const unlocked = Boolean(save.heroes[hero.id]?.unlocked);
  const rowLabel = ROLE_ROW[hero.role] === 'front' ? '前排' : '後排';
  const head = h('div', { class: 'hero-head' },
    stageBox,
    h('div', { class: 'hero-meta' },
      h('h2', { text: hero.name }),
      h('div', { class: 'hero-role-line' },
        h('span', { class: `role-tag role-${hero.role}`, text: `${ROLE_LABEL[hero.role]}・${rowLabel}` })),
      h('p', { class: 'role-desc', text: ROLE_DESC[hero.role] }),
      h('p', { class: 'dim drag-hint', text: '左右拖曳可旋轉 3D 模型' })));
  const stats = heroStatsAtLevel(hero, save.teamLevel);
  const lockedNote = unlocked ? null : h('p', { class: 'warn', text: `🔒 打贏${bossNameUnlocking('unlockHero', hero.id)}後加入` });
  const doUpgrade = (index) => {
    app.updateSave((s) => {
      const result = upgradeSkill(s, hero.id, index);
      return result.ok ? result.save : s;
    });
    goHero(hero.id);
  };
  const upgrade = (row) => () => app.confirm(
    `花 ${row.cost} 點把【${row.name}】升到 Lv ${row.level + 1}?`,
    () => doUpgrade(row.skillIndex));
  return h('div', { class: 'hero-detail', attrs: { 'data-role': hero.role } },
    head,
    lockedNote,
    h('p', { class: 'hero-stats', text: `血量 ${stats.maxHp}・攻擊 ${stats.atk}` }),
    h('p', { text: `被動「${hero.passive.name}」:${hero.passive.desc}` }),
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
  if (item.top < box.top) list.scrollTop -= box.top - item.top;
  else if (item.bottom > box.bottom) list.scrollTop += item.bottom - box.bottom;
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
  // 舊畫面已被換掉時(例如疊了兩個確認視窗)list 已脫離畫面,沿用上次記下的位置
  const goHero = (heroId) => app.navigate('heroes', { heroId, listScroll: list.isConnected ? list.scrollTop : params.listScroll });
  list.append(...HEROES.map((x) => rosterButton(
    goHero, x, Boolean(save.heroes[x.id]?.unlocked), x.id === hero.id, guide.heroIds.has(x.id),
  )));
  const el = h('section', { class: 'screen heroes' },
    h('div', { class: 'screen-head' },
      h('button', { class: 'btn', text: '回地圖', onClick: () => app.navigate('map') }),
      h('h1', { text: '英雄' }),
      h('div', { class: 'stat-chip stat-skill' }, h('span', { class: 'stat-label', text: '技能點' }), h('strong', { text: String(save.skillPoints) }))),
    guideBanner(goHero, guide, hero.id),
    h('div', { class: 'heroes-grid' },
      list,
      detail(app, hero, visual, guide, goHero)));
  // render 回傳後畫面才掛上,下一個畫格前再調整捲動(不會閃到最上面)
  const frame = requestAnimationFrame(() => restoreListScroll(list, params.listScroll));
  return { el, dispose: () => { cancelAnimationFrame(frame); showcase.dispose(); } };
}
