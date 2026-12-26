// Battle view: the DOM is built once from the first state, then update() patches text, widths and classes in place.
// All text goes through h() (textContent); there is no innerHTML here.
import { t } from '../../i18n/index.js';
import { availableCombos } from '../../data/combos.js';
import { canCastCombo } from '../../engine/skills.js';
import { isSealed } from '../../engine/statuses.js';
import { displayedBossTarget, displayedMinionTarget, getFocus } from '../../engine/targeting.js';
import { canPlayerControlHero, comboControlForPlayer } from '../../net/protocol.js';
import { clear, h } from '../dom.js';
import { floatAnchor, floatFloor } from './float-anchor.js';
import { formationLabelText } from '../formation-view.js';
import { portrait } from '../portrait.js';
import { defDifficulty, isHard } from '../../game/difficulty.js';
import { makeValorHud, patchValorHud } from './valor-hud.js';
import { makePlagueParts, patchPlague, plagueCardState } from './plague-view.js';

const PERCENT = 100;
const SPEEDS = [1, 1.5];
const RATIO_PRECISION = 1000;
const STATUS_KINDS = new Set(['dot', 'regen', 'mitigate', 'slow', 'freeze', 'vulnerable', 'haste', 'atkUp', 'reflect', 'immune', 'stagger', 'seal', 'plague']);

export const statusLabel = (kind) => (STATUS_KINDS.has(kind) ? t(`battle.status.${kind}`) : '?');

// Names come from ids, never from `unit.name`: that field is a snapshot in whatever language was active at battle start.
export function unitName(unit) {
  const id = unit.kind === 'minion' ? unit.minionId : unit.kind === 'boss' ? unit.def?.id : (unit.def?.id ?? unit.id);
  const key = `${unit.kind === 'minion' ? 'enemy' : unit.kind}.${id}.name`;
  const text = t(key);
  return text === key ? (unit.name ?? unit.def?.name ?? '') : text;
}

const ratioOf = (value, max) => (max > 0 ? Math.min(1, Math.max(0, value / max)) : 0);
const roundRatio = (r) => Math.round(r * RATIO_PRECISION) / RATIO_PRECISION;

function makeBar(cls) {
  const fill = h('div', { class: 'bar-fill' });
  const text = h('span', { class: 'bar-text' });
  return { el: h('div', { class: `bar ${cls}` }, fill, text), fill, text };
}

function makeStatusRow() {
  return h('div', { class: 'status-row' });
}

function makeUnitCard(unit, tag, onClick, minionId) {
  const fx = h('div', { class: 'fx-layer' });
  const hp = makeBar('hp-bar');
  const shield = makeBar('shield-bar is-off');
  const statuses = makeStatusRow();
  const mark = unit.kind === 'hero' ? h('div', { class: 'target-mark', text: t('battle.targeted') }) : null;
  const minionMark = unit.kind === 'hero' ? h('div', { class: 'minion-mark is-off', text: t('battle.minionTargeted') }) : null;
  const plague = unit.kind === 'hero' ? makePlagueParts() : null;
  const pic = unit.kind === 'hero' ? portrait('hero', unit.id)
    : unit.kind === 'minion' ? portrait('enemy', minionId, unitName(unit)) : portrait('boss', unit.def.id ?? '');
  const attrs = unit.kind === 'hero' ? { 'data-unit': unit.id, 'data-role': unit.role } : { 'data-unit': unit.id };
  const body = [mark, minionMark, plague?.nextMark, plague?.ring, pic, h('div', { class: 'unit-name', text: unitName(unit) }), hp.el, shield.el, statuses, fx];
  const el = onClick
    ? h('button', { class: `unit ${tag}`, attrs, onClick: () => onClick(unit.id) }, ...body)
    : h('div', { class: `unit ${tag}`, attrs }, ...body);
  return { el, hp, shield, statuses, mark, minionMark, plague };
}

const SKILL_BADGE_CLS = {
  interrupt: 'skb-interrupt', mitigate: 'skb-mitigate', heal: 'skb-heal', cleanse: 'skb-cleanse', aoe: 'skb-aoe', burst: 'skb-burst',
};

const badgeFor = (response) => ({ label: t(`battle.badge.${response}`), cls: SKILL_BADGE_CLS[response] });

// Freeze wins over slow when a skill applies both; the label names the effect that is actually applied.
function controlKind(skill) {
  const kinds = (skill.effects ?? []).filter((e) => e.type === 'status').map((e) => e.kind);
  if (kinds.includes('freeze')) return 'freeze';
  return kinds.includes('slow') ? 'slow' : null;
}

export function skillBadgesFor(skill) {
  const badges = [];
  const control = controlKind(skill);
  for (const r of skill.responds ?? []) {
    if (r === 'aoe' && control) {
      badges.push({ label: t(`battle.badge.aoe.${control}`), cls: 'skb-ctrl' });
    } else if (SKILL_BADGE_CLS[r]) {
      badges.push(badgeFor(r));
    }
  }
  if (badges.length === 0 && control) {
    badges.push({ label: t(`battle.badge.${control}`), cls: 'skb-ctrl' });
  }
  return badges.slice(0, 2);
}

function makeSkillButton(hero, skillIndex, onCast) {
  const skill = hero.def.skills[skillIndex];
  const badges = skillBadgesFor(skill);
  const badgeRow = badges.length > 0
    ? h('span', { class: 'sk-badges' }, ...badges.map((b) => h('span', { class: `sk-badge ${b.cls}`, text: b.label })))
    : null;
  const name = h('span', { class: 'sk-name', text: skill.name });
  const note = h('span', { class: 'sk-note' });
  const el = h('button', {
    class: 'skill-btn',
    attrs: { title: t('battle.skillTitle', { name: skill.name, desc: skill.desc }) },
    onClick: () => onCast(hero.id, skillIndex),
  }, badgeRow, name, note);
  return { el, note };
}

function makeSkillGroup(hero, onCast) {
  const buttons = [0, 1].map((i) => makeSkillButton(hero, i, onCast));
  const ownerTag = h('span', { class: 'skill-owner-tag' });
  const el = h('div', { class: 'skill-group', attrs: { 'data-role': hero.role, 'data-row': hero.row } },
    h('div', { class: 'skill-owner' }, h('span', { text: unitName(hero) }), ownerTag),
    h('div', { class: 'skill-pair' }, ...buttons.map((b) => b.el)));
  return { el, buttons, ownerTag };
}

function comboBadgesFor(combo) {
  const allEffects = (combo.parts ?? []).flatMap((p) => p.effects ?? []);
  return skillBadgesFor({ responds: combo.responds, effects: allEffects });
}

function makeComboButton(combo, onCombo) {
  const badges = comboBadgesFor(combo);
  const badgeRow = badges.length > 0
    ? h('span', { class: 'sk-badges' }, ...badges.map((b) => h('span', { class: `sk-badge ${b.cls}`, text: b.label })))
    : null;
  const titleEl = h('span', { class: 'combo-title', text: combo.name });
  const noteEl = h('span', { class: 'combo-note' });
  const pics = h('span', { class: 'combo-pics' }, portrait('hero', combo.heroes[0]), portrait('hero', combo.heroes[1]));
  const el = h('button', {
    class: 'combo-btn is-cooling',
    attrs: { title: t('battle.skillTitle', { name: combo.name, desc: combo.desc }) },
    onClick: () => onCombo?.(combo.id),
  }, pics, h('span', { class: 'combo-text' }, titleEl, noteEl), badgeRow);
  el.style.setProperty('--combo-a', combo.colors?.[0] ?? '#facc15');
  el.style.setProperty('--combo-b', combo.colors?.[1] ?? '#f97316');
  return { combo, el, titleEl, noteEl };
}

function paintActionBadges(cache, key, row, responds = []) {
  const sig = responds.join(',');
  if (cache.get(key) === sig) return;
  cache.set(key, sig);
  clear(row);
  const badges = responds.filter((r) => SKILL_BADGE_CLS[r]).map(badgeFor);
  if (badges.length === 0) return;
  row.append(
    h('span', { class: 'cast-act-label', text: t('battle.respondLabel') }),
    ...badges.map((b) => h('span', { class: `cast-act-pill ${b.cls}`, text: b.label })),
  );
}

function makeCastBox() {
  const name = h('strong', { class: 'cast-name' });
  const badge = h('span', { class: 'cast-badge' });
  const actions = h('span', { class: 'cast-actions' });
  const hint = h('span', { class: 'cast-hint' });
  const secs = h('span', { class: 'cast-secs' });
  const fill = h('div', { class: 'cast-fill' });
  const el = h('div', { class: 'cast-box is-off' },
    h('div', { class: 'cast-head' },
      h('div', { class: 'cast-text' }, h('div', { class: 'cast-title-row' }, name, badge, actions), hint),
      secs),
    h('div', { class: 'cast-track' }, fill));
  return { el, name, badge, actions, hint, secs, fill };
}

function makeBannerBox() {
  const name = h('strong', { class: 'cast-name' });
  const actions = h('span', { class: 'cast-actions' });
  const hint = h('span', { class: 'cast-hint' });
  const el = h('div', { class: 'banner-box is-off' },
    h('div', { class: 'cast-title-row' }, name, actions),
    hint);
  return { el, name, actions, hint };
}

function setBar(cache, key, bar, value, max, label) {
  const ratio = roundRatio(ratioOf(value, max));
  const sig = `${ratio}|${label}`;
  if (cache.get(key) === sig) return;
  cache.set(key, sig);
  bar.fill.style.transform = `scaleX(${ratio})`;
  bar.text.textContent = label;
}

function setClass(cache, key, el, className) {
  if (cache.get(key) === className) return;
  cache.set(key, className);
  el.className = className;
}

function setText(cache, key, node, text) {
  if (cache.get(key) === text) return;
  cache.set(key, text);
  node.textContent = text;
}

// 同一種狀態可能並存兩份(例如自身減傷加全隊減傷),畫面上只顯示一個
function paintStatuses(cache, key, row, unit) {
  const kinds = [...new Set(unit.statuses.map((s) => s.kind))];
  const sig = kinds.join(',');
  if (cache.get(key) === sig) return;
  cache.set(key, sig);
  clear(row);
  for (const kind of kinds) {
    row.append(h('span', { class: `status-chip st-${kind}`, text: statusLabel(kind) }));
  }
}

// ---- Builders: each returns its element and records the nodes to patch on `v` ----
function buildTop(v, { onPause, onSpeed, onValor }) {
  v.valor = makeValorHud(onValor);
  v.topName = h('strong', { class: 'boss-name' });
  v.formationTag = h('span', { class: 'formation-tag is-off' });
  v.bossHp = makeBar('hp-bar boss-hp');
  v.bossShield = makeBar('shield-bar boss-shield is-off');
  v.pauseBtn = h('button', { class: 'btn ctl-btn', text: t('battle.pause'), onClick: () => onPause() });
  v.speedBtn = h('button', {
    class: 'btn ctl-btn',
    onClick: () => onSpeed(v.speedNow === SPEEDS[0] ? SPEEDS[1] : SPEEDS[0]),
  });
  v.topBar = h('div', { class: 'b-top' }, v.pauseBtn, v.speedBtn,
    h('div', { class: 'b-boss' }, v.topName, v.formationTag, h('div', { class: 'b-bars' }, v.bossHp.el, v.bossShield.el)), v.valor.el);
  return v.topBar;
}

const fxZone = (name) => h('div', { class: 'fx-zone', attrs: { 'data-fx': name } });

function buildCastRow(v) {
  v.castBox = makeCastBox();
  v.bannerBox = makeBannerBox();
  return h('div', { class: 'b-cast' }, v.castBox.el, v.bannerBox.el, fxZone('cast'));
}

function buildHeroRow(v) {
  v.frontCol = h('div', { class: 'row-group row-front', attrs: { 'data-row-label': t('battle.row.front') } });
  v.backCol = h('div', { class: 'row-group row-back', attrs: { 'data-row-label': t('battle.row.back') } });
  v.heroRow = h('div', { class: 'b-heroes' }, v.frontCol, v.backCol, fxZone('heroes'));
  return v.heroRow;
}

function buildPauseLayer({ onPause, onLeave }) {
  return h('div', { class: 'pause-layer is-off' },
    h('div', { class: 'pause-card' },
      h('strong', { class: 'pause-title', text: t('battle.paused') }),
      h('div', { class: 'pause-actions' },
        h('button', { class: 'btn btn-primary', text: t('battle.resume'), onClick: () => onPause() }),
        h('button', { class: 'btn', text: t('battle.leave'), onClick: () => onLeave() }))));
}

// Phones float the combo buttons and pings just above the hero cards, whose height changes with their status tags.
function followHeroRowHeight(root, heroRow) {
  if (typeof globalThis.ResizeObserver !== 'function') return;
  new ResizeObserver(() => root.style.setProperty('--hero-row-height', `${heroRow.offsetHeight}px`)).observe(heroRow);
}

// The label is an emoji, a space and the words; phones show the emoji alone.
export function makePingButton(id, onPing) {
  const label = t(`coop.ping.${id}`);
  const cut = label.indexOf(' ');
  return h('button', { class: 'btn coop-ping-btn', attrs: { title: label, 'aria-label': label }, onClick: () => onPing?.(id) },
    h('span', { text: label.slice(0, cut) }), h('span', { class: 'ping-words', text: label.slice(cut) }));
}

function buildShell(v, handlers) {
  v.enemyArea = h('div', { class: 'b-enemies' }, fxZone('enemies'));
  v.coachText = h('div', { class: 'coach-text is-off' });
  v.pingBar = h('div', { class: 'coop-ping-bar is-off' });
  v.comboBar = h('div', { class: 'b-combos is-off' });
  v.skillBar = h('div', { class: 'b-skills' });
  v.pauseLayer = buildPauseLayer(handlers);
  const root = h('div', { class: 'battle' },
    buildTop(v, handlers), buildCastRow(v),
    h('div', { class: 'b-arena' }, v.enemyArea, buildHeroRow(v), fxZone('arena')),
    v.coachText, v.pingBar, v.comboBar, v.skillBar, v.pauseLayer);
  followHeroRowHeight(root, v.heroRow);
  return root;
}

// Heroes and the boss card are created once from the first state.
function buildUnits(v, state, { onCast, onFocus, onCombo }) {
  const boss = state.enemies[0];
  v.topName.textContent = unitName(boss);
  if (isHard(defDifficulty(boss.def))) v.topName.append(h('span', { class: 'difficulty-badge', text: t('difficulty.hard') }));
  v.bossCard = makeUnitCard(boss, 'enemy boss-card', onFocus);
  v.enemyArea.append(v.bossCard.el);
  for (const hero of state.heroes) {
    const card = makeUnitCard(hero, 'hero-card', null);
    (hero.row === 'front' ? v.frontCol : v.backCol).append(card.el);
    const skills = makeSkillGroup(hero, onCast);
    v.skillBar.append(skills.el);
    v.heroViews.set(hero.id, { card, skills });
  }
  const combos = battleCombos(state);
  if (combos.length > 0) {
    v.comboBar.classList.remove('is-off');
    for (const combo of combos) {
      const view = makeComboButton(combo, onCombo);
      v.comboBar.append(view.el);
      v.comboViews.set(combo.id, view);
    }
  }
  const count = (row) => String(state.heroes.filter((x) => x.row === row).length || 1);
  v.frontCol.style.flexGrow = count('front');
  v.backCol.style.flexGrow = count('back');
  v.built = true;
}

// ---- Patchers: write only values that changed ----
function unitClass(unit, focused, coached) {
  const kind = { boss: ' boss-card', minion: ' minion-card' }[unit.kind] ?? '';
  const base = `unit ${unit.side === 'hero' ? 'hero-card' : 'enemy'}${kind}`;
  return `${base}${unit.alive ? '' : ' down'}${focused ? ' focused' : ''}${coached ? ' coach-target' : ''}`;
}

function patchUnit(cache, view, unit, focusId, coachId = null) {
  const { id, shield } = unit;
  setBar(cache, `hp:${id}`, view.hp, unit.hp, unit.maxHp, `${Math.ceil(unit.hp)}`);
  setClass(cache, `sh:${id}`, view.shield.el, shield ? 'bar shield-bar' : 'bar shield-bar is-off');
  if (shield) setBar(cache, `shv:${id}`, view.shield, shield.hp, unit.maxHp, `${Math.ceil(shield.hp)}`);
  paintStatuses(cache, `st:${id}`, view.statuses, unit);
  setClass(cache, `cls:${id}`, view.el, unitClass(unit, unit.side === 'enemy' && focusId === id, coachId === id));
}

function updateFormationTag(v, state) {
  const text = formationLabelText(state.formationId);
  const sig = `fm|${text}`;
  if (v.cache.get('formation') === sig) return;
  v.cache.set('formation', sig);
  v.formationTag.textContent = text ? t('battle.formationTag', { name: text }) : '';
  v.formationTag.classList.toggle('is-off', !text);
}

function updateBossBar(v, state, focusId) {
  const { cache } = v;
  const boss = state.enemies[0];
  const percent = Math.ceil(ratioOf(boss.hp, boss.maxHp) * PERCENT);
  setBar(cache, 'bosshp', v.bossHp, boss.hp, boss.maxHp, `${percent}%`);
  const sh = state.boss.shield;
  setClass(cache, 'bosssh', v.bossShield.el, sh ? 'bar shield-bar boss-shield' : 'bar shield-bar boss-shield is-off');
  if (sh) setBar(cache, 'bossshv', v.bossShield, sh.hp, sh.max, t('battle.shieldBar', { n: Math.ceil(sh.hp) }));
  patchUnit(cache, v.bossCard, boss, focusId);
}

function retireOnFade(view) {
  if (view.leaving) return;
  view.leaving = true;
  view.el.addEventListener('transitionend', (e) => {
    if (e.propertyName === 'opacity') view.el.remove();
  });
}

// A minion's art key is its id inside the boss definition's `minions` map (e.g. 'goblin').
function minionKeyOf(state, unit) {
  return Object.keys(state.boss.def.minions).find((key) => state.boss.def.minions[key] === unit.def) ?? '';
}

// Rects are measured on screen, styles are written before the page is shrunk (see fit-scale.js): `fit` converts between them.
function positionEnemyCard3d(v, cardEl, unitId, scene3d) {
  if (!scene3d?.active) return;
  const pt = scene3d.projectUnit(unitId);
  if (!pt) return;
  const areaRect = v.enemyArea.getBoundingClientRect();
  const screenRect = scene3d.canvas.getBoundingClientRect();
  if (!areaRect.width || !screenRect.width) return;
  const fit = screenRect.width / (scene3d.canvas.clientWidth || screenRect.width);
  const area = { top: areaRect.top, width: areaRect.width / fit, height: areaRect.height / fit, fit };
  const rawX = pt.x + (screenRect.left - areaRect.left) / fit;
  const rawY = pt.y + (screenRect.top - areaRect.top) / fit;
  const x = Math.round(Math.max(70, Math.min(area.width - 70, rawX)));
  const y = Math.round(Math.max(26, Math.min(area.height - 8, rawY)));
  cardEl.style.left = `${x}px`;
  cardEl.style.top = `${y}px`;
  placeFloats(v, cardEl, { x, y }, { x: rawX, y: rawY, halfWidth: pt.halfWidth ?? 0 }, area);
}

// Floating numbers keep to the head (or the body's side) even when the card itself is clamped inside the area.
function placeFloats(v, cardEl, card, head, area) {
  const barBottom = v.topBar.getBoundingClientRect().bottom;
  const floorY = floatFloor((barBottom - area.top) / area.fit);
  const anchor = floatAnchor({ head: { x: head.x, y: head.y }, halfWidth: head.halfWidth, areaWidth: area.width, floorY });
  cardEl.style.setProperty('--fx-dx', `${Math.round(anchor.x - card.x)}px`);
  cardEl.style.setProperty('--fx-dy', `${Math.round(anchor.y - card.y)}px`);
}

function updateEnemies(v, state, focusId, onFocus, coachId, scene3d) {
  positionEnemyCard3d(v, v.bossCard.el, state.enemies[0].id, scene3d);
  for (const unit of state.enemies.slice(1)) {
    let view = v.minionViews.get(unit.id);
    if (!view && !unit.alive) continue;
    if (!view) {
      view = makeUnitCard(unit, 'enemy minion-card', onFocus, minionKeyOf(state, unit));
      v.minionViews.set(unit.id, view);
      v.enemyArea.append(view.el);
    }
    patchUnit(v.cache, view, unit, focusId, coachId);
    positionEnemyCard3d(v, view.el, unit.id, scene3d);
    if (!unit.alive) retireOnFade(view);
  }
}

function updateCastBox(v, cast, ability) {
  const { cache, castBox } = v;
  setText(cache, 'castname', castBox.name, ability.name);
  setText(cache, 'castbadge', castBox.badge, t(ability.interruptible ? 'battle.canInterrupt' : 'battle.cannotInterrupt'));
  setClass(cache, 'castbadgecls', castBox.badge, ability.interruptible ? 'cast-badge can-interrupt' : 'cast-badge no-interrupt');
  paintActionBadges(cache, 'castact', castBox.actions, ability.responds);
  setText(cache, 'casthint', castBox.hint, ability.hint);
  const secs = Math.max(0, Math.ceil(cast.remaining * 10) / 10).toFixed(1);
  setText(cache, 'castsecs', castBox.secs, t('battle.secs', { n: secs }));
  const progress = roundRatio(1 - ratioOf(cast.remaining, cast.total));
  if (cache.get('castfill') !== progress) {
    cache.set('castfill', progress);
    castBox.fill.style.transform = `scaleX(${progress})`;
  }
}

// 戰鬥中有按鈕的連攜:隊伍湊齊且已解鎖(co-op 時是房主的解鎖狀態)
export function battleCombos(state) {
  return availableCombos(state.heroes.map((x) => x.id), state.unlockedCombos ?? []);
}

// 讀條框的 class:沒讀條關閉;全隊必殺加 is-nuke(換色 + 邊緣水波)
export function castBoxClass(ability) {
  if (!ability) return 'cast-box is-off';
  return ability.nuke ? 'cast-box is-nuke' : 'cast-box';
}

// 瞬發招式橫幅:事件只帶 abilityId,名稱與提示從本機語言的招式定義讀取
export function bannerAbility(def, banner) {
  if (!banner) return null;
  return def.abilities.find((a) => a.id === banner.abilityId) ?? null;
}

function updateCast(v, state, banner) {
  const { cache } = v;
  const { cast, def } = state.boss;
  const ability = cast ? def.abilities.find((a) => a.id === cast.abilityId) : null;
  setClass(cache, 'castbox', v.castBox.el, castBoxClass(ability));
  if (ability) updateCastBox(v, cast, ability);
  const instant = ability ? null : bannerAbility(def, banner);
  setClass(cache, 'banner', v.bannerBox.el, instant ? 'banner-box' : 'banner-box is-off');
  if (instant) {
    setText(cache, 'bannername', v.bannerBox.name, instant.name);
    paintActionBadges(cache, 'banneract', v.bannerBox.actions, instant.responds);
    setText(cache, 'bannerhint', v.bannerBox.hint, instant.hint);
  }
}

function castBonusOf(hero, skillIndex, bossCasting) {
  if (!bossCasting || !hero.alive || isSealed(hero) || hero.cooldowns[skillIndex] > 0) return 0;
  const eff = hero.def.skills[skillIndex]?.effects?.find((e) => e.bonusIfCasting > 1);
  return eff ? eff.bonusIfCasting : 0;
}

function skillFlags(hero, key, cooling, ctx, castBonus) {
  const sealed = hero.alive && isSealed(hero);
  return [
    cooling || !hero.alive ? 'cooling' : '',
    sealed ? 'is-sealed' : '',
    !cooling && hero.alive && !sealed && ctx.respond.has(key) ? 'respond' : '',
    cooling && hero.alive && !sealed && ctx.respondCooling?.has(key) ? 'respond-cd' : '',
    castBonus > 1 ? 'bonus-window' : '',
    ctx.coach === key && !sealed ? 'coach' : '',
    ctx.queued?.has(key) ? 'queued' : '',
  ].filter(Boolean);
}

function skillNote(hero, cd, queued, castBonus) {
  if (!hero.alive) return t('battle.down');
  if (isSealed(hero)) return t('battle.sealed');
  if (queued) return t('battle.queued');
  if (cd > 0) return t('battle.secs', { n: Math.ceil(cd) });
  if (castBonus > 1) return t('battle.smash', { n: castBonus });
  return '';
}

// Pure view state of one skill button; a sealed hero's buttons are disabled everywhere.
export function skillButtonState(hero, i, ctx, lockedByOther = false) {
  const key = `${hero.id}:${i}`;
  const cd = hero.cooldowns[i];
  const cooling = cd > 0;
  const castBonus = lockedByOther ? 0 : castBonusOf(hero, i, ctx.bossCasting);
  const flags = skillFlags(hero, key, cooling, ctx, castBonus);
  if (lockedByOther) flags.push('locked-other');
  return {
    key,
    flags,
    note: skillNote(hero, cd, ctx.queued?.has(key) ?? false, castBonus),
    disabled: lockedByOther || cooling || !hero.alive || isSealed(hero),
  };
}

function patchSkillButton(cache, btn, hero, i, ctx, lockedByOther = false) {
  const { key, flags, note, disabled: off } = skillButtonState(hero, i, ctx, lockedByOther);
  setClass(cache, `sk:${key}`, btn.el, ['skill-btn', ...flags].join(' '));
  setText(cache, `skn:${key}`, btn.note, note);
  if (cache.get(`skd:${key}`) !== off) {
    cache.set(`skd:${key}`, off);
    btn.el.disabled = off;
  }
}

function patchCoopOwner(cache, view, hero, coopInfo) {
  if (!coopInfo) {
    setClass(cache, `sg:${hero.id}`, view.skills.el, 'skill-group');
    setText(cache, `sgo:${hero.id}`, view.skills.ownerTag, '');
    return false;
  }
  const { assignments, myId, isHost, players } = coopInfo;
  const ownerId = assignments?.[hero.id] ?? null;
  const isMine = ownerId === myId;
  const controllable = canPlayerControlHero(assignments, myId, hero.id, isHost);
  const owner = ownerId ? players.find((p) => p.id === ownerId) : null;
  const cls = isMine ? 'skill-group is-mine' : !controllable ? 'skill-group is-other' : 'skill-group is-ai';
  const tag = isMine ? t('battle.ownerYou') : owner ? t('battle.ownerPlayer', { name: owner.name }) : t('battle.ownerAi');
  setClass(cache, `sg:${hero.id}`, view.skills.el, cls);
  setText(cache, `sgo:${hero.id}`, view.skills.ownerTag, tag);
  if (owner?.color) view.skills.el.style.setProperty('--owner-color', owner.color);
  return !controllable;
}

function updateHeroes(v, state, extras, bossTarget, minionTarget) {
  const respond = new Set((extras.responseSkills ?? []).map((r) => `${r.heroId}:${r.skillIndex}`));
  const prompt = extras.coachPrompt;
  const coach = prompt && prompt.kind !== 'focus' ? `${prompt.heroId}:${prompt.skillIndex}` : '';
  const respondCooling = new Set((extras.coolingResponseSkills ?? []).map((r) => `${r.heroId}:${r.skillIndex}`));
  const ctx = { respond, respondCooling, coach, queued: extras.queued, bossCasting: Boolean(state.boss.cast) };
  for (const hero of state.heroes) {
    const view = v.heroViews.get(hero.id);
    patchUnit(v.cache, view.card, hero, null);
    setClass(v.cache, `mark:${hero.id}`, view.card.mark, bossTarget === hero.id ? 'target-mark' : 'target-mark is-off');
    setClass(v.cache, `mmark:${hero.id}`, view.card.minionMark, minionTarget === hero.id ? 'minion-mark' : 'minion-mark is-off');
    patchPlague(v.cache, view.card.plague, plagueCardState(hero, state));
    const lockedByOther = patchCoopOwner(v.cache, view, hero, extras.coopInfo);
    view.skills.buttons.forEach((btn, i) => patchSkillButton(v.cache, btn, hero, i, ctx, lockedByOther));
  }
}

function updateControls(v, extras) {
  const { cache } = v;
  v.speedNow = extras.speed;
  setText(cache, 'speed', v.speedBtn, `${extras.speed}x`);
  setText(cache, 'pausebtn', v.pauseBtn, t(extras.paused ? 'battle.resume' : 'battle.pause'));
  const guestReadOnly = Boolean(extras.coopInfo && !extras.coopInfo.isHost);
  if (cache.get('ctlguest') !== guestReadOnly) {
    cache.set('ctlguest', guestReadOnly);
    v.speedBtn.disabled = guestReadOnly;
    v.pauseBtn.disabled = guestReadOnly;
  }
  setClass(cache, 'pause', v.pauseLayer, extras.paused && !guestReadOnly ? 'pause-layer' : 'pause-layer is-off');
  const prompt = extras.coachPrompt;
  setClass(cache, 'coach', v.coachText, prompt ? 'coach-text' : 'coach-text is-off');
  if (prompt) setText(cache, 'coachtext', v.coachText, prompt.text);

  const hasPings = Boolean(extras.coopInfo?.pings?.length);
  setClass(cache, 'pingbar', v.pingBar, hasPings ? 'coop-ping-bar' : 'coop-ping-bar is-off');
  if (hasPings && !v.pingsBuilt) {
    v.pingsBuilt = true;
    for (const p of extras.coopInfo.pings) {
      v.pingBar.append(makePingButton(p.id, (id) => extras.coopInfo.onPing?.(id)));
    }
  }
}

export function comboPresentation(combo, state, coopInfo) {
  const pair = combo.heroes.map((id) => state.heroes.find((h) => h.id === id));
  const bothAlive = pair.every((h) => h?.alive);
  if (!bothAlive) {
    return { title: combo.name, note: t('battle.combo.partnerDown'), cls: 'combo-btn is-cooling', disabled: true };
  }
  if (pair.some((h) => isSealed(h))) {
    return { title: combo.name, note: t('battle.comboSealed'), cls: 'combo-btn is-cooling', disabled: true };
  }
  const ready = canCastCombo(state, combo.id);
  if (!ready) {
    const wait = Math.max(...pair.map((h) => h.cooldowns[1] ?? 0));
    return { title: combo.name, note: t('battle.combo.wait', { n: Math.ceil(wait) }), cls: 'combo-btn is-cooling', disabled: true };
  }
  const prep = state.comboPrep?.comboId === combo.id ? state.comboPrep : null;
  if (!coopInfo) {
    return { title: t('battle.combo.readyTitle', { name: combo.name }), note: t('battle.combo.readyNote'), cls: 'combo-btn is-ready', disabled: false };
  }
  const { controllableHeroes, needsPartner } = comboControlForPlayer(
    combo, coopInfo.assignments, coopInfo.myId, coopInfo.isHost,
  );
  if (controllableHeroes.length === 0) {
    return {
      title: combo.name,
      note: t(prep ? 'battle.combo.prepping' : 'battle.combo.spectatorReady'),
      cls: 'combo-btn is-spectator',
      disabled: true,
    };
  }
  if (!needsPartner) {
    return { title: t('battle.combo.readyTitle', { name: combo.name }), note: t('battle.combo.readyNote'), cls: 'combo-btn is-ready', disabled: false };
  }
  if (prep) {
    const secs = Math.max(1, Math.ceil(prep.remaining));
    if (prep.playerId === coopInfo.myId) {
      return {
        title: t('battle.combo.waitingTitle', { n: secs }),
        note: t('battle.combo.cancelNote'),
        cls: 'combo-btn is-waiting',
        disabled: false,
      };
    }
    return {
      title: t('battle.combo.partnerCallTitle', { name: combo.name }),
      note: t('battle.combo.partnerCallNote', { n: secs }),
      cls: 'combo-btn is-partner-call',
      disabled: false,
    };
  }
  return { title: t('battle.combo.callTitle', { name: combo.name }), note: t('battle.combo.callNote'), cls: 'combo-btn is-ready', disabled: false };
}

function updateCombos(v, state, extras) {
  if (v.comboViews.size === 0) return;
  for (const view of v.comboViews.values()) {
    const { combo, el, titleEl, noteEl } = view;
    const p = comboPresentation(combo, state, extras.coopInfo);
    setClass(v.cache, `cbcls:${combo.id}`, el, p.cls);
    setText(v.cache, `cbtitle:${combo.id}`, titleEl, p.title);
    setText(v.cache, `cbnote:${combo.id}`, noteEl, p.note);
    if (v.cache.get(`cbdis:${combo.id}`) !== p.disabled) {
      v.cache.set(`cbdis:${combo.id}`, p.disabled);
      el.disabled = p.disabled;
    }
  }
}

export function createBattleView(handlers) {
  const v = {
    cache: new Map(), heroViews: new Map(), minionViews: new Map(), comboViews: new Map(),
    built: false, speedNow: SPEEDS[0],
  };
  v.el = buildShell(v, handlers);

  function update(state, extras) {
    if (!v.built) buildUnits(v, state, handlers);
    const focusId = extras.focusId ?? getFocus(state).id;
    const prompt = extras.coachPrompt;
    updateBossBar(v, state, focusId);
    updateFormationTag(v, state);
    updateEnemies(v, state, focusId, handlers.onFocus, prompt?.kind === 'focus' ? prompt.enemyId : null, extras.scene3d);
    updateCast(v, state, extras.banner);
    updateHeroes(v, state, extras, displayedBossTarget(state)?.id ?? null, displayedMinionTarget(state)?.id ?? null);
    updateCombos(v, state, extras);
    patchValorHud(v.cache, v.valor, state, { myId: extras.coopInfo?.myId ?? null });
    updateControls(v, extras);
  }

  return { el: v.el, update, dispose() { v.cache.clear(); } };
}
