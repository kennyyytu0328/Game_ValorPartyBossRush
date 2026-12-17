import { BOSS_BY_ID } from '../../data/bosses.js';
import { combosForHero, isComboUnlocked } from '../../data/combos.js';
import { HERO_BY_ID } from '../../data/heroes.js';
import { ROLES, ROLE_LABEL, ROLE_SHORT, RESPONSE_LABEL } from '../../data/vocab.js';
import { INSPIRE_PER_STACK } from '../../data/progression.js';
import {
  PARTY_SIZE, battleHeroDef, chooseVariant, orderParty, resolveFormationId, usableLastParty,
} from '../../game/party.js';
import { t } from '../../i18n/index.js';
import { clear, h } from '../dom.js';
import { formationPicker } from '../formation-view.js';
import { portrait } from '../portrait.js';
import { variantPicker } from '../variant-picker.js';
import {
  activeComboModel, assistOptions, bossNameUnlocking, partyScreenModel, rosterComboTagModel,
} from '../view-models.js';
import { createPartyShowcase } from '../3d/showcase.js';
import { DIFFICULTY_HARD } from '../../data/hard.js';
import { battleDifficulty } from '../../game/progression.js';

const PERCENT = 100;

const unlockedOf = (save) => save?.unlockedCombos ?? [];

function rosterComboTag(heroId, selected, unlockedIds) {
  const tag = rosterComboTagModel(heroId, selected, unlockedIds);
  return tag ? h('span', { class: tag.cls, text: tag.text }) : null;
}

function rosterCard(row, selected, onToggle, unlockedIds) {
  const body = [
    portrait('hero', row.heroId),
    h('strong', { text: row.name }),
    h('span', { class: `role-tag role-${row.role}`, text: row.roleLabel }),
    h('span', { class: 'role-short', text: ROLE_SHORT[row.role] }),
    row.unlocked ? rosterComboTag(row.heroId, selected, unlockedIds) : null,
    row.variant ? h('span', { class: 'roster-variant-tag', text: t('party.variant.tag') }) : null,
  ];
  if (!row.unlocked) {
    const boss = bossNameUnlocking('unlockHero', row.heroId);
    return h('div', { class: 'roster-card locked', attrs: { 'data-role': row.role } }, ...body, h('span', { class: 'lock-text', text: t('hero.lockedUntil', { boss }) }));
  }
  return h('button', {
    class: `roster-card${row.selected ? ' selected' : ''}`,
    attrs: { 'aria-pressed': row.selected, 'data-role': row.role },
    onClick: () => onToggle(row.heroId),
  }, ...body, row.selected ? h('span', { class: 'pick-mark', text: t('party.picked') }) : null);
}

function slots(model) {
  const rowById = Object.fromEntries(model.roster.map((r) => [r.heroId, r]));
  const picked = orderParty(model.roster.filter((r) => r.selected).map((r) => r.heroId)).map((id) => rowById[id]);
  const cells = [];
  for (let i = 0; i < PARTY_SIZE; i += 1) {
    const row = picked[i];
    cells.push(row
      ? h('div', { class: 'party-slot filled', attrs: { 'data-role': row.role } }, portrait('hero', row.heroId), h('span', { text: row.name }))
      : h('div', { class: 'party-slot empty', text: t('party.empty') }));
  }
  return h('div', { class: 'party-slots' }, ...cells);
}

function distribution(model) {
  const chips = ROLES.map((role) => h('span', { class: `dist-chip role-${role}`, text: `${ROLE_LABEL[role]} ${model.distribution[role]}` }));
  return h('div', { class: 'dist-row' }, ...chips);
}

function toggle(label, on, onClick) {
  return h('button', { class: `btn choice${on ? ' active' : ''}`, text: t('party.toggle', { label, state: on ? t('toggle.on') : t('toggle.off') }), onClick, attrs: { 'aria-pressed': on } });
}

function assistPanel(assist, state, draw) {
  if (!assist.offered) return null;
  const percent = Math.round(INSPIRE_PER_STACK * assist.inspireStacks * PERCENT);
  return h('div', { class: 'assist-panel' },
    toggle(t('party.inspire', { percent }), state.useInspire, () => { state.useInspire = !state.useInspire; draw(); }),
    toggle(t('party.coach'), state.useCoach, () => { state.useCoach = !state.useCoach; draw(); }));
}

function needsLine(boss) {
  const roles = boss.info.recommendedRoles.map((r) => ROLE_LABEL[r]).join(t('list.sep'));
  const required = boss.info.required.map((r) => RESPONSE_LABEL[r]).join(t('list.sep'));
  return h('div', { class: 'boss-needs' },
    h('p', { class: 'dim', text: t('party.recommended', { roles }) }),
    h('p', { class: 'dim', text: t('party.needs', { required }) }));
}

// `def` is the hero as the battle will build it (chosen quick skill included).
function heroTags(def) {
  const unique = [...new Set(def.skills.flatMap((s) => s.responds))];
  return unique.map((r) => RESPONSE_LABEL[r]).filter(Boolean);
}

function activeCombosBox(selected, unlockedIds) {
  const model = activeComboModel(selected, unlockedIds);
  if (!model) return null;
  const items = model.items.map((item) => h('div', { class: item.locked ? 'party-combo-item is-locked' : 'party-combo-item', text: item.text }));
  return h('div', { class: 'party-combos' },
    h('span', { class: 'party-combos-title', text: model.title }),
    ...items);
}

function roleTipBox(lastHeroId, save, onChoose) {
  const unlockedIds = unlockedOf(save);
  const hero = HERO_BY_ID[lastHeroId];
  if (!hero) {
    return h('div', { class: 'party-role-tip' },
      h('strong', { text: t('party.tip.title') }),
      h('p', { text: t('party.tip.body') }));
  }
  const chosen = battleHeroDef(save, hero.id);
  const tags = heroTags(chosen);
  const tagText = tags.length > 0 ? t('party.tip.skilled', { tags: tags.join(t('list.sep')) }) : '';
  const [small] = chosen.skills;
  const ult = hero.skills[1];
  const comboLines = combosForHero(hero.id).map((c) => {
    const partnerId = c.heroes.find((id) => id !== hero.id);
    const partnerName = HERO_BY_ID[partnerId]?.name ?? partnerId;
    const lock = isComboUnlocked(c, unlockedIds) ? '' : t('party.tip.lock', { boss: bossNameUnlocking('unlockCombos', c.id) });
    return h('p', { class: 'tip-combo', text: t('party.tip.combo', { name: c.name, partner: partnerName, desc: c.desc, lock }) });
  });
  return h('div', { class: 'party-role-tip' },
    h('strong', { text: t('party.tip.hero', { name: hero.name, role: ROLE_LABEL[hero.role], tags: tagText }) }),
    h('p', { text: t('party.tip.small', { name: small.name, desc: small.desc }) }),
    variantPicker({ heroId: hero.id, save, onChoose }),
    h('p', { text: t('party.tip.ult', { name: ult.name, desc: ult.desc }) }),
    ...comboLines);
}

function sidePanel(boss, model, state, assist, draw, start, onChooseVariant) {
  const missing = model.missingRequired.map((r) => RESPONSE_LABEL[r]);
  return h('div', { class: 'party-side' },
    h('h2', { text: t('party.squad', { n: state.selected.length, max: PARTY_SIZE }) }),
    needsLine(boss),
    slots(model),
    activeCombosBox(state.selected, unlockedOf(state.save)),
    distribution(model),
    formationPicker({
      save: state.save,
      selectedId: state.formationId,
      onSelect: (id) => { state.formationId = id; draw(); },
    }),
    roleTipBox(state.lastClicked, state.save, onChooseVariant),
    state.hint ? h('p', { class: 'warn', text: state.hint }) : null,
    missing.length > 0 ? h('p', { class: 'warn', text: t('party.missing', { list: missing.join(t('list.sep')) }) }) : null,
    assistPanel(assist, state, draw),
    model.canStart ? null : h('p', { class: 'dim', text: model.startBlockedText }),
    h('button', { class: 'btn btn-primary start-btn', text: t('party.go'), disabled: !model.canStart, onClick: start }));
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
  if (!has && state.selected.length >= PARTY_SIZE) return { ...state, lastClicked: id, hint: t('party.fullHint') };
  const selected = has ? state.selected.filter((x) => x !== id) : [...state.selected, id];
  return { ...state, lastClicked: id, hint: '', selected };
}

export function render(app, params) {
  const boss = BOSS_BY_ID[params.bossId];
  const save = app.state.save;
  let state = initialState(save);
  const difficulty = battleDifficulty(save, params.bossId, params.difficulty);
  const hard = difficulty === DIFFICULTY_HARD;
  const assist = assistOptions(save, params.bossId, difficulty);
  const body = h('div', { class: 'party-body' });

  const onToggle = (id) => {
    state = toggleHero(state, id);
    draw();
  };

  const onChooseVariant = (useVariant) => {
    const id = state.lastClicked;
    app.updateSave((s) => {
      const outcome = chooseVariant(s, id, useVariant);
      return outcome.ok ? outcome.save : s;
    });
    state = { ...state, save: app.state.save };
    draw();
  };

  const start = () => app.navigate('battle', {
    bossId: boss.id,
    difficulty,
    partyIds: [...state.selected],
    formationId: state.formationId,
    useInspire: assist.offered && state.useInspire,
    useCoach: assist.offered && state.useCoach,
  });

  const stageBox = h('div', { class: 'party-3d-stage' },
    h('span', { class: 'showcase-badge', text: t('party.badge') }));
  const showcase = createPartyShowcase({ container: stageBox, bossId: boss.id });
  if (!showcase.active) stageBox.style.display = 'none';

  function draw() {
    const model = partyScreenModel(state.save, boss, state.selected);
    clear(body);
    body.append(
      h('div', { class: 'roster-grid' }, ...model.roster.map((row) => rosterCard(row, state.selected, onToggle, unlockedOf(state.save)))),
      sidePanel(boss, model, state, assist, draw, start, onChooseVariant));
    showcase.setParty(state.selected);
  }

  draw();
  const el = h('section', {
    class: 'screen party',
    attrs: hard ? { 'data-chapter': boss.chapter, 'data-difficulty': DIFFICULTY_HARD } : { 'data-chapter': boss.chapter },
  },
    h('div', { class: 'screen-head' },
      h('button', { class: 'btn', text: t('party.backInfo'), onClick: () => app.navigate('bossInfo', { bossId: boss.id, difficulty }) }),
      h('h1', { text: t('party.heading', { name: boss.name }) },
        hard ? h('span', { class: 'difficulty-badge', text: t('difficulty.hard') }) : null)),
    stageBox,
    body);
  return { el, dispose: () => showcase.dispose() };
}
