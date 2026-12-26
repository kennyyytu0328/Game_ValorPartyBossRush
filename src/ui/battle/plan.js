// cue → plan:決定每個 cue 要播的聲音、震動、停頓與畫面。純函式,不碰 DOM 與音訊。
import { t } from '../../i18n/index.js';
import { COMBO_BY_ID } from '../../data/combos.js';
import { BOSS_ID } from '../../engine/constants.js';
import { skillSound } from '../audio/hero-sounds.js';
import { ABILITY_FX, CUTIN_MS, HIT_STOP_MS, abilityFx, ultimateFx } from './impact-table.js';

export const blockedText = () => t('battle.fx.blocked');

// 全隊必殺打中:有自己的招式設定就用那一列,否則浪潮畫面;專屬音效、重震
const NUKE_FX = { visual: 'boss-wave', zone: 'heroes', sound: 'nukeCrash', shake: 'heavy' };

const VALOR_FX = { visual: 'valor-burst', zone: 'boss', sound: 'valorStrike', shake: 'heavy' };

const PULSE_SLOW_MS = 600;
const PULSE_SPEEDUP_MS = 350;
const PULSE_RATE_GAIN = 0.6;

const DEFAULT_PLAN = {
  sound: null, rate: 1, shake: 'none', holdMs: 0, flash: false,
  visual: null, soft: false, callout: null, sparks: [], shatter: false,
};

function buildVisual(fx, heroId, targetIds) {
  if (fx.visual === 'none') return null;
  const byZone = {
    self: [heroId],
    target: targetIds,
    boss: [BOSS_ID],
  };
  return { name: fx.visual, zone: fx.zone, unitIds: byZone[fx.zone] ?? [] };
}

function fxPlan(fx, heroId, targetIds, extra = {}) {
  return { sound: fx.sound, shake: fx.shake, visual: buildVisual(fx, heroId, targetIds), ...extra };
}

function rawPlan(cue, ctx) {
  switch (cue.kind) {
    case 'combo': {
      const combo = COMBO_BY_ID[cue.comboId];
      if (!combo) return {};
      return fxPlan(combo.fx, cue.heroIds?.[0] ?? null, cue.hitIds, { holdMs: HIT_STOP_MS });
    }
    case 'ultimate':
      return fxPlan(ultimateFx(ctx.heroDef(cue.heroId)), cue.heroId, cue.hitIds);
    case 'skill': {
      const variant = cue.variant ? ctx.heroDef(cue.heroId)?.variant : null;
      return { sound: skillSound(variant?.id ?? cue.heroId) };
    }
    case 'landing':
      return landingPlan(cue, ctx);
    case 'valorStrike':
      return fxPlan(VALOR_FX, null, [BOSS_ID], { holdMs: HIT_STOP_MS, flash: true });
    case 'nukeWarning':
      return { sound: 'nukeWarning', shake: 'light' };
    case 'plagueSpread':
      return { sound: 'plagueSpread', callout: cue.line ? t('battle.plagueSpread') : null };
    case 'interrupted':
      return { sound: 'bossInterrupt', shatter: true };
    case 'instant':
      return fxPlan(abilityFx(ctx.abilityDef(cue.abilityId)), null, []);
    case 'hit':
      return { sound: cue.crit ? 'hitCrit' : 'hit' };
    case 'hurt':
      return { sound: 'hurt' };
    default:
      return {};
  }
}

function landingPlan(cue, ctx) {
  if (cue.damaging && cue.outcome === 'mitigated') {
    return { sound: 'bossBlock', shake: 'light', callout: blockedText(), sparks: cue.targetIds };
  }
  const def = ctx.abilityDef(cue.abilityId);
  const fx = def?.nuke ? (ABILITY_FX[def.id] ?? NUKE_FX) : abilityFx(def);
  if (cue.damaging) {
    return fxPlan(fx, null, cue.targetIds, { holdMs: HIT_STOP_MS, flash: true });
  }
  return fxPlan(fx, null, cue.targetIds);
}

export function planCue(cue, ctx) {
  const plan = { ...DEFAULT_PLAN, ...rawPlan(cue, ctx) };
  if (ctx.strong) return plan;
  return { ...plan, shake: 'none', holdMs: 0, flash: false, soft: plan.visual !== null };
}

export function planUltimateTap({ strong, paused, cutInActive }) {
  const banner = Boolean(strong) && !paused && !cutInActive;
  return banner
    ? { banner, holdMs: CUTIN_MS, sound: 'ultCharge' }
    : { banner, holdMs: 0, sound: null };
}

export function windupPulse(progress) {
  const p = Math.min(1, Math.max(0, progress));
  return { gapMs: PULSE_SLOW_MS - PULSE_SPEEDUP_MS * p, rate: 1 + PULSE_RATE_GAIN * p };
}
