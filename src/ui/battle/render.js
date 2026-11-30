// Battle view: the DOM is built once from the first state, then update() patches text, widths and classes in place.
// All text goes through h() (textContent); there is no innerHTML here.
import { getBossTarget } from '../../engine/targeting.js';
import { clear, h } from '../dom.js';
import { portrait } from '../portrait.js';

const PERCENT = 100;
const SPEEDS = [1, 1.5];
const RATIO_PRECISION = 1000;
const PAUSED_TEXT = '暫停中';
const QUEUED_TEXT = '已排定';
const DOWN_TEXT = '倒下';
const STATUS_LABEL = {
  dot: '毒', regen: '癒', mitigate: '減', slow: '慢', freeze: '凍', vulnerable: '破',
  haste: '速', atkUp: '攻', reflect: '反', immune: '免', stagger: '暈',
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

function makeUnitCard(unit, tag, onClick) {
  const fx = h('div', { class: 'fx-layer' });
  const hp = makeBar('hp-bar');
  const shield = makeBar('shield-bar is-off');
  const statuses = makeStatusRow();
  const mark = unit.kind === 'hero' ? h('div', { class: 'target-mark', text: '被盯上' }) : null;
  const pic = unit.kind === 'hero' ? portrait('hero', unit.id) : portrait('boss', unit.def.id ?? '');
  if (unit.kind === 'minion') pic.firstChild.textContent = [...unit.name][0];
  const attrs = { 'data-unit': unit.id };
  const body = [mark, pic, h('div', { class: 'unit-name', text: unit.name }), hp.el, shield.el, statuses, fx];
  const el = onClick
    ? h('button', { class: `unit ${tag}`, attrs, onClick: () => onClick(unit.id) }, ...body)
    : h('div', { class: `unit ${tag}`, attrs }, ...body);
  return { el, hp, shield, statuses, mark };
}

function makeSkillButton(hero, skillIndex, onCast) {
  const name = h('span', { class: 'sk-name', text: hero.def.skills[skillIndex].name });
  const note = h('span', { class: 'sk-note' });
  const el = h('button', { class: 'skill-btn', onClick: () => onCast(hero.id, skillIndex) }, name, note);
  return { el, note };
}

function makeSkillGroup(hero, onCast) {
  const buttons = [0, 1].map((i) => makeSkillButton(hero, i, onCast));
  const el = h('div', { class: 'skill-group' },
    h('div', { class: 'skill-owner', text: hero.name }),
    h('div', { class: 'skill-pair' }, ...buttons.map((b) => b.el)));
  return { el, buttons };
}

function makeCastBox() {
  const name = h('strong', { class: 'cast-name' });
  const hint = h('span', { class: 'cast-hint' });
  const secs = h('span', { class: 'cast-secs' });
  const fill = h('div', { class: 'cast-fill' });
  const el = h('div', { class: 'cast-box is-off' },
    h('div', { class: 'cast-head' }, h('div', { class: 'cast-text' }, name, hint), secs),
    h('div', { class: 'cast-track' }, fill));
  return { el, name, hint, secs, fill };
}

function makeBannerBox() {
  const name = h('strong', { class: 'cast-name' });
  const hint = h('span', { class: 'cast-hint' });
  return { el: h('div', { class: 'banner-box is-off' }, name, hint), name, hint };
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

function paintStatuses(cache, key, row, unit) {
  const sig = unit.statuses.map((s) => s.kind).join(',');
  if (cache.get(key) === sig) return;
  cache.set(key, sig);
  clear(row);
  for (const s of unit.statuses) {
    row.append(h('span', { class: `status-chip st-${s.kind}`, text: STATUS_LABEL[s.kind] ?? '?' }));
  }
}

export function createBattleView({
  onCast, onFocus, onPause, onSpeed,
}) {
  const cache = new Map();
  const heroViews = new Map();
  const minionViews = new Map();
  let built = false;
  let speedNow = SPEEDS[0];

  const topName = h('strong', { class: 'boss-name' });
  const bossHp = makeBar('hp-bar boss-hp');
  const bossShield = makeBar('shield-bar boss-shield is-off');
  const pauseBtn = h('button', { class: 'btn ctl-btn', text: '暫停', onClick: () => onPause() });
  const speedBtn = h('button', { class: 'btn ctl-btn', onClick: () => onSpeed(speedNow === SPEEDS[0] ? SPEEDS[1] : SPEEDS[0]) });
  const top = h('div', { class: 'b-top' }, pauseBtn, speedBtn,
    h('div', { class: 'b-boss' }, topName, h('div', { class: 'b-bars' }, bossHp.el, bossShield.el)));
  const castBox = makeCastBox();
  const bannerBox = makeBannerBox();
  const castRow = h('div', { class: 'b-cast' }, castBox.el, bannerBox.el);
  const enemyArea = h('div', { class: 'b-enemies' });
  const frontCol = h('div', { class: 'row-group row-front' });
  const backCol = h('div', { class: 'row-group row-back' });
  const heroArea = h('div', { class: 'b-heroes' }, frontCol, backCol);
  const coachText = h('div', { class: 'coach-text is-off' });
  const skillBar = h('div', { class: 'b-skills' });
  const pauseLayer = h('div', { class: 'pause-layer is-off' },
    h('div', { class: 'pause-card' },
      h('strong', { class: 'pause-title', text: PAUSED_TEXT }),
      h('button', { class: 'btn btn-primary', text: '繼續', onClick: () => onPause() })));
  const el = h('div', { class: 'battle' }, top, castRow, enemyArea, heroArea, coachText, skillBar, pauseLayer);

  let bossCard = null;

  function build(state) {
    const boss = state.enemies[0];
    topName.textContent = boss.name;
    bossCard = makeUnitCard(boss, 'enemy boss-card', onFocus);
    enemyArea.append(bossCard.el);
    for (const hero of state.heroes) {
      const card = makeUnitCard(hero, 'hero-card', null);
      (hero.row === 'front' ? frontCol : backCol).append(card.el);
      const skills = makeSkillGroup(hero, onCast);
      skillBar.append(skills.el);
      heroViews.set(hero.id, { card, skills });
    }
    frontCol.style.flexGrow = String(state.heroes.filter((x) => x.row === 'front').length || 1);
    backCol.style.flexGrow = String(state.heroes.filter((x) => x.row === 'back').length || 1);
    built = true;
  }

  function patchUnit(view, unit, id, focusId) {
    const label = `${Math.ceil(unit.hp)}`;
    setBar(cache, `hp:${id}`, view.hp, unit.hp, unit.maxHp, label);
    const shield = unit.shield;
    setClass(cache, `sh:${id}`, view.shield.el, shield ? 'bar shield-bar' : 'bar shield-bar is-off');
    if (shield) setBar(cache, `shv:${id}`, view.shield, shield.hp, unit.maxHp, `${Math.ceil(shield.hp)}`);
    paintStatuses(cache, `st:${id}`, view.statuses, unit);
    const focused = unit.side === 'enemy' && focusId === id;
    const base = `unit ${unit.side === 'hero' ? 'hero-card' : 'enemy'}${unit.kind === 'boss' ? ' boss-card' : ''}${unit.kind === 'minion' ? ' minion-card' : ''}`;
    setClass(cache, `cls:${id}`, view.el, `${base}${unit.alive ? '' : ' down'}${focused ? ' focused' : ''}`);
  }

  function patchBoss(state, focusId) {
    const boss = state.enemies[0];
    const percent = Math.ceil(ratioOf(boss.hp, boss.maxHp) * PERCENT);
    setBar(cache, 'bosshp', bossHp, boss.hp, boss.maxHp, `${percent}%`);
    const sh = state.boss.shield;
    setClass(cache, 'bosssh', bossShield.el, sh ? 'bar shield-bar boss-shield' : 'bar shield-bar boss-shield is-off');
    if (sh) setBar(cache, 'bossshv', bossShield, sh.hp, sh.max, `護盾 ${Math.ceil(sh.hp)}`);
    patchUnit(bossCard, boss, boss.id, focusId);
  }

  function patchMinions(state, focusId) {
    for (const unit of state.enemies.slice(1)) {
      let view = minionViews.get(unit.id);
      if (!view && !unit.alive) continue;
      if (!view) {
        view = makeUnitCard(unit, 'enemy minion-card', onFocus);
        minionViews.set(unit.id, view);
        enemyArea.append(view.el);
      }
      patchUnit(view, unit, unit.id, focusId);
      if (!unit.alive && !view.leaving) {
        view.leaving = true;
        view.el.addEventListener('transitionend', (e) => {
          if (e.propertyName !== 'opacity') return;
          view.el.remove();
        });
      }
    }
  }

  function patchCast(state) {
    const { cast, def } = state.boss;
    const ability = cast ? def.abilities.find((a) => a.id === cast.abilityId) : null;
    setClass(cache, 'castbox', castBox.el, ability ? 'cast-box' : 'cast-box is-off');
    if (!ability) return;
    setText(cache, 'castname', castBox.name, ability.name);
    setText(cache, 'casthint', castBox.hint, ability.hint);
    const secs = Math.max(0, Math.ceil(cast.remaining * 10) / 10).toFixed(1);
    setText(cache, 'castsecs', castBox.secs, `${secs} 秒`);
    const progress = roundRatio(1 - ratioOf(cast.remaining, cast.total));
    if (cache.get('castfill') !== progress) {
      cache.set('castfill', progress);
      castBox.fill.style.transform = `scaleX(${progress})`;
    }
  }

  function patchBanner(banner, casting) {
    const show = Boolean(banner) && !casting;
    setClass(cache, 'banner', bannerBox.el, show ? 'banner-box' : 'banner-box is-off');
    if (!show) return;
    setText(cache, 'bannername', bannerBox.name, banner.name);
    setText(cache, 'bannerhint', bannerBox.hint, banner.hint);
  }

  function patchHeroes(state, extras, bossTarget) {
    const respond = new Set((extras.responseSkills ?? []).map((r) => `${r.heroId}:${r.skillIndex}`));
    const coach = extras.coachPrompt ? `${extras.coachPrompt.heroId}:${extras.coachPrompt.skillIndex}` : '';
    for (const hero of state.heroes) {
      const view = heroViews.get(hero.id);
      patchUnit(view.card, hero, hero.id, null);
      setClass(cache, `mark:${hero.id}`, view.card.mark,
        bossTarget === hero.id ? 'target-mark' : 'target-mark is-off');
      view.skills.buttons.forEach((btn, i) => {
        patchSkillButton(btn, hero, i, { respond, coach, queued: extras.queued });
      });
    }
  }

  function patchSkillButton(btn, hero, i, ctx) {
    const key = `${hero.id}:${i}`;
    const cd = hero.cooldowns[i];
    const queued = ctx.queued?.has(key) ?? false;
    const cooling = cd > 0;
    const flags = [
      cooling || !hero.alive ? 'cooling' : '',
      !cooling && hero.alive && ctx.respond.has(key) ? 'respond' : '',
      ctx.coach === key ? 'coach' : '',
      queued ? 'queued' : '',
    ].filter(Boolean);
    setClass(cache, `sk:${key}`, btn.el, ['skill-btn', ...flags].join(' '));
    let note = '';
    if (!hero.alive) note = DOWN_TEXT;
    else if (queued) note = QUEUED_TEXT;
    else if (cooling) note = `${Math.ceil(cd)} 秒`;
    setText(cache, `skn:${key}`, btn.note, note);
    const off = cooling || !hero.alive;
    if (cache.get(`skd:${key}`) !== off) {
      cache.set(`skd:${key}`, off);
      btn.el.disabled = off;
    }
  }

  function patchControls(extras) {
    speedNow = extras.speed;
    setText(cache, 'speed', speedBtn, `${extras.speed}x`);
    setText(cache, 'pausebtn', pauseBtn, extras.paused ? '繼續' : '暫停');
    setClass(cache, 'pause', pauseLayer, extras.paused ? 'pause-layer' : 'pause-layer is-off');
    const prompt = extras.coachPrompt;
    setClass(cache, 'coach', coachText, prompt ? 'coach-text' : 'coach-text is-off');
    if (prompt) setText(cache, 'coachtext', coachText, prompt.text);
  }

  function update(state, extras) {
    if (!built) build(state);
    const focusId = extras.focusId ?? state.focusId;
    patchBoss(state, focusId);
    patchMinions(state, focusId);
    patchCast(state);
    patchBanner(extras.banner, state.boss.cast !== null);
    patchHeroes(state, extras, getBossTarget(state)?.id ?? null);
    patchControls(extras);
  }

  return { el, update, dispose() { cache.clear(); } };
}
