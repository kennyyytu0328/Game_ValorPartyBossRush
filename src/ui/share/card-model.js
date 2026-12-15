// Pure data for the share card: who won, how fast, and who did the damage. No DOM, no canvas.
import { t } from '../../i18n/index.js';
import { HERO_BY_ID } from '../../data/heroes.js';
import { buildBattleReport } from '../../engine/result.js';
import { DIFFICULTY_HARD } from '../../data/hard.js';

// The public address; local dev and the single-file build have addresses nobody else can open.
export const GAME_URL = 'https://kennyyytu0328.github.io/Game_ValorPartyBossRush/';

const SECONDS_PER_MINUTE = 60;

export function formatClock(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(total / SECONDS_PER_MINUTE);
  const secs = String(total % SECONDS_PER_MINUTE).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function starGlyphs(stars) {
  return [0, 1, 2].map((i) => (stars?.[i] ? '★' : '☆')).join('');
}

// Same fallback as the result screen: a co-op guest may get the raw log without a built report.
function reportFor(result) {
  return result?.report
    ?? (result?.partyIds
      ? buildBattleReport(result.partyIds, result.duration, result.log?.heroStats, null, result.log?.comboUses)
      : null);
}

function heroRows(report) {
  return [...(report?.heroes ?? [])]
    .sort((a, b) => b.damage - a.damage)
    .map((row) => ({
      heroId: row.heroId,
      name: HERO_BY_ID[row.heroId]?.name ?? row.heroId,
      role: HERO_BY_ID[row.heroId]?.role ?? null,
      share: Number.isFinite(row.damageShare) ? row.damageShare : 0,
      isMvp: row.heroId === report.mvpId,
    }));
}

export function buildShareCardModel({ boss, result, stars, coopMode, difficulty }) {
  const report = reportFor(result);
  return {
    bossId: boss.id,
    bossName: boss.name,
    stage: boss.stage,
    clock: formatClock(report?.duration ?? result?.duration),
    starText: starGlyphs(stars),
    coop: Boolean(coopMode),
    hard: difficulty === DIFFICULTY_HARD,
    mvpId: report?.mvpId ?? null,
    heroes: heroRows(report),
  };
}

export function shareText(model) {
  return t(model.hard ? 'share.text.hard' : 'share.text', { clock: model.clock, boss: model.bossName, stars: model.starText });
}

// Every fixed line of the card, resolved in the language active at draw time.
export function cardStrings(model) {
  return {
    brand: t('card.brand'),
    brandSub: t('card.brandSub'),
    headline: t('card.headline', { boss: model.bossName }),
    coopChip: t('card.coop'),
    hardChip: t('difficulty.hard'),
    dare: t('card.dare', { clock: model.clock }),
    footMain: t('card.footMain'),
    footSub: t('card.footSub'),
  };
}

export function shareFileName(model) {
  return `valor-party-${model.stage}.png`;
}
