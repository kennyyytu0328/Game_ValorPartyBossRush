import { BOSS_BY_ID } from '../../data/bosses.js';
import { activeCombosForParty, combosForHero } from '../../data/combos.js';
import { HERO_BY_ID } from '../../data/heroes.js';
import { ROLES, ROLE_LABEL, ROLE_SHORT, RESPONSE_LABEL } from '../../data/vocab.js';
import { INSPIRE_PER_STACK } from '../../data/progression.js';
import {
  PARTY_SIZE, orderParty, resolveFormationId, usableLastParty,
} from '../../game/party.js';
import { clear, h } from '../dom.js';
import { formationPicker } from '../formation-view.js';
import { portrait } from '../portrait.js';
import { assistOptions, bossNameUnlocking, partyScreenModel } from '../view-models.js';
import { createPartyShowcase } from '../3d/showcase.js';

const FULL_HINT = '已經選滿 5 隻了,先點一隻取消';
const PERCENT = 100;

function rosterComboTag(heroId, selected) {
  const combos = combosForHero(heroId);
  if (combos.length === 0) return null;
  const partnerPicked = combos.some((c) => c.heroes.some((id) => id !== heroId && selected.includes(id)));
  const isPicked = selected.includes(heroId);
  if (partnerPicked && !isPicked) {
    return h('span', { class: 'roster-combo-tag is-pair-ready', text: '⚡可連攜!' });
  }
  return h('span', { class: 'roster-combo-tag', text: '⚡連攜' });
}

function rosterCard(row, selected, onToggle) {
  const body = [
    portrait('hero', row.heroId),
    h('strong', { text: row.name }),
    h('span', { class: `role-tag role-${row.role}`, text: row.roleLabel }),
    h('span', { class: 'role-short', text: ROLE_SHORT[row.role] }),
    row.unlocked ? rosterComboTag(row.heroId, selected) : null,
  ];
  if (!row.unlocked) {
    const boss = bossNameUnlocking('unlockHero', row.heroId);
    return h('div', { class: 'roster-card locked', attrs: { 'data-role': row.role } }, ...body, h('span', { class: 'lock-text', text: `🔒 打贏${boss}後加入` }));
  }
  return h('button', {
    class: `roster-card${row.selected ? ' selected' : ''}`,
    attrs: { 'aria-pressed': row.selected, 'data-role': row.role },
    onClick: () => onToggle(row.heroId),
  }, ...body, row.selected ? h('span', { class: 'pick-mark', text: '已選' }) : null);
}

function slots(model) {
  const rowById = Object.fromEntries(model.roster.map((r) => [r.heroId, r]));
  const picked = orderParty(model.roster.filter((r) => r.selected).map((r) => r.heroId)).map((id) => rowById[id]);
  const cells = [];
  for (let i = 0; i < PARTY_SIZE; i += 1) {
    const row = picked[i];
    cells.push(row
      ? h('div', { class: 'party-slot filled', attrs: { 'data-role': row.role } }, portrait('hero', row.heroId), h('span', { text: row.name }))
      : h('div', { class: 'party-slot empty', text: '空位' }));
  }
  return h('div', { class: 'party-slots' }, ...cells);
}

function distribution(model) {
  const chips = ROLES.map((role) => h('span', { class: `dist-chip role-${role}`, text: `${ROLE_LABEL[role]} ${model.distribution[role]}` }));
  return h('div', { class: 'dist-row' }, ...chips);
}

function toggle(label, on, onClick) {
  return h('button', { class: `btn choice${on ? ' active' : ''}`, text: `${label}:${on ? '開' : '關'}`, onClick, attrs: { 'aria-pressed': on } });
}

function assistPanel(assist, state, draw) {
  if (!assist.offered) return null;
  const percent = Math.round(INSPIRE_PER_STACK * assist.inspireStacks * PERCENT);
  return h('div', { class: 'assist-panel' },
    toggle(`鼓舞(全隊 +${percent}%)`, state.useInspire, () => { state.useInspire = !state.useInspire; draw(); }),
    toggle('技能提醒', state.useCoach, () => { state.useCoach = !state.useCoach; draw(); }));
}

function needsLine(boss) {
  const roles = boss.info.recommendedRoles.map((r) => ROLE_LABEL[r]).join('、');
  const required = boss.info.required.map((r) => RESPONSE_LABEL[r]).join('、');
  return h('div', { class: 'boss-needs' },
    h('p', { class: 'dim', text: `推薦:${roles}` }),
    h('p', { class: 'dim', text: `必備:${required}` }));
}

function heroTags(hero) {
  const unique = [...new Set(hero.skills.flatMap((s) => s.responds))];
  return unique.map((r) => RESPONSE_LABEL[r]).filter(Boolean);
}

function activeCombosBox(selected) {
  const active = activeCombosForParty(selected);
  if (active.length === 0) return null;
  const items = active.map((c) => {
    const names = c.heroes.map((id) => HERO_BY_ID[id]?.name ?? id).join(' ＋ ');
    return h('div', { class: 'party-combo-item', text: `【${c.name}】(${names})：${c.desc}` });
  });
  return h('div', { class: 'party-combos' },
    h('span', { class: 'party-combos-title', text: '✨ 連攜絕招已啟動！' }),
    ...items);
}

function roleTipBox(lastHeroId) {
  const hero = HERO_BY_ID[lastHeroId];
  if (!hero) {
    return h('div', { class: 'party-role-tip' },
      h('strong', { text: '💡 組隊小提示' }),
      h('p', { text: '點選英雄即可查看技能與連攜搭檔。建議帶 1 坦克＋1 輔助，再依魔王特性搭配輸出與打斷！' }));
  }
  const tags = heroTags(hero);
  const tagText = tags.length > 0 ? `｜擅長：${tags.join('、')}` : '';
  const [small, ult] = hero.skills;
  const comboLines = combosForHero(hero.id).map((c) => {
    const partnerId = c.heroes.find((id) => id !== hero.id);
    const partnerName = HERO_BY_ID[partnerId]?.name ?? partnerId;
    return h('p', { class: 'tip-combo', text: `⚡ 連攜「${c.name}」（搭檔：${partnerName}）：${c.desc}` });
  });
  return h('div', { class: 'party-role-tip' },
    h('strong', { text: `💡 ${hero.name}（${ROLE_LABEL[hero.role]}）${tagText}` }),
    h('p', { text: `小招「${small.name}」：${small.desc}` }),
    h('p', { text: `大招「${ult.name}」：${ult.desc}` }),
    ...comboLines);
}

function sidePanel(boss, model, state, assist, draw, start) {
  const missing = model.missingRequired.map((r) => RESPONSE_LABEL[r]);
  return h('div', { class: 'party-side' },
    h('h2', { text: `出戰隊伍 ${state.selected.length} / ${PARTY_SIZE}` }),
    needsLine(boss),
    slots(model),
    activeCombosBox(state.selected),
    distribution(model),
    formationPicker({
      save: state.save,
      selectedId: state.formationId,
      onSelect: (id) => { state.formationId = id; draw(); },
    }),
    roleTipBox(state.lastClicked),
    state.hint ? h('p', { class: 'warn', text: state.hint }) : null,
    missing.length > 0 ? h('p', { class: 'warn', text: `這隊沒有人會${missing.join('、')},確定要這樣上場嗎?` }) : null,
    assistPanel(assist, state, draw),
    model.canStart ? null : h('p', { class: 'dim', text: model.startBlockedText }),
    h('button', { class: 'btn btn-primary start-btn', text: '出發', disabled: !model.canStart, onClick: start }));
}

function initialState(save) {
  return {
    save,
    selected: usableLastParty(save) ?? [],
    formationId: resolveFormationId(save, save.lastFormation),
    useInspire: true,
    useCoach: true,
    hint: '',
    lastClicked: null,
  };
}

// Picking toggles a hero in or out; a full party refuses a new one with a hint. Returns a new state.
function toggleHero(state, id) {
  const has = state.selected.includes(id);
  if (!has && state.selected.length >= PARTY_SIZE) return { ...state, lastClicked: id, hint: FULL_HINT };
  const selected = has ? state.selected.filter((x) => x !== id) : [...state.selected, id];
  return { ...state, lastClicked: id, hint: '', selected };
}

export function render(app, params) {
  const boss = BOSS_BY_ID[params.bossId];
  const save = app.state.save;
  let state = initialState(save);
  const assist = assistOptions(save, params.bossId);
  const body = h('div', { class: 'party-body' });

  const onToggle = (id) => {
    state = toggleHero(state, id);
    draw();
  };

  const start = () => app.navigate('battle', {
    bossId: boss.id,
    partyIds: [...state.selected],
    formationId: state.formationId,
    useInspire: assist.offered && state.useInspire,
    useCoach: assist.offered && state.useCoach,
  });

  const stageBox = h('div', { class: 'party-3d-stage' },
    h('span', { class: 'showcase-badge', text: '3D 隊伍集結・左右拖曳旋轉' }));
  const showcase = createPartyShowcase({ container: stageBox, bossId: boss.id });
  if (!showcase.active) stageBox.style.display = 'none';

  function draw() {
    const model = partyScreenModel(save, boss, state.selected);
    clear(body);
    body.append(
      h('div', { class: 'roster-grid' }, ...model.roster.map((row) => rosterCard(row, state.selected, onToggle))),
      sidePanel(boss, model, state, assist, draw, start));
    showcase.setParty(state.selected);
  }

  draw();
  const el = h('section', { class: 'screen party', attrs: { 'data-chapter': boss.chapter } },
    h('div', { class: 'screen-head' },
      h('button', { class: 'btn', text: '回情報', onClick: () => app.navigate('bossInfo', { bossId: boss.id }) }),
      h('h1', { text: `選隊伍:${boss.name}` })),
    stageBox,
    body);
  return { el, dispose: () => showcase.dispose() };
}
