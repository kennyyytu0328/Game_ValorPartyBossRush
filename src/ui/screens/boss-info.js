import { BOSS_BY_ID } from '../../data/bosses.js';
import { ROLE_LABEL, RESPONSE_LABEL } from '../../data/vocab.js';
import { t } from '../../i18n/index.js';
import { h } from '../dom.js';
import { portrait } from '../portrait.js';
import { createTurntableShowcase } from '../3d/showcase.js';
import { DIFFICULTY_HARD } from '../../data/hard.js';
import { battleDifficulty, isHardUnlocked } from '../../game/progression.js';
import { resolveBossDef } from '../../game/difficulty.js';
import { difficultyToggle } from '../difficulty-toggle.js';

const list = (items) => h('ul', { class: 'info-list' }, ...items.map((text) => h('li', { text })));

function section(title, ...children) {
  return h('section', { class: 'info-block' }, h('h2', { text: title }), ...children);
}

function weaknessText(boss) {
  const phys = Math.round((boss.base.mitigation.physical ?? 0) * 100);
  const mag = Math.round((boss.base.mitigation.magic ?? 0) * 100);
  const diff = phys - mag;
  const hasMinions = Object.keys(boss.minions ?? {}).length > 0;
  const note = hasMinions ? t('boss.minionNote') : '';
  if (diff >= 10) return t('boss.weak.magic', { note });
  if (diff <= -10) return t('boss.weak.physical', { note });
  return t('boss.weak.mixed');
}

const hardBadge = () => h('span', { class: 'difficulty-badge', text: t('difficulty.hard') });

function screenAttrs(boss, hard) {
  return hard ? { 'data-chapter': boss.chapter, 'data-difficulty': DIFFICULTY_HARD } : { 'data-chapter': boss.chapter };
}

function levelNote(save, boss) {
  if (save.teamLevel >= boss.recommendedLevel) return null;
  return h('p', { class: 'warn', text: t('boss.levelNote', { level: boss.recommendedLevel }) });
}

function levelLines(save, boss, hard) {
  if (hard) return [h('p', { class: 'level-line', text: t('boss.hardLevel', { level: boss.scaledLevel }) })];
  return [
    h('p', { class: 'level-line', text: t('ui.recLevel', { level: boss.recommendedLevel }) }),
    levelNote(save, boss),
  ];
}

export function render(app, params) {
  const base = BOSS_BY_ID[params.bossId];
  if (!base) {
    return { el: h('section', { class: 'screen' }, h('button', { class: 'btn', text: t('nav.toMap'), onClick: () => app.navigate('map') })) };
  }
  const save = app.state.save;
  const difficulty = battleDifficulty(save, base.id, params.difficulty);
  const hard = difficulty === DIFFICULTY_HARD;
  const boss = resolveBossDef(base, { difficulty, teamLevel: save.teamLevel });
  const { info } = boss;
  const stageBox = h('div', { class: 'turntable-3d-box turntable-boss' },
    h('span', { class: 'showcase-badge', text: t('boss.dragBadge') }));
  const showcase = createTurntableShowcase({ container: stageBox, kind: 'boss', id: boss.id });
  const visual = showcase.active ? stageBox : portrait('enemy', boss.id);
  const el = h('section', { class: 'screen boss-info', attrs: screenAttrs(boss, hard) },
    h('div', { class: 'screen-head' },
      h('button', { class: 'btn', text: t('nav.toMap'), onClick: () => app.navigate('map') }),
      h('h1', { text: `${boss.stage} ${boss.name}` }, hard ? hardBadge() : null),
      difficultyToggle({
        value: difficulty,
        hardUnlocked: isHardUnlocked(save, boss.id),
        onChange: (next) => app.navigate('bossInfo', { bossId: boss.id, difficulty: next }),
      }),
      h('button', { class: 'btn btn-primary', text: t('boss.pickParty'), onClick: () => app.navigate('party', { bossId: boss.id, difficulty }) })),
    h('div', { class: 'info-grid' },
      h('div', { class: 'info-side' },
        visual,
        ...levelLines(save, boss, hard)),
      h('div', { class: 'info-main' },
        section(t('boss.traits'), list(info.traits)),
        section(t('boss.weakness'), h('p', { text: weaknessText(boss) })),
        section(t('boss.recRoles'), h('p', { text: info.recommendedRoles.map((r) => ROLE_LABEL[r]).join(t('list.sep')) })),
        section(t('boss.required'), h('p', { text: info.required.map((r) => RESPONSE_LABEL[r]).join(t('list.sep')) })),
        section(t('boss.tips'), list(info.tips)),
        section(t('boss.star3'), h('p', { text: boss.star3.label })))));
  return { el, dispose: () => showcase.dispose() };
}
