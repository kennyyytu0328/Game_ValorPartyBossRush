// Battle screen: wires the loop, the view, effects, coach and auto-pause to the app.
import { BOSS_BY_ID } from '../../data/bosses.js';
import { HERO_BY_ID } from '../../data/heroes.js';
import { createBattle } from '../../engine/state.js';
import { summarize } from '../../engine/result.js';
import { getAutoCastCommands } from '../../game/assist.js';
import { getCoachPrompt, getResponseSkills } from '../../game/coach.js';
import { getFailureAdvice } from '../../game/advice.js';
import { buildBattleConfig, validateParty } from '../../game/party.js';
import { applyBattleResult, isBossUnlocked } from '../../game/progression.js';
import { evaluateStars } from '../../game/stars.js';
import { h } from '../dom.js';
import { createBattleView } from '../battle/render.js';
import { playEvents } from '../battle/fx.js';
import { SUMMON_CARD_TEXT, showNoticeCard, showTutorial } from '../battle/tutorial.js';
import {
  COACH_SLOW_FACTOR, COACH_SLOW_MAX_MS, MAX_FRAME_MS, createBattleLoop,
} from '../battle/loop.js';
import { createStage } from '../battle/stage.js';
import { createBattleScene } from '../3d/battle-scene.js';
import { createBattleBgm } from '../audio/bgm.js';
import { getBossTarget, getFocus } from '../../engine/targeting.js';
import { createCueTracker } from '../battle/cues.js';
import { ULTIMATE_INDEX } from '../battle/impact-table.js';
import { prefersReducedMotion, resolveStrongFx } from '../fx-settings.js';
import { assistOptions } from '../view-models.js';

const TUTORIAL_BOSS_ID = 'stone-golem';
const BANNER_SECONDS = 2.5;
const RESULT_DELAY_MS = 800;
const BOUNCE_TEXT = '這場戰鬥現在不能開始';
const LEAVE_TEXT = '離開後這場戰鬥不算數,確定要離開嗎?';

// Re-validation failed: go back to the map. Done on the next task so the shell finishes its own navigate first.
function bounceToMap(app) {
  const timer = setTimeout(() => {
    app.toast(BOUNCE_TEXT);
    app.navigate('map');
  }, 0);
  return { el: h('section', { class: 'screen battle-screen' }), dispose: () => clearTimeout(timer) };
}

function canStart(save, boss, partyIds) {
  return Boolean(boss) && isBossUnlocked(save, boss.id) && validateParty(save, partyIds).ok;
}

function attachAutoPause(onPause) {
  const doc = globalThis.document;
  const onVisibility = () => { if (doc.hidden) onPause(); };
  const onOrientation = (e) => { if (e.matches) onPause(); };
  const mql = typeof globalThis.matchMedia === 'function' ? globalThis.matchMedia('(orientation: portrait)') : null;
  doc.addEventListener('visibilitychange', onVisibility);
  globalThis.addEventListener('blur', onPause);
  if (mql) (mql.addEventListener ? mql.addEventListener('change', onOrientation) : mql.addListener(onOrientation));
  return () => {
    doc.removeEventListener('visibilitychange', onVisibility);
    globalThis.removeEventListener('blur', onPause);
    if (mql) (mql.removeEventListener ? mql.removeEventListener('change', onOrientation) : mql.removeListener(onOrientation));
  };
}

function promptKey(prompt) {
  return prompt.kind === 'focus'
    ? `focus:${prompt.enemyId}:${prompt.need}`
    : `${prompt.heroId}:${prompt.skillIndex}:${prompt.need}`;
}

// Slows time while a coach prompt is waiting; the same prompt slows only once until its content changes.
function createCoachControl(setSlow) {
  let key = null;
  let consumed = false;
  let elapsed = 0;
  let slowed = false;
  const apply = (on) => {
    if (on === slowed) return;
    slowed = on;
    setSlow(on ? COACH_SLOW_FACTOR : 1);
  };
  return {
    update(prompt, frameMs) {
      const next = prompt ? promptKey(prompt) : null;
      if (next !== key) {
        key = next;
        consumed = false;
        elapsed = 0;
      } else if (key !== null && !consumed) {
        elapsed += frameMs;
        if (elapsed > COACH_SLOW_MAX_MS) consumed = true;
      }
      apply(key !== null && !consumed);
    },
    release() {
      consumed = true;
      apply(false);
    },
  };
}

function finishBattle(app, boss, state) {
  const result = summarize(state);
  const stars = evaluateStars(result, boss);
  const applied = applyBattleResult(app.state.save, boss, result, stars, app.now());
  app.updateSave(() => applied.save);
  const advice = result.outcome === 'win' ? null
    : getFailureAdvice(result, boss, result.partyIds.map((id) => HERO_BY_ID[id]));
  app.navigate('result', {
    bossId: boss.id, result, stars, summary: applied.summary, advice,
  });
}

function viewExtras(ctx) {
  const { ui, loop } = ctx;
  return {
    responseSkills: getResponseSkills(ui.state),
    coachPrompt: ui.prompt,
    paused: loop.isPaused(),
    speed: ui.speed,
    banner: ui.banner && ui.state.time < ui.banner.until ? ui.banner : null,
    queued: ui.queued,
    focusId: ui.pendingFocus ?? undefined,
    scene3d: ctx.scene3d,
  };
}

function pruneQueues(ui, state) {
  ui.queued = new Set([...ui.queued].filter((key) => {
    const [heroId, index] = key.split(':');
    const hero = state.heroes.find((x) => x.id === heroId);
    return hero.alive && hero.cooldowns[Number(index)] === 0;
  }));
  const focus = state.enemies.find((e) => e.id === ui.pendingFocus);
  if (!focus?.alive || state.focusId === ui.pendingFocus) ui.pendingFocus = null;
}

function makeInputHandlers(ctx, refresh) {
  const { ui } = ctx;
  return {
    onCast(heroId, skillIndex) {
      const hero = ui.state.heroes.find((x) => x.id === heroId);
      const key = `${heroId}:${skillIndex}`;
      if (ui.ended || !hero?.alive || hero.cooldowns[skillIndex] > 0 || ui.queued.has(key)) return;
      ui.queued = new Set([...ui.queued, key]);
      ctx.loop.queue({ type: 'cast', heroId, skillIndex });
      ctx.coach.release();
      if (skillIndex === ULTIMATE_INDEX) ctx.stage.announceUltimate(heroId);
      else ctx.app.audio.play('uiTap');
      refresh();
    },
    onFocus(enemyId) {
      if (ui.ended) return;
      ui.pendingFocus = enemyId;
      ctx.loop.queue({ type: 'focus', enemyId });
      refresh();
    },
    onSpeed(n) {
      ui.speed = n;
      ctx.loop.setSpeed(n);
      refresh();
    },
    togglePause() {
      if (ui.ended) return;
      if (ctx.loop.isPaused()) {
        ui.lastTick = null;
        ctx.loop.resume();
      } else {
        ctx.loop.pause();
        ctx.stage.halt();
      }
      refresh();
    },
    onLeave() {
      if (ui.ended) return;
      ctx.app.confirm(LEAVE_TEXT, () => ctx.app.navigate('map'));
    },
    autoPause() {
      if (ui.ended || ctx.loop.isPaused()) return;
      ctx.loop.pause();
      ctx.stage.halt();
      refresh();
    },
  };
}

// First summon on a boss the save has never attempted: pause once and explain tap-to-focus.
function maybeShowSummonCard(ctx, events) {
  const { ui, loop } = ctx;
  if (ui.summonCardShown || !ctx.firstAttempt || !events.some((e) => e.type === 'summon')) return;
  ui.summonCardShown = true;
  loop.pause();
  ctx.stage.halt();
  showNoticeCard(ctx.screenEl, SUMMON_CARD_TEXT, () => {
    ui.lastTick = null;
    loop.resume();
  });
}

function presentStage(ctx, state, events) {
  const { cast } = state.boss;
  // Always read: the tracker must remember cast targets even on a frame we do not play.
  const cues = ctx.tracker.read(events, state);
  // Paused (e.g. the summon notice card just opened): stay silent so no sound outlives halt(),
  // but keep the cues and play them on the next un-paused frame.
  if (ctx.loop.isPaused()) {
    ctx.pendingCues = [...ctx.pendingCues, ...cues];
    return;
  }
  const due = [...ctx.pendingCues, ...cues];
  ctx.pendingCues = [];
  ctx.stage.present(due, state);
  ctx.stage.setThreat(cast ? 1 - cast.remaining / cast.total : null);
}

function makeHandlers(ctx) {
  const { app, boss, ui, coachOn } = ctx;
  const refresh = () => {
    const extras = viewExtras(ctx);
    ctx.view.update(ui.state, extras);
    ctx.bgm?.setPaused(ctx.loop.isPaused() || ui.ended);
    const bossUnit = ui.state.enemies[0];
    if (bossUnit) ctx.bgm?.setIntense(bossUnit.hp / bossUnit.maxHp < 0.35 || Boolean(ui.state.boss.cast));
    if (ctx.scene3d?.active) {
      ctx.scene3d.setPaused(ctx.loop.isPaused());
      ctx.scene3d.syncState(ui.state, {
        focusId: extras.focusId ?? getFocus(ui.state).id,
        bossTargetId: getBossTarget(ui.state)?.id ?? null,
      });
    }
  };
  const frameElapsed = () => {
    const now = globalThis.performance.now();
    const ms = ui.lastTick === null ? 0 : Math.min(now - ui.lastTick, MAX_FRAME_MS);
    ui.lastTick = now;
    return ms;
  };
  return {
    refresh,
    onUpdate(state, events) {
      const frameMs = frameElapsed();
      ui.state = state;
      const used = events.filter((e) => e.type === 'abilityUsed').pop();
      if (used) ui.banner = { name: used.name, hint: used.hint, until: state.time + BANNER_SECONDS };
      maybeShowSummonCard(ctx, events);
      ui.prompt = coachOn ? getCoachPrompt(state) : null;
      ctx.coach.update(ui.prompt, frameMs);
      pruneQueues(ui, state);
      refresh();
      playEvents(ctx.view.el, events);
      if (ctx.scene3d?.active) ctx.scene3d.handleEvents(events);
      for (const ev of events) {
        if (ev.type === 'heal' && ev.amount > 0) app.audio.play('heal', { jitter: 0.06 });
        else if (ev.type === 'shield') app.audio.play('shield', { jitter: 0.05 });
        else if (ev.type === 'bossShieldBroken') app.audio.play('shatter');
      }
      try {
        presentStage(ctx, state, events);
      } catch {
        /* effects are cosmetic: never stall the battle */
      }
    },
    onEnd(state) {
      ui.ended = true;
      ctx.endTimer = setTimeout(() => finishBattle(app, boss, state), RESULT_DELAY_MS);
    },
    ...makeInputHandlers(ctx, refresh),
  };
}

function createContext(app, boss, params) {
  const { save } = app.state;
  const assist = assistOptions(save, boss.id);
  const inspireStacks = params.useInspire ? assist.inspireStacks : 0;
  const initial = createBattle(buildBattleConfig({
    save, bossId: boss.id, partyIds: params.partyIds, inspireStacks, seed: Math.floor(Date.now()),
  }));
  const ctx = {
    app, boss, save, endTimer: null, view: null, loop: null, screenEl: null, stage: null,
    strong: resolveStrongFx(save.settings.strongFx, prefersReducedMotion()),
    tracker: createCueTracker(),
    pendingCues: [],
    firstAttempt: (save.bosses[boss.id]?.attempts ?? 0) === 0,
    coachOn: Boolean(params.useCoach) && assist.offered,
    ui: {
      state: initial, banner: null, prompt: null, queued: new Set(), pendingFocus: null, speed: save.settings.speed, ended: false, lastTick: null,
      summonCardShown: false,
    },
  };
  ctx.coach = createCoachControl((factor) => ctx.loop.setSlowFactor(factor));
  return ctx;
}

export function render(app, params) {
  const boss = BOSS_BY_ID[params.bossId];
  if (!canStart(app.state.save, boss, params.partyIds)) return bounceToMap(app);
  const ctx = createContext(app, boss, params);
  const on = makeHandlers(ctx);
  ctx.view = createBattleView({
    onCast: on.onCast, onFocus: on.onFocus, onPause: on.togglePause, onSpeed: on.onSpeed, onLeave: on.onLeave,
  });
  ctx.loop = createBattleLoop({
    initialState: ctx.ui.state,
    getCommands: (state) => (ctx.save.settings.autoCast ? getAutoCastCommands(state) : []),
    onUpdate: on.onUpdate,
    onEnd: on.onEnd,
  });
  const el = h('section', { class: 'screen battle-screen' }, ctx.view.el);
  ctx.screenEl = el;
  ctx.scene3d = createBattleScene({
    container: el, bossId: boss.id, onFocus: on.onFocus, strong: ctx.strong,
  });
  if (ctx.scene3d.active) ctx.view.el.classList.add('is-3d');
  ctx.bgm = createBattleBgm({ audio: app.audio, chapter: boss.chapter });
  ctx.stage = createStage({
    viewEl: ctx.view.el, audio: app.audio, loop: ctx.loop, strong: ctx.strong, scene3d: ctx.scene3d,
  });
  ctx.loop.setSpeed(ctx.ui.speed);
  const detach = attachAutoPause(on.autoPause);
  on.refresh();

  if (boss.id === TUTORIAL_BOSS_ID && ctx.save.bosses[boss.id].attempts === 0) {
    showTutorial(el, () => { ctx.loop.start(); ctx.bgm.start(); });
  } else {
    ctx.loop.start();
    ctx.bgm.start();
  }
  return {
    el,
    dispose() {
      clearTimeout(ctx.endTimer);
      ctx.bgm?.dispose();
      ctx.loop.dispose();
      detach();
      ctx.stage.dispose();
      ctx.scene3d?.dispose();
      ctx.view.dispose();
    },
  };
}
