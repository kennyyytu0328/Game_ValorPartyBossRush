import { HEROES, HERO_BY_ID } from '../../data/heroes.js';
import { ROLE_LABEL } from '../../data/vocab.js';
import { heroStatsAtLevel } from '../../game/party.js';
import { upgradeSkill } from '../../game/progression.js';
import { h } from '../dom.js';
import { portrait } from '../portrait.js';
import { bossNameUnlocking, skillRows } from '../view-models.js';
import { createTurntableShowcase } from '../3d/showcase.js';

function rosterButton(app, hero, unlocked, active) {
  return h('button', {
    class: `hero-tab${active ? ' active' : ''}${unlocked ? '' : ' locked'}`,
    attrs: { 'aria-pressed': active },
    onClick: () => app.navigate('heroes', { heroId: hero.id }),
  }, h('span', { class: `role-dot role-${hero.role}` }), h('span', { text: unlocked ? hero.name : `🔒 ${hero.name}` }));
}

function skillCard(row, onUpgrade) {
  return h('article', { class: 'skill-card' },
    h('div', { class: 'skill-head' },
      h('strong', { text: row.name }),
      h('span', { class: 'skill-level', text: `Lv ${row.level}` })),
    h('p', { text: row.desc }),
    h('p', { class: 'dim', text: `冷卻 ${row.cooldown} 秒` }),
    row.nextText ? h('p', { class: 'skill-next', text: `下一級:${row.nextText}` }) : null,
    h('button', { class: 'btn btn-primary', text: row.canUpgrade ? `升級(${row.cost} 點)` : '升級', disabled: !row.canUpgrade, onClick: onUpgrade }),
    h('p', { class: 'skill-note dim', text: row.blockedText }));
}

function detail(app, hero, stageBox) {
  const save = app.state.save;
  const unlocked = Boolean(save.heroes[hero.id]?.unlocked);
  const head = h('div', { class: 'hero-head' },
    stageBox,
    h('div', { class: 'hero-meta' },
      h('h2', { text: hero.name }),
      h('span', { class: `role-tag role-${hero.role}`, text: ROLE_LABEL[hero.role] }),
      h('p', { class: 'dim', text: '左右拖曳可旋轉 3D 模型' })));
  const stats = heroStatsAtLevel(hero, save.teamLevel);
  const lockedNote = unlocked ? null : h('p', { class: 'warn', text: `🔒 打贏${bossNameUnlocking('unlockHero', hero.id)}後加入` });
  const doUpgrade = (index) => {
    app.updateSave((s) => {
      const result = upgradeSkill(s, hero.id, index);
      return result.ok ? result.save : s;
    });
    app.navigate('heroes', { heroId: hero.id });
  };
  const upgrade = (row) => () => app.confirm(
    `花 ${row.cost} 點把【${row.name}】升到 Lv ${row.level + 1}?`,
    () => doUpgrade(row.skillIndex));
  return h('div', { class: 'hero-detail' },
    head,
    lockedNote,
    h('p', { class: 'hero-stats', text: `血量 ${stats.maxHp}・攻擊 ${stats.atk}` }),
    h('p', { text: `被動「${hero.passive.name}」:${hero.passive.desc}` }),
    h('div', { class: 'skill-grid' }, ...skillRows(save, hero).map((row) => skillCard(row, upgrade(row)))));
}

export function render(app, params) {
  const save = app.state.save;
  const hero = HERO_BY_ID[params.heroId] ?? HEROES[0];
  const stageBox = h('div', { class: 'turntable-3d-box' });
  const showcase = createTurntableShowcase({ container: stageBox, kind: 'hero', id: hero.id });
  if (!showcase.active) stageBox.replaceWith(portrait('hero', hero.id));
  const visual = showcase.active ? stageBox : portrait('hero', hero.id);
  const el = h('section', { class: 'screen heroes' },
    h('div', { class: 'screen-head' },
      h('button', { class: 'btn', text: '回地圖', onClick: () => app.navigate('map') }),
      h('h1', { text: '英雄' }),
      h('div', { class: 'stat-chip' }, h('span', { class: 'stat-label', text: '技能點' }), h('strong', { text: String(save.skillPoints) }))),
    h('div', { class: 'heroes-grid' },
      h('div', { class: 'hero-list' }, ...HEROES.map((x) => rosterButton(app, x, Boolean(save.heroes[x.id]?.unlocked), x.id === hero.id))),
      detail(app, hero, visual)));
  return { el, dispose: () => showcase.dispose() };
}
