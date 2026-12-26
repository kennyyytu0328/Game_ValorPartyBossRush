// Stage: carries out effect plans on the battle view (banner, shake, flash, visuals, sounds, freeze).
// All decisions live in plan.js; this file only touches the DOM, the audio and the loop.
import { COMBO_BY_ID } from '../../data/combos.js';
import { HERO_BY_ID } from '../../data/heroes.js';
import { h } from '../dom.js';
import { layerOf } from './fx.js';
import { playVisual } from './impact.js';
import { CUTIN_MS, SHAKES, ULTIMATE_INDEX } from './impact-table.js';
import { planCue, planUltimateTap, windupPulse } from './plan.js';
import { showComboCutIn, showCutIn } from './cutin.js';

const COMBO_CUTIN_MS = 720;

const FLASH_MS = 300;
const CALLOUT_MS = 800;
const BLOCK_MS = 300;
const SHATTER_MS = 450;
const SHARD_COUNT = 6;
const VIGNETTE_BASE = 0.25;
const VIGNETTE_RANGE = 0.6;
const OPACITY_STEPS = 100;
const PHASE_BANNER_MS = 3200;
// The transform (5-3) and the rage (6-3) land with a heavy shake and a roar.
const PHASE_SHAKE = 'heavy';
const PHASE_SOUND = 'bossRoar';
// Screen-shake pixels to 3D camera shake units.
const SCENE_SHAKE_PER_PX = 0.032;

const zoneOf = (viewEl, name) => viewEl.querySelector(`[data-fx="${name}"]`);

export function createStage({ viewEl, audio, loop, strong, scene3d = null, now = () => globalThis.performance.now() }) {
  const timers = new Set();
  let banner = null;
  let cutInActive = false;
  let cutInTimer = null;
  let shake = null;
  let lastPulse = null;
  let vignette = null;
  let vignetteOpacity = 0;

  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };
  const cancel = (id) => {
    clearTimeout(id);
    timers.delete(id);
  };
  // Adds a transient node to a layer and removes it after ms; a missing layer is skipped.
  const flashNode = (layer, node, ms) => {
    if (!layer) return;
    layer.append(node);
    later(() => node.remove(), ms);
  };

  function setup() {
    if (!strong) {
      viewEl.classList.add('fx-soft');
      return;
    }
    const arena = zoneOf(viewEl, 'arena');
    if (!arena) return;
    vignette = h('div', { class: 'fx-vignette' }, h('div', { class: 'fx-vignette-pulse' }));
    vignette.style.opacity = '0';
    arena.append(vignette);
  }

  function clearShake() {
    if (!shake) return;
    cancel(shake.timer);
    shake.arena.classList.remove(shake.cls);
    shake = null;
  }

  function startShake(name) {
    const def = SHAKES[name];
    const arena = viewEl.querySelector('.b-arena');
    if (!def || !arena) return;
    if (shake && def.rank <= shake.rank) return;
    clearShake();
    void arena.offsetWidth; // let the browser see the class removed, so the animation restarts
    const cls = `shake-${name}`;
    arena.classList.add(cls);
    shake = {
      arena, cls, rank: def.rank, timer: later(() => clearShake(), def.ms),
    };
  }

  function playVisualPlan(visual) {
    if (visual.zone === 'heroes' || visual.zone === 'enemies') {
      playVisual(zoneOf(viewEl, visual.zone), visual.name);
      return;
    }
    for (const id of visual.unitIds) playVisual(layerOf(viewEl, id), visual.name);
  }

  function showShards() {
    const shards = h('div', { class: 'fx-shards' });
    for (let i = 0; i < SHARD_COUNT; i += 1) {
      const shard = h('div', { class: 'fx-shard' });
      shard.style.setProperty('--i', String(i));
      shards.append(shard);
    }
    flashNode(zoneOf(viewEl, 'cast'), shards, SHATTER_MS);
  }

  const JITTER_SOUNDS = new Set(['hit', 'hitCrit', 'hurt']);

  function execute(plan, cue) {
    if (plan.sound) {
      const jitter = JITTER_SOUNDS.has(plan.sound) ? 0.09 : 0;
      audio.play(plan.sound, { rate: plan.rate, jitter });
    }
    if (plan.shake !== 'none') {
      startShake(plan.shake);
      const def = SHAKES[plan.shake];
      if (def) scene3d?.shake(def.px * SCENE_SHAKE_PER_PX, def.ms);
    }
    if (plan.holdMs > 0) loop.hold(plan.holdMs);
    if (plan.flash) flashNode(zoneOf(viewEl, 'arena'), h('div', { class: 'fx-flash-red' }), FLASH_MS);
    if (plan.visual) {
      playVisualPlan(plan.visual);
      scene3d?.playVisual(plan.visual.name, {
        targetId: plan.visual.unitIds?.[0] ?? cue?.targetIds?.[0],
        casterId: cue?.heroId,
      });
    }
    if (plan.callout) {
      flashNode(zoneOf(viewEl, 'heroes'), h('div', { class: 'fx-callout', text: plan.callout }), CALLOUT_MS);
    }
    for (const id of plan.sparks) {
      flashNode(layerOf(viewEl, id), h('div', { class: 'fx-block' }), BLOCK_MS);
      scene3d?.playBlock(id);
    }
    if (plan.shatter) {
      showShards();
      scene3d?.playInterrupt();
    }
  }

  const isPlayable = (cue, state) => {
    if (cue.abilityId && !state.boss.def.abilities.some((a) => a.id === cue.abilityId)) return false;
    if (cue.kind === 'combo') return Boolean(COMBO_BY_ID[cue.comboId]);
    return !['skill', 'ultimate'].includes(cue.kind) || Boolean(HERO_BY_ID[cue.heroId]);
  };

  // The boss transformed: change the 3D scene's look and show its hint. Not tied to formations or pause.
  function announcePhase(cue) {
    scene3d?.setPhase(cue.phase);
    startShake(PHASE_SHAKE);
    scene3d?.shake?.(SHAKES[PHASE_SHAKE].px * SCENE_SHAKE_PER_PX, SHAKES[PHASE_SHAKE].ms);
    audio.play(PHASE_SOUND, { rate: 1, jitter: 0 });
    if (!cue.hint) return;
    const banner = h('div', { class: 'phase-banner', attrs: { role: 'status' } }, h('span', { class: 'phase-banner-text', text: cue.hint }));
    flashNode(zoneOf(viewEl, 'arena'), banner, PHASE_BANNER_MS);
  }

  function present(cues, state) {
    const ctx = {
      strong,
      heroDef: (id) => HERO_BY_ID[id],
      abilityDef: (id) => state.boss.def.abilities.find((a) => a.id === id),
    };
    for (const cue of cues) {
      if (cue.kind === 'phase') {
        announcePhase(cue);
        continue;
      }
      if (!isPlayable(cue, state)) continue;
      if (cue.kind === 'combo') announceCombo(cue.comboId);
      execute(planCue(cue, ctx), cue);
    }
  }

  function announceCombo(comboId) {
    const combo = COMBO_BY_ID[comboId];
    if (!combo || loop.isPaused()) return;
    if (banner) banner.remove();
    if (cutInTimer !== null) cancel(cutInTimer);
    if (strong) {
      banner = showComboCutIn(zoneOf(viewEl, 'arena'), {
        heroIds: combo.heroes, comboName: combo.name, colors: combo.colors, ms: COMBO_CUTIN_MS,
      });
    }
    for (const id of combo.heroes) scene3d?.pulseUltimate(id);
    cutInActive = true;
    cutInTimer = later(() => {
      cutInActive = false;
      cutInTimer = null;
    }, COMBO_CUTIN_MS);
  }

  function announceUltimate(heroId) {
    const hero = HERO_BY_ID[heroId];
    const plan = planUltimateTap({ strong, paused: loop.isPaused(), cutInActive });
    if (!hero || !plan.banner) return;
    banner = showCutIn(zoneOf(viewEl, 'arena'), {
      heroId, skillName: hero.skills[ULTIMATE_INDEX].name, role: hero.role, ms: CUTIN_MS,
    });
    scene3d?.pulseUltimate(heroId);
    loop.hold(plan.holdMs);
    audio.play(plan.sound);
    cutInActive = true;
    cutInTimer = later(() => {
      cutInActive = false;
      cutInTimer = null;
    }, CUTIN_MS);
  }

  function writeVignette(value) {
    if (!vignette || value === vignetteOpacity) return;
    vignetteOpacity = value;
    vignette.style.opacity = String(value);
  }

  function setThreat(progress) {
    scene3d?.setThreat(progress);
    if (progress === null) {
      lastPulse = null;
      writeVignette(0);
      return;
    }
    if (strong) {
      writeVignette(Math.round((VIGNETTE_BASE + VIGNETTE_RANGE * progress) * OPACITY_STEPS) / OPACITY_STEPS);
    }
    const { gapMs, rate } = windupPulse(progress);
    const t = now();
    if (lastPulse === null || t - lastPulse >= gapMs) {
      lastPulse = t;
      audio.play('windup', { rate });
    }
  }

  function halt() {
    if (banner) banner.remove();
    banner = null;
    if (cutInTimer !== null) cancel(cutInTimer);
    cutInTimer = null;
    cutInActive = false;
    lastPulse = null;
    audio.stopAll();
  }

  function dispose() {
    halt();
    for (const id of timers) clearTimeout(id);
    timers.clear();
  }

  setup();
  return {
    announceUltimate, present, setThreat, halt, dispose,
  };
}
