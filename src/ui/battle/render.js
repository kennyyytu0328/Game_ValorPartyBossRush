// Battle view: the DOM is built once from the first state, then update() patches text, widths and classes in place.
// All text goes through h() (textContent); there is no innerHTML here.
import { availableCombos } from '../../data/combos.js';
import { canCastCombo } from '../../engine/skills.js';
import { isSealed } from '../../engine/statuses.js';
import { displayedBossTarget, getFocus } from '../../engine/targeting.js';
import { canPlayerControlHero, comboControlForPlayer } from '../../net/protocol.js';
import { clear, h } from '../dom.js';
import { floatAnchor, floatFloor } from './float-anchor.js';
import { formationLabelText } from '../formation-view.js';
import { portrait } from '../portrait.js';

const PERCENT = 100;
const SPEEDS = [1, 1.5];
const RATIO_PRECISION = 1000;
const PAUSED_TEXT = '暫停中';
const QUEUED_TEXT = '已排定';
const DOWN_TEXT = '倒下';
const SEALED_TEXT = '被封印';
const COMBO_SEALED_TEXT = '搭檔被封印';
const STATUS_LABEL = {
  dot: '毒', regen: '癒', mitigate: '減', slow: '慢', freeze: '凍', vulnerable: '破',
  haste: '速', atkUp: '攻', reflect: '反', immune: '免', stagger: '破綻', seal: '封',
};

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
  const mark = unit.kind === 'hero' ? h('div', { class: 'target-mark', text: '被盯上' }) : null;
  const pic = unit.kind === 'hero' ? portrait('hero', unit.id)
    : unit.kind === 'minion' ? portrait('enemy', minionId, unit.name) : portrait('boss', unit.def.id ?? '');
  const attrs = unit.kind === 'hero' ? { 'data-unit': unit.id, 'data-role': unit.role } : { 'data-unit': unit.id };
  const body = [mark, pic, h('div', { class: 'unit-name', text: unit.name }), hp.el, shield.el, statuses, fx];
  const el = onClick
    ? h('button', { class: `unit ${tag}`, attrs, onClick: () => onClick(unit.id) }, ...body)
    : h('div', { class: `unit ${tag}`, attrs }, ...body);
  return { el, hp, shield, statuses, mark };
}

const SKILL_BADGE_MAP = {
  interrupt: { label: '斷', cls: 'skb-interrupt' },
  mitigate: { label: '盾', cls: 'skb-mitigate' },
  heal: { label: '補', cls: 'skb-heal' },
  cleanse: { label: '解', cls: 'skb-cleanse' },
  aoe: { label: '群', cls: 'skb-aoe' },
  burst: { label: '爆', cls: 'skb-burst' },
};

function skillBadgesFor(skill) {
  const badges = [];
  const hasControl = (skill.effects ?? []).some((e) => e.type === 'status' && (e.kind === 'freeze' || e.kind === 'slow'));
  for (const r of skill.responds ?? []) {
    if (r === 'aoe' && hasControl) {
      badges.push({ label: '群控', cls: 'skb-ctrl' });
    } else if (SKILL_BADGE_MAP[r]) {
      badges.push(SKILL_BADGE_MAP[r]);
    }
  }
  if (badges.length === 0 && hasControl) {
    badges.push({ label: '控', cls: 'skb-ctrl' });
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
    attrs: { title: `${skill.name}：${skill.desc}` },
    onClick: () => onCast(hero.id, skillIndex),
  }, badgeRow, name, note);
  return { el, note };
}

function makeSkillGroup(hero, onCast) {
  const buttons = [0, 1].map((i) => makeSkillButton(hero, i, onCast));
  const ownerTag = h('span', { class: 'skill-owner-tag' });
  const el = h('div', { class: 'skill-group', attrs: { 'data-role': hero.role } },
    h('div', { class: 'skill-owner' }, h('span', { text: hero.name }), ownerTag),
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
    attrs: { title: `${combo.name}：${combo.desc}` },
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
  const badges = responds.map((r) => SKILL_BADGE_MAP[r]).filter(Boolean);
  if (badges.length === 0) return;
  row.append(
    h('span', { class: 'cast-act-label', text: '快按' }),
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
    row.append(h('span', { class: `status-chip st-${kind}`, text: STATUS_LABEL[kind] ?? '?' }));
  }
}

// ---- Builders: each returns its element and records the nodes to patch on `v` ----
function buildTop(v, { onPause, onSpeed }) {
  v.topName = h('strong', { class: 'boss-name' });
  v.formationTag = h('span', { class: 'formation-tag is-off' });
  v.bossHp = makeBar('hp-bar boss-hp');
  v.bossShield = makeBar('shield-bar boss-shield is-off');
  v.pauseBtn = h('button', { class: 'btn ctl-btn', text: '暫停', onClick: () => onPause() });
  v.speedBtn = h('button', {
    class: 'btn ctl-btn',
    onClick: () => onSpeed(v.speedNow === SPEEDS[0] ? SPEEDS[1] : SPEEDS[0]),
  });
  v.topBar = h('div', { class: 'b-top' }, v.pauseBtn, v.speedBtn,
    h('div', { class: 'b-boss' }, v.topName, v.formationTag, h('div', { class: 'b-bars' }, v.bossHp.el, v.bossShield.el)));
  return v.topBar;
}

const fxZone = (name) => h('div', { class: 'fx-zone', attrs: { 'data-fx': name } });

function buildCastRow(v) {
  v.castBox = makeCastBox();
  v.bannerBox = makeBannerBox();
  return h('div', { class: 'b-cast' }, v.castBox.el, v.bannerBox.el, fxZone('cast'));
}

function buildHeroRow(v) {
  v.frontCol = h('div', { class: 'row-group row-front' });
  v.backCol = h('div', { class: 'row-group row-back' });
  return h('div', { class: 'b-heroes' }, v.frontCol, v.backCol, fxZone('heroes'));
}

function buildPauseLayer({ onPause, onLeave }) {
  return h('div', { class: 'pause-layer is-off' },
    h('div', { class: 'pause-card' },
      h('strong', { class: 'pause-title', text: PAUSED_TEXT }),
      h('div', { class: 'pause-actions' },
        h('button', { class: 'btn btn-primary', text: '繼續', onClick: () => onPause() }),
        h('button', { class: 'btn', text: '離開戰鬥', onClick: () => onLeave() }))));
}

function buildShell(v, handlers) {
  v.enemyArea = h('div', { class: 'b-enemies' }, fxZone('enemies'));
  v.coachText = h('div', { class: 'coach-text is-off' });
  v.pingBar = h('div', { class: 'coop-ping-bar is-off' });
  v.comboBar = h('div', { class: 'b-combos is-off' });
  v.skillBar = h('div', { class: 'b-skills' });
  v.pauseLayer = buildPauseLayer(handlers);
  return h('div', { class: 'battle' },
    buildTop(v, handlers), buildCastRow(v),
    h('div', { class: 'b-arena' }, v.enemyArea, buildHeroRow(v), fxZone('arena')),
    v.coachText, v.pingBar, v.comboBar, v.skillBar, v.pauseLayer);
}

// Heroes and the boss card are created once from the first state.
function buildUnits(v, state, { onCast, onFocus, onCombo }) {
  const boss = state.enemies[0];
  v.topName.textContent = boss.name;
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
  v.formationTag.textContent = text ? `陣形:${text}` : '';
  v.formationTag.classList.toggle('is-off', !text);
}

function updateBossBar(v, state, focusId) {
  const { cache } = v;
  const boss = state.enemies[0];
  const percent = Math.ceil(ratioOf(boss.hp, boss.maxHp) * PERCENT);
  setBar(cache, 'bosshp', v.bossHp, boss.hp, boss.maxHp, `${percent}%`);
  const sh = state.boss.shield;
  setClass(cache, 'bosssh', v.bossShield.el, sh ? 'bar shield-bar boss-shield' : 'bar shield-bar boss-shield is-off');
  if (sh) setBar(cache, 'bossshv', v.bossShield, sh.hp, sh.max, `護盾 ${Math.ceil(sh.hp)}`);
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

function positionEnemyCard3d(v, cardEl, unitId, scene3d) {
  if (!scene3d?.active) return;
  const pt = scene3d.projectUnit(unitId);
  if (!pt) return;
  const areaRect = v.enemyArea.getBoundingClientRect();
  const screenRect = scene3d.canvas.getBoundingClientRect();
  if (!areaRect.width || !screenRect.width) return;
  const rawX = pt.x + screenRect.left - areaRect.left;
  const rawY = pt.y + screenRect.top - areaRect.top;
  const x = Math.round(Math.max(70, Math.min(areaRect.width - 70, rawX)));
  const y = Math.round(Math.max(26, Math.min(areaRect.height - 8, rawY)));
  cardEl.style.left = `${x}px`;
  cardEl.style.top = `${y}px`;
  placeFloats(v, cardEl, { x, y }, { x: rawX, y: rawY, halfWidth: pt.halfWidth ?? 0 }, areaRect);
}

// Floating numbers keep to the head (or the body's side) even when the card itself is clamped inside the area.
function placeFloats(v, cardEl, card, head, areaRect) {
  const barBottom = v.topBar.getBoundingClientRect().bottom;
  const floorY = floatFloor(barBottom - areaRect.top);
  const anchor = floatAnchor({ head: { x: head.x, y: head.y }, halfWidth: head.halfWidth, areaWidth: areaRect.width, floorY });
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
  setText(cache, 'castbadge', castBox.badge, ability.interruptible ? '⚡ 可打斷' : '🛡 不可打斷');
  setClass(cache, 'castbadgecls', castBox.badge, ability.interruptible ? 'cast-badge can-interrupt' : 'cast-badge no-interrupt');
  paintActionBadges(cache, 'castact', castBox.actions, ability.responds);
  setText(cache, 'casthint', castBox.hint, ability.hint);
  const secs = Math.max(0, Math.ceil(cast.remaining * 10) / 10).toFixed(1);
  setText(cache, 'castsecs', castBox.secs, `${secs} 秒`);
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

function updateCast(v, state, banner) {
  const { cache } = v;
  const { cast, def } = state.boss;
  const ability = cast ? def.abilities.find((a) => a.id === cast.abilityId) : null;
  setClass(cache, 'castbox', v.castBox.el, castBoxClass(ability));
  if (ability) updateCastBox(v, cast, ability);
  const show = Boolean(banner) && !ability;
  setClass(cache, 'banner', v.bannerBox.el, show ? 'banner-box' : 'banner-box is-off');
  if (show) {
    setText(cache, 'bannername', v.bannerBox.name, banner.name);
    paintActionBadges(cache, 'banneract', v.bannerBox.actions, banner.responds);
    setText(cache, 'bannerhint', v.bannerBox.hint, banner.hint);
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
  if (!hero.alive) return DOWN_TEXT;
  if (isSealed(hero)) return SEALED_TEXT;
  if (queued) return QUEUED_TEXT;
  if (cd > 0) return `${Math.ceil(cd)} 秒`;
  if (castBonus > 1) return `⚡重創 x${castBonus}`;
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
  const tag = isMine ? '⭐ 你' : owner ? `👤 ${owner.name}` : '🤖 AI';
  setClass(cache, `sg:${hero.id}`, view.skills.el, cls);
  setText(cache, `sgo:${hero.id}`, view.skills.ownerTag, tag);
  if (owner?.color) view.skills.el.style.setProperty('--owner-color', owner.color);
  return !controllable;
}

function updateHeroes(v, state, extras, bossTarget) {
  const respond = new Set((extras.responseSkills ?? []).map((r) => `${r.heroId}:${r.skillIndex}`));
  const prompt = extras.coachPrompt;
  const coach = prompt && prompt.kind !== 'focus' ? `${prompt.heroId}:${prompt.skillIndex}` : '';
  const respondCooling = new Set((extras.coolingResponseSkills ?? []).map((r) => `${r.heroId}:${r.skillIndex}`));
  const ctx = { respond, respondCooling, coach, queued: extras.queued, bossCasting: Boolean(state.boss.cast) };
  for (const hero of state.heroes) {
    const view = v.heroViews.get(hero.id);
    patchUnit(v.cache, view.card, hero, null);
    setClass(v.cache, `mark:${hero.id}`, view.card.mark, bossTarget === hero.id ? 'target-mark' : 'target-mark is-off');
    const lockedByOther = patchCoopOwner(v.cache, view, hero, extras.coopInfo);
    view.skills.buttons.forEach((btn, i) => patchSkillButton(v.cache, btn, hero, i, ctx, lockedByOther));
  }
}

function updateControls(v, extras) {
  const { cache } = v;
  v.speedNow = extras.speed;
  setText(cache, 'speed', v.speedBtn, `${extras.speed}x`);
  setText(cache, 'pausebtn', v.pauseBtn, extras.paused ? '繼續' : '暫停');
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
      v.pingBar.append(h('button', {
        class: 'btn coop-ping-btn',
        text: p.label,
        onClick: () => extras.coopInfo.onPing?.(p.id),
      }));
    }
  }
}

export function comboPresentation(combo, state, coopInfo) {
  const pair = combo.heroes.map((id) => state.heroes.find((h) => h.id === id));
  const bothAlive = pair.every((h) => h?.alive);
  if (!bothAlive) {
    return { title: combo.name, note: '搭檔倒下', cls: 'combo-btn is-cooling', disabled: true };
  }
  if (pair.some((h) => isSealed(h))) {
    return { title: combo.name, note: COMBO_SEALED_TEXT, cls: 'combo-btn is-cooling', disabled: true };
  }
  const ready = canCastCombo(state, combo.id);
  if (!ready) {
    const wait = Math.max(...pair.map((h) => h.cooldowns[1] ?? 0));
    return { title: combo.name, note: `等待大招 ${Math.ceil(wait)} 秒`, cls: 'combo-btn is-cooling', disabled: true };
  }
  const prep = state.comboPrep?.comboId === combo.id ? state.comboPrep : null;
  if (!coopInfo) {
    return { title: `⚡ 連攜【${combo.name}】`, note: '按下去合體爆發！', cls: 'combo-btn is-ready', disabled: false };
  }
  const { controllableHeroes, needsPartner } = comboControlForPlayer(
    combo, coopInfo.assignments, coopInfo.myId, coopInfo.isHost,
  );
  if (controllableHeroes.length === 0) {
    return {
      title: combo.name,
      note: prep ? '隊友連攜準備中…' : '隊友連攜就緒',
      cls: 'combo-btn is-spectator',
      disabled: true,
    };
  }
  if (!needsPartner) {
    return { title: `⚡ 連攜【${combo.name}】`, note: '按下去合體爆發！', cls: 'combo-btn is-ready', disabled: false };
  }
  if (prep) {
    const secs = Math.max(1, Math.ceil(prep.remaining));
    if (prep.playerId === coopInfo.myId) {
      return {
        title: `等隊友一起按… (${secs}秒)`,
        note: '再按可取消',
        cls: 'combo-btn is-waiting',
        disabled: false,
      };
    }
    return {
      title: `⚡ 連攜發動【${combo.name}】！`,
      note: `隊友已就位・快按！(${secs}秒)`,
      cls: 'combo-btn is-partner-call',
      disabled: false,
    };
  }
  return { title: `⚡ ${combo.name}`, note: '按下揪隊友一起放！', cls: 'combo-btn is-ready', disabled: false };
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
    updateHeroes(v, state, extras, displayedBossTarget(state)?.id ?? null);
    updateCombos(v, state, extras);
    updateControls(v, extras);
  }

  return { el: v.el, update, dispose() { v.cache.clear(); } };
}
