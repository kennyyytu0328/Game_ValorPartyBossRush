import { BOSS_BY_ID } from '../../data/bosses.js';
import { ROLE_LABEL, RESPONSE_LABEL } from '../../data/vocab.js';
import { h } from '../dom.js';
import { portrait } from '../portrait.js';
import { createTurntableShowcase } from '../3d/showcase.js';

const list = (items) => h('ul', { class: 'info-list' }, ...items.map((text) => h('li', { text })));

function section(title, ...children) {
  return h('section', { class: 'info-block' }, h('h2', { text: title }), ...children);
}

function weaknessText(boss) {
  const phys = Math.round((boss.base.mitigation.physical ?? 0) * 100);
  const mag = Math.round((boss.base.mitigation.magic ?? 0) * 100);
  const diff = phys - mag;
  const hasMinions = Object.keys(boss.minions ?? {}).length > 0;
  const minionNote = hasMinions ? '（小怪不挑傷害類型，照常帶範圍技能清場即可！）' : '';
  if (diff >= 10) return `✨ 魔王本體怕魔法攻擊！刀劍弓箭打魔王傷害比較低，帶法師打最痛${minionNote}`;
  if (diff <= -10) return `⚔ 魔王本體怕物理攻擊！魔法打魔王傷害比較低，帶戰士、刺客或射手打最痛${minionNote}`;
  return '⚖ 物理和魔法打魔王都有效，自由挑選喜歡的輸出隊友！';
}

function levelNote(save, boss) {
  if (save.teamLevel >= boss.recommendedLevel) return null;
  return h('p', { class: 'warn', text: `建議先升到 ${boss.recommendedLevel} 級（可重打前面的魔王賺經驗練等）` });
}

export function render(app, params) {
  const boss = BOSS_BY_ID[params.bossId];
  if (!boss) {
    return { el: h('section', { class: 'screen' }, h('button', { class: 'btn', text: '回地圖', onClick: () => app.navigate('map') })) };
  }
  const save = app.state.save;
  const { info } = boss;
  const stageBox = h('div', { class: 'turntable-3d-box turntable-boss' },
    h('span', { class: 'showcase-badge', text: '拖曳旋轉 3D' }));
  const showcase = createTurntableShowcase({ container: stageBox, kind: 'boss', id: boss.id });
  const visual = showcase.active ? stageBox : portrait('enemy', boss.id);
  const el = h('section', { class: 'screen boss-info', attrs: { 'data-chapter': boss.chapter } },
    h('div', { class: 'screen-head' },
      h('button', { class: 'btn', text: '回地圖', onClick: () => app.navigate('map') }),
      h('h1', { text: `${boss.stage} ${boss.name}` }),
      h('button', { class: 'btn btn-primary', text: '選隊伍', onClick: () => app.navigate('party', { bossId: boss.id }) })),
    h('div', { class: 'info-grid' },
      h('div', { class: 'info-side' },
        visual,
        h('p', { class: 'level-line', text: `建議等級 ${boss.recommendedLevel}` }),
        levelNote(save, boss)),
      h('div', { class: 'info-main' },
        section('特色', list(info.traits)),
        section('魔王弱點', h('p', { text: weaknessText(boss) })),
        section('推薦職業', h('p', { text: info.recommendedRoles.map((r) => ROLE_LABEL[r]).join('、') })),
        section('必備能力', h('p', { text: info.required.map((r) => RESPONSE_LABEL[r]).join('、') })),
        section('小提示', list(info.tips)),
        section('第三顆星', h('p', { text: boss.star3.label })))));
  return { el, dispose: () => showcase.dispose() };
}
