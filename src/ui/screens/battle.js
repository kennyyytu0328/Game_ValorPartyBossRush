// Battle screen: wires the loop, the view, effects, coach and auto-pause to the app.
import { t } from '../../i18n/index.js';
import { COMBO_BY_ID } from '../../data/combos.js';
import { HERO_BY_ID } from '../../data/heroes.js';
import { createBattle } from '../../engine/state.js';
import { canCastCombo } from '../../engine/skills.js';
import { isSealed } from '../../engine/statuses.js';
import { summarize } from '../../engine/result.js';
import { getAutoCastCommands } from '../../game/assist.js';
import { getCoopAiCommands } from '../../net/coop-ai.js';
import {
  PING_DEFS, canPlayerControlHero, comboControlForPlayer, hydrateState, serializeState,
} from '../../net/protocol.js';
import { getCoachPrompt, getCoolingResponseSkills, getResponseSkills } from '../../game/coach.js';
import { getFailureAdvice } from '../../game/advice.js';
import { buildBattleConfig, validateParty } from '../../game/party.js';
import { applyBattleResult, formationsUnlocked, isBossUnlocked } from '../../game/progression.js';
import { evaluateStars } from '../../game/stars.js';
import { h } from '../dom.js';
import { createBattleView } from '../battle/render.js';
import { valorButtonCommand } from '../battle/valor-hud.js';
import { playEvents } from '../battle/fx.js';
import { maybeShowFormationPrompt, syncGuestWaitCard } from '../battle/formation-prompt.js';
import { summonCardText, showNoticeCard, showTutorial } from '../battle/tutorial.js';
import {
  COACH_SLOW_FACTOR, COACH_SLOW_MAX_MS, MAX_FRAME_MS, createBattleLoop,
} from '../battle/loop.js';
import { createStage } from '../battle/stage.js';
import { createBattleScene } from '../3d/battle-scene.js';
import { displayedBossTarget, getFocus } from '../../engine/targeting.js';
import { createCueTracker } from '../battle/cues.js';
import { ULTIMATE_INDEX } from '../battle/impact-table.js';
import { prefersReducedMotion, resolveStrongFx } from '../fx-settings.js';
import { assistOptions } from '../view-models.js';
import { defDifficulty } from '../../game/difficulty.js';
import { battleSetup, isFirstAttempt } from './battle-setup.js';

const TUTORIAL_BOSS_ID = 'stone-golem';
const BANNER_SECONDS = 2.5;
const RESULT_DELAY_MS = 800;

// Re-validation failed: go back to the map. Done on the next task so the shell finishes its own navigate first.
function bounceToMap(app) {
  const timer = setTimeout(() => {
    app.toast(t('battle.bounce'));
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


// The defs the battle actually ran with (a chosen variant included), so advice names skills the player had.
function usedDefs(partyIds, state) {
  return partyIds.map((id) => state.heroes.find((h) => h.id === id)?.def ?? HERO_BY_ID[id]);
}

function finishBattle(app, boss, state, coopMode = null) {
  const difficulty = defDifficulty(boss);
  const result = summarize(state);
  const stars = evaluateStars(result, boss);
  let summary = null;
  if (app.state.save && app.state.slot !== null) {
    const applied = applyBattleResult(app.state.save, boss, result, stars, app.now(), difficulty);
    app.updateSave(() => applied.save);
    summary = applied.summary;
  }
  if (coopMode === 'host') {
    app.coop.hostSendBattleEnd({ snap: serializeState(state), result, stars, bossId: boss.id, difficulty });
  }
  const advice = result.outcome === 'win' ? null
    : getFailureAdvice(result, boss, usedDefs(result.partyIds, state), {
      formationsUnlocked: formationsUnlocked(app.state.save), formationId: state.formationId,
    });
  app.navigate('result', {
    bossId: boss.id, difficulty, result, stars, summary, advice, coopMode,
  });
}

function buildCoopInfo(app, coopMode) {
  if (!coopMode || !app.coop) return null;
  const st = app.coop.getState();
  if (!st.room) return null;
  return {
    isHost: coopMode === 'host',
    myId: st.myId,
    assignments: st.room.assignments,
    players: st.room.players,
    pings: PING_DEFS,
    onPing: (pingId) => app.coop.sendPing(pingId),
  };
}

function viewExtras(ctx) {
  const { ui, loop } = ctx;
  return {
    responseSkills: getResponseSkills(ui.state),
    coolingResponseSkills: getCoolingResponseSkills(ui.state),
    coachPrompt: ui.prompt,
    paused: loop.isPaused(),
    speed: ui.speed,
    banner: ui.banner && ui.state.time < ui.banner.until ? ui.banner : null,
    queued: ui.queued,
    focusId: ui.pendingFocus ?? undefined,
    scene3d: ctx.scene3d,
    coopInfo: buildCoopInfo(ctx.app, ctx.coopMode),
  };
}

function pruneQueues(ui, state) {
  ui.queued = new Set([...ui.queued].filter((key) => {
    const [heroId, index] = key.split(':');
    const hero = state.heroes.find((x) => x.id === heroId);
    return hero.alive && !isSealed(hero) && hero.cooldowns[Number(index)] === 0;
  }));
  const focus = state.enemies.find((e) => e.id === ui.pendingFocus);
  if (!focus?.alive || state.focusId === ui.pendingFocus) ui.pendingFocus = null;
}

function isSealedCast(state, cmd) {
  if (cmd.type !== 'cast') return false;
  const hero = state.heroes.find((x) => x.id === cmd.heroId);
  return !hero || isSealed(hero);
}

function makeInputHandlers(ctx, refresh) {
  const { ui } = ctx;
  return {
    onCast(heroId, skillIndex) {
      const hero = ui.state.heroes.find((x) => x.id === heroId);
      const key = `${heroId}:${skillIndex}`;
      if (ui.ended || !hero?.alive || isSealed(hero) || hero.cooldowns[skillIndex] > 0 || ui.queued.has(key)) return;
      if (ctx.coopMode) {
        const st = ctx.app.coop.getState();
        if (!canPlayerControlHero(st.room?.assignments, st.myId, heroId, ctx.coopMode === 'host')) return;
      }
      ui.queued = new Set([...ui.queued, key]);
      ctx.loop.queue({ type: 'cast', heroId, skillIndex });
      ctx.coach.release();
      if (skillIndex === ULTIMATE_INDEX) ctx.stage.announceUltimate(heroId);
      else ctx.app.audio.play('uiTap');
      refresh();
    },
    onCombo(comboId) {
      const combo = COMBO_BY_ID[comboId];
      if (ui.ended || !combo || !canCastCombo(ui.state, comboId)) return;
      if (ctx.coopMode && ctx.app.coop) {
        const st = ctx.app.coop.getState();
        const isHost = ctx.coopMode === 'host';
        const { controllableHeroes, needsPartner } = comboControlForPlayer(
          combo, st.room?.assignments, st.myId, isHost,
        );
        if (controllableHeroes.length === 0) return;
        if (needsPartner) {
          const prep = ui.state.comboPrep;
          if (prep?.comboId === comboId) {
            if (prep.playerId === st.myId) {
              ctx.loop.queue({ type: 'comboCancel', comboId });
              ctx.app.audio.play('uiTap');
            } else {
              ctx.loop.queue({ type: 'combo', comboId });
              ctx.coach.release();
            }
          } else {
            ctx.loop.queue({ type: 'comboPrep', comboId, heroId: controllableHeroes[0], playerId: st.myId });
            ctx.app.audio.play('comboReady');
          }
          refresh();
          return;
        }
      }
      ctx.loop.queue({ type: 'combo', comboId });
      ctx.coach.release();
      refresh();
    },
    onValor() {
      if (ui.ended) return;
      const st = ctx.coopMode && ctx.app.coop ? ctx.app.coop.getState() : null;
      const cmd = valorButtonCommand(ui.state, st?.myId);
      if (!cmd) return;
      ctx.loop.queue(cmd);
      ctx.app.audio.play('uiTap');
      refresh();
    },
    onFocus(enemyId) {
      if (ui.ended) return;
      ui.pendingFocus = enemyId;
      ctx.loop.queue({ type: 'focus', enemyId });
      refresh();
    },
    onSpeed(n) {
      if (ctx.coopMode === 'guest') return;
      ui.speed = n;
      ctx.loop.setSpeed(n);
      if (ctx.coopMode === 'host') ctx.app.coop.hostSendControl({ paused: ctx.loop.isPaused(), speed: ui.speed });
      refresh();
    },
    togglePause() {
      if (ui.ended || ctx.coopMode === 'guest' || ui.formationModal) return;
      if (ctx.loop.isPaused()) {
        ui.lastTick = null;
        ctx.loop.resume();
      } else {
        ctx.loop.pause();
        ctx.stage.halt();
      }
      if (ctx.coopMode === 'host') ctx.app.coop.hostSendControl({ paused: ctx.loop.isPaused(), speed: ui.speed });
      refresh();
    },
    onLeave() {
      if (ui.ended) return;
      if (ctx.coopMode === 'host') {
        ctx.app.confirm(t('battle.hostLeaveConfirm'), () => {
          ctx.app.coop.hostReturnToLobby();
          ctx.app.navigate('coop');
        });
        return;
      }
      if (ctx.coopMode === 'guest') {
        ctx.app.confirm(t('battle.guestLeaveConfirm'), () => {
          ctx.app.coop.leave();
          ctx.app.navigate('coop');
        });
        return;
      }
      ctx.app.confirm(t('battle.leaveConfirm'), () => ctx.app.navigate('map'));
    },
    autoPause() {
      if (ui.ended || ctx.coopMode || ctx.loop.isPaused()) return;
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
  ui.noticeOpen = true;
  showNoticeCard(ctx.screenEl, summonCardText(), () => {
    ui.noticeOpen = false;
    ui.lastTick = null;
    // the formation prompt can open in the same frame; it resumes the loop itself
    if (!ui.formationModal) loop.resume();
  });
}

function presentStage(ctx, state, events) {
  const { cast } = state.boss;
  // Always read: the tracker must remember cast targets even on a frame we do not play.
  const all = ctx.tracker.read(events, state);
  // The transform banner and the scene change show right away, even while the formation prompt has the loop paused.
  const cues = all.filter((c) => c.kind !== 'phase');
  const phaseCues = all.filter((c) => c.kind === 'phase');
  if (phaseCues.length > 0) ctx.stage.present(phaseCues, state);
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

const INTENSE_HP_RATIO = 0.35;

// 戰鬥音樂跟著畫面狀態:暫停或結束時停,魔王血少、施法或變身(暴怒)後變緊張
export function syncBattleMusic(music, { paused, ended, state }) {
  music.setPaused(paused || ended);
  const bossUnit = state.enemies[0];
  if (!bossUnit) return;
  const transformed = (state.boss.phase ?? 1) >= 2;
  music.setIntense(transformed || bossUnit.hp / bossUnit.maxHp < INTENSE_HP_RATIO || Boolean(state.boss.cast));
}

function makeHandlers(ctx) {
  const { app, boss, ui, coachOn } = ctx;
  const refresh = () => {
    const extras = viewExtras(ctx);
    ctx.view.update(ui.state, extras);
    syncBattleMusic(app.music, { paused: ctx.loop.isPaused(), ended: ui.ended, state: ui.state });
    if (ctx.scene3d?.active) {
      ctx.scene3d.setPaused(ctx.loop.isPaused());
      ctx.scene3d.syncState(ui.state, {
        focusId: extras.focusId ?? getFocus(ui.state).id,
        bossTargetId: displayedBossTarget(ui.state)?.id ?? null,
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
      if (used) ui.banner = { abilityId: used.abilityId, until: state.time + BANNER_SECONDS };
      maybeShowSummonCard(ctx, events);
      maybeShowFormationPrompt(ctx, events, refresh);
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
        else if (ev.type === 'comboReady') {
          const myId = ctx.coopMode && app.coop ? app.coop.getState().myId : null;
          if (!myId || ev.playerId !== myId) app.audio.play('comboReady');
        }
      }
      try {
        presentStage(ctx, state, events);
      } catch {
        /* effects are cosmetic: never stall the battle */
      }
      if (ctx.coopMode === 'host') {
        app.coop.hostSendTick(serializeState(state), events, {
          paused: ctx.loop.isPaused(),
          speed: ui.speed,
        });
      }
    },
    onEnd(state) {
      ui.ended = true;
      ctx.endTimer = setTimeout(() => finishBattle(app, boss, state, ctx.coopMode), RESULT_DELAY_MS);
    },
    ...makeInputHandlers(ctx, refresh),
  };
}

function createRemoteLoop(app, getPaused) {
  return {
    start() {},
    pause() {},
    resume() {},
    setSpeed() {},
    setSlowFactor() {},
    hold() {},
    isHolding: () => false,
    isPaused: () => getPaused(),
    queue(cmd) { app.coop.sendBattleCmd(cmd); },
    dispose() {},
  };
}

// 記住這次選的陣形(只記房主/單人;房客的存檔不變)
function rememberFormation(app, formationId) {
  const save = app.state.save;
  if (!save || app.state.slot === null || save.lastFormation === formationId) return;
  app.updateSave((current) => ({ ...current, lastFormation: formationId }));
}

// With two or more human players a Valor Strike needs a prep from one and a confirm from another
export function withValorConfirm(config, humanCount) {
  return { ...config, valor: { ...config.valor, needsConfirm: humanCount >= 2 } };
}

function createContext(app, boss, difficulty, params) {
  const coopMode = params.coopMode ?? null;
  const save = app.state.save;
  const assist = save ? assistOptions(save, boss.id, difficulty) : { offered: false, inspireStacks: 0 };
  const inspireStacks = !coopMode && params.useInspire ? assist.inspireStacks : 0;
  const initial = coopMode === 'guest'
    ? hydrateState(params.initialSnap)
    : createBattle(withValorConfirm(buildBattleConfig({
      save, bossId: boss.id, partyIds: params.partyIds, inspireStacks, seed: Math.floor(Date.now()), formationId: params.formationId, difficulty,
    }), coopMode === 'host' ? app.coop.getState().room?.players?.length ?? 1 : 1));
  if (coopMode !== 'guest') rememberFormation(app, initial.formationId);
  const ctx = {
    app, boss, save, coopMode, endTimer: null, view: null, loop: null, screenEl: null, stage: null,
    strong: resolveStrongFx(save?.settings?.strongFx ?? 'auto', prefersReducedMotion()),
    tracker: createCueTracker(),
    pendingCues: [],
    firstAttempt: !coopMode && isFirstAttempt(save, boss.id, difficulty),
    coachOn: !coopMode && Boolean(params.useCoach) && assist.offered,
    ui: {
      state: initial, banner: null, prompt: null, queued: new Set(), pendingFocus: null,
      speed: coopMode === 'guest' ? (params.initialSpeed ?? 1) : (save?.settings?.speed ?? 1),
      ended: false, lastTick: null, summonCardShown: false, noticeOpen: false, formationModal: null, formationPromptShown: false,
    },
  };
  ctx.coach = createCoachControl((factor) => ctx.loop.setSlowFactor(factor));
  return ctx;
}

export function makeHostCommandProvider(ctx) {
  return (state) => {
    const st = ctx.app.coop.getState();
    const assignments = st.room?.assignments ?? {};
    const aiHeroIds = state.heroes.filter((h) => !assignments[h.id]).map((h) => h.id);
    const humanIds = ctx.app.coop.getBattleHumanIds();
    const cmds = getCoopAiCommands(state, aiHeroIds, { humanCount: humanIds.length, humanIds });
    if (ctx.save?.settings?.autoCast) {
      const hostOwned = new Set(state.heroes.filter((h) => assignments[h.id] === st.myId).map((h) => h.id));
      for (const c of getAutoCastCommands(state)) {
        if (hostOwned.has(c.heroId)) cmds.push(c);
      }
    }
    return cmds;
  };
}

function createLoopFor(app, ctx, on, remote) {
  if (ctx.coopMode === 'guest') return createRemoteLoop(app, () => remote.paused);
  return createBattleLoop({
    initialState: ctx.ui.state,
    getCommands: ctx.coopMode === 'host'
      ? makeHostCommandProvider(ctx)
      : (state) => (ctx.save.settings.autoCast ? getAutoCastCommands(state) : []),
    onUpdate: on.onUpdate,
    onEnd: on.onEnd,
  });
}

function mountStage(app, ctx, boss, on) {
  const el = h('section', { class: 'screen battle-screen', attrs: { 'data-chapter': boss.chapter } }, ctx.view.el);
  ctx.screenEl = el;
  ctx.scene3d = createBattleScene({
    container: el, bossId: boss.id, onFocus: on.onFocus, strong: ctx.strong,
  });
  if (ctx.scene3d.active) ctx.view.el.classList.add('is-3d');
  ctx.stage = createStage({
    viewEl: ctx.view.el, audio: app.audio, loop: ctx.loop, strong: ctx.strong, scene3d: ctx.scene3d,
  });
  ctx.loop.setSpeed(ctx.ui.speed);
  return el;
}

function onHostCoopEvent(ctx, on, ev) {
  if (ev.type === 'remoteCmd' && ev.cmd) {
    if (isSealedCast(ctx.ui.state, ev.cmd)) return;
    ctx.loop.queue(ev.cmd);
    if (ev.cmd.type === 'cast' && ev.cmd.skillIndex === ULTIMATE_INDEX) {
      ctx.stage.announceUltimate(ev.cmd.heroId);
    }
  } else if (ev.type === 'roomUpdate') {
    on.refresh();
  }
}

function guestBattleEnd(app, ctx, boss, ev) {
  ctx.ui.ended = true;
  ctx.endTimer = setTimeout(() => {
    app.navigate('result', {
      bossId: ev.bossId ?? boss.id,
      difficulty: ev.difficulty ?? defDifficulty(boss),
      result: ev.result,
      stars: ev.stars,
      summary: null,
      advice: null,
      coopMode: 'guest',
    });
  }, RESULT_DELAY_MS);
}

function onGuestCoopEvent(app, ctx, on, remote, ev) {
  const boss = ctx.boss;
  if (ev.type === 'battleTick' && ev.snap) {
    remote.paused = ev.paused;
    ctx.ui.speed = ev.speed;
    const nextState = hydrateState(ev.snap);
    if (nextState) on.onUpdate(nextState, ev.events);
    syncGuestWaitCard(ctx, { paused: ev.paused, events: ev.events });
    return;
  }
  if (ev.type === 'battleControl') {
    remote.paused = ev.paused;
    ctx.ui.speed = ev.speed;
    syncGuestWaitCard(ctx, { paused: ev.paused });
    on.refresh();
    return;
  }
  if (!['battleEnd', 'returnToLobby', 'disconnected'].includes(ev.type)) return;
  syncGuestWaitCard(ctx, { close: true });
  if (ev.type === 'battleEnd') guestBattleEnd(app, ctx, boss, ev);
  else {
    if (ev.type === 'disconnected') app.toast(t(ev.key, ev.params));
    app.navigate('coop');
  }
}

function subscribeCoop(app, ctx, on, remote) {
  if (!ctx.coopMode || !app.coop) return null;
  return app.coop.subscribe((ev) => {
    if (ev.type === 'ping') {
      if (!PING_DEFS.some((x) => x.id === ev.pingId)) return;
      app.toast(t('battle.ping', { from: ev.from, label: t(`coop.ping.${ev.pingId}`) }));
      return;
    }
    if (ev.type === 'notice') {
      app.toast(t(ev.key, ev.params));
      on.refresh();
      return;
    }
    if (ctx.coopMode === 'host') onHostCoopEvent(ctx, on, ev);
    else onGuestCoopEvent(app, ctx, on, remote, ev);
  });
}

function startBattle(app, ctx, boss, el) {
  const startMusic = () => app.music.enterBattle(boss.chapter);
  if (ctx.coopMode === 'host') {
    app.coop.hostStartBattle(serializeState(ctx.ui.state), ctx.ui.speed);
    ctx.loop.start();
    startMusic();
  } else if (ctx.coopMode === 'guest') {
    startMusic();
  } else if (boss.id === TUTORIAL_BOSS_ID && ctx.save.bosses[boss.id].attempts === 0) {
    showTutorial(el, () => { ctx.loop.start(); startMusic(); });
  } else {
    ctx.loop.start();
    startMusic();
  }
}

export function render(app, params) {
  const coopMode = params.coopMode ?? null;
  const { boss, difficulty } = battleSetup(app.state.save, params);
  if (coopMode === 'guest') {
    if (!boss || !params.initialSnap) return bounceToMap(app);
  } else if (!canStart(app.state.save, boss, params.partyIds)) {
    return bounceToMap(app);
  }
  const ctx = createContext(app, boss, difficulty, params);
  if (!ctx.ui.state) return bounceToMap(app);
  const on = makeHandlers(ctx);
  ctx.view = createBattleView({
    onCast: on.onCast, onCombo: on.onCombo, onValor: on.onValor, onFocus: on.onFocus, onPause: on.togglePause, onSpeed: on.onSpeed, onLeave: on.onLeave,
  });
  const remote = { paused: false };
  ctx.loop = createLoopFor(app, ctx, on, remote);
  const el = mountStage(app, ctx, boss, on);
  const detach = attachAutoPause(on.autoPause);
  const unsubCoop = subscribeCoop(app, ctx, on, remote);
  on.refresh();
  startBattle(app, ctx, boss, el);
  return {
    el,
    dispose() {
      unsubCoop?.();
      clearTimeout(ctx.endTimer);
      ctx.loop.dispose();
      detach();
      ctx.stage.dispose();
      ctx.scene3d?.dispose();
      ctx.view.dispose();
    },
  };
}
