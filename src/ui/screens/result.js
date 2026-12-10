// Result screen: rewards, stars, advice, and WoW Recount-style per-hero combat analytics & MVP awards.
import { t } from '../../i18n/index.js';
import { BOSS_BY_ID } from '../../data/bosses.js';
import { chapterClearMessage } from '../../data/chapters.js';
import { COMBO_BY_ID, activeCombosForParty, availableCombos } from '../../data/combos.js';
import { HERO_BY_ID } from '../../data/heroes.js';
import { ROLE_LABEL } from '../../data/vocab.js';
import { buildBattleReport } from '../../engine/result.js';
import { assistsOffered } from '../../game/progression.js';
import { clear, h } from '../dom.js';
import { formationSection } from '../formation-view.js';
import { portrait } from '../portrait.js';
import { createShareButton } from '../share/share-button.js';
import { comboUnlockLines, formationUnlockLines, star3Breakdown } from '../view-models.js';

const STAR_SLOTS = [0, 1, 2];
const SECOND_STAR_TEXT = '沒有英雄倒下';
const FEATURE_TEXT = { skillUpgrade: '技能升級開放了!' };
const ASSIST_HINT = '下次可以開啟鼓舞或技能提醒';
// 第三顆星紀錄的標記:算數 / 不算 / 不影響
const LOG_MARK = { true: { cls: 'ok', text: '✓' }, false: { cls: 'miss', text: '✗' }, null: { cls: 'neutral', text: '–' } };

const REPORT_TABS = [
  { id: 'dps', label: '⚔ 輸出 (DPS)' },
  { id: 'hps', label: '💚 治療 & 護盾' },
  { id: 'tank', label: '🛡 承傷 & 打斷' },
];

const fmtNum = (n) => Math.round(n).toLocaleString('en-US');
const fmtRate = (n) => (n >= 100 ? `${Math.round(n)}/秒` : `${n.toFixed(1)}/秒`);
const fmtPct = (ratio) => `${Math.round(ratio * 100)}%`;

function starRow(stars, boss) {
  const conditions = ['', SECOND_STAR_TEXT, boss.star3.label];
  const cells = STAR_SLOTS.map((i) => h('div', { class: `result-star${stars[i] ? ' on' : ''}` },
    h('span', { class: 'star-glyph', text: stars[i] ? '★' : '☆' }),
    h('span', { class: 'star-cond', text: stars[i] ? '' : conditions[i] })));
  return h('div', { class: 'result-stars' }, ...cells);
}

// 沒拿到第三顆星時,列出每一次指定招式或狀態的結果與原因
function star3Log(result, boss) {
  const breakdown = result ? star3Breakdown(result, boss) : null;
  if (!breakdown) return null;
  return h('div', { class: 'star3-log' },
    h('p', { class: 'star3-log-title', text: breakdown.title }),
    h('ul', {}, ...breakdown.lines.map((line) => h('li', { class: LOG_MARK[String(line.ok)].cls },
      h('span', { class: 'star3-log-mark', text: LOG_MARK[String(line.ok)].text }),
      h('span', { text: line.text })))));
}

function rewardLines(summary, save) {
  const lines = [h('p', { class: 'reward-line', text: `經驗 +${summary.xpGained}` })];
  if (summary.levelsGained > 0) {
    lines.push(h('p', { class: 'reward-line level-up', text: `升級了!隊伍等級 ${save.teamLevel}` }));
  }
  if (summary.skillPointsGained > 0) {
    lines.push(h('p', { class: 'reward-line', text: `技能點 +${summary.skillPointsGained}` }));
  }
  return lines;
}

function unlockBlocks(summary) {
  const heroes = summary.unlockedHeroes.map((id) => h('div', { class: 'unlock-hero' },
    portrait('hero', id),
    h('div', {}, h('strong', { text: HERO_BY_ID[id]?.name ?? '' }), h('p', { class: 'reward-line', text: '新夥伴加入!' }))));
  const features = summary.unlockedFeatures
    .filter((name) => FEATURE_TEXT[name])
    .map((name) => h('p', { class: 'reward-line feature-line', text: FEATURE_TEXT[name] }));
  const formations = formationUnlockLines(summary).map((text) => h('p', { class: 'reward-line feature-line', text }));
  const combos = comboUnlockLines(summary).map((text) => h('p', { class: 'reward-line feature-line', text }));
  return [...heroes, ...features, ...formations, ...combos];
}

function winBody(params, boss, save) {
  const { summary } = params;
  const chapterClear = Boolean(summary && boss.chapterBoss && summary.firstClear);
  return [
    h('h1', { class: 'result-title win', text: '勝利!' }),
    starRow(params.stars, boss),
    params.stars[2] ? null : star3Log(params.result, boss),
    summary
      ? h('div', { class: 'result-rewards' }, ...rewardLines(summary, save), ...unlockBlocks(summary))
      : h('div', { class: 'result-rewards' }, h('p', { class: 'reward-line', text: '👥 組隊討伐成功！太神啦！' })),
    formationSection(params.result?.formation),
    chapterClear ? h('p', { class: 'chapter-clear', text: chapterClearMessage(boss.chapter) }) : null,
  ];
}

function loseBody(params, save) {
  const lossStreak = save?.bosses?.[params.bossId]?.lossStreak ?? 0;
  return [
    h('h1', { class: 'result-title lose', text: '差一點!' }),
    params.summary
      ? h('div', { class: 'result-rewards' }, h('p', { class: 'reward-line', text: `經驗 +${params.summary.xpGained}` }))
      : h('div', { class: 'result-rewards' }, h('p', { class: 'reward-line', text: '調整陣容或分工再挑戰一次！' })),
    formationSection(params.result?.formation),
    params.advice ? h('p', { class: 'advice', text: params.advice }) : null,
    save && assistsOffered(lossStreak) ? h('p', { class: 'assist-hint', text: ASSIST_HINT }) : null,
  ];
}

function coopOwnerLabel(app, coopMode, heroId) {
  if (!coopMode || !app.coop) return null;
  const st = app.coop.getState();
  const room = st.room;
  if (!room) return null;
  const ownerId = room.assignments?.[heroId] ?? null;
  if (!ownerId) return { text: '🤖 AI', cls: 'owner-ai' };
  if (ownerId === st.myId) return { text: '⭐ 你', cls: 'owner-mine' };
  const player = room.players.find((p) => p.id === ownerId);
  return { text: `👤 ${player?.name ?? '隊友'}`, cls: 'owner-other' };
}

// 守護連攜不造成傷害:不顯示「爆發 0」,改說它擋了傷害
export function comboSummaryText(report, comboShare) {
  const base = `⚡ 共發動 ${report.totalCombos} 次連攜絕招`;
  return report.totalComboDamage > 0 ? `${base}・合計爆發 ${fmtNum(report.totalComboDamage)}（佔全隊總傷 ${comboShare}）` : base;
}

export function comboRowTexts(c) {
  if (c.totalDamage <= 0) return { nums: `${c.uses}次`, sub: '🛡 守護連攜:幫全隊擋下傷害' };
  return {
    nums: `${fmtNum(c.totalDamage)} (${c.uses}次)`,
    sub: `💥 單次最高爆發 ${fmtNum(c.maxCastDamage)}・平均每次 ${fmtNum(c.avgDamage)}`,
  };
}

function metricForTab(row, tab) {
  if (tab === 'dps') {
    const critPart = row.maxCrit > 0
      ? `💥 最高暴擊 ${fmtNum(row.maxCrit)} (${row.crits}次)`
      : row.maxHit > 0 ? `最高單擊 ${fmtNum(row.maxHit)}` : '尚無暴擊';
    const comboPart = row.combos > 0 ? `・⚡ 連攜 ${row.combos} 次` : '';
    return {
      value: row.damage,
      primary: `${fmtNum(row.damage)} (${fmtRate(row.dps)})`,
      share: fmtPct(row.damageShare),
      detail: `${critPart}${comboPart}`,
      barClass: 'bar-dps',
    };
  }
  if (tab === 'hps') {
    const bits = [];
    if (row.healing > 0) bits.push(`補血 ${fmtNum(row.healing)} (${fmtRate(row.hps)})`);
    if (row.shielding > 0) bits.push(`護盾 ${fmtNum(row.shielding)}`);
    if (row.cleanses > 0) bits.push(`✨ 驅散 ${row.cleanses} 次`);
    return {
      value: row.supportTotal,
      primary: row.supportTotal > 0 ? `${fmtNum(row.supportTotal)}` : '0',
      share: fmtPct(row.supportShare),
      detail: bits.length > 0 ? bits.join('・') : '無治療/護盾紀錄',
      barClass: 'bar-hps',
    };
  }
  const bits = [
    `⚡ 打斷 ${row.interrupts} 次`,
    `擊殺 ${row.kills}`,
    row.alive ? '✅ 存活' : '💀 倒下',
  ];
  return {
    value: row.damageTaken,
    primary: `承傷 ${fmtNum(row.damageTaken)}`,
    share: fmtPct(row.takenShare),
    detail: bits.join('・'),
    barClass: 'bar-tank',
  };
}

function renderComboReport(app, report, partyIds, coopMode, listEl) {
  const combos = report.combos ?? [];
  if (combos.length === 0) {
    const available = availableCombos(partyIds, app.state.save?.unlockedCombos ?? []);
    const hint = available.length > 0
      ? `本場隊伍有【${available.map((c) => c.name).join('、')}】連攜，但還沒發動過！下次兩位英雄大招都轉好時，記得按上方發光按鈕合體爆發！`
      : '本場沒有觸發連攜絕招。在組隊畫面搭配有「⚡連攜」標記的搭檔就能解鎖合體大招！';
    listEl.append(h('div', { class: 'report-combo-empty', text: hint }));
    return;
  }

  const comboShare = report.totalDamage > 0 ? fmtPct(report.totalComboDamage / report.totalDamage) : '0%';
  listEl.append(h('div', {
    class: 'report-combo-summary',
    text: comboSummaryText(report, comboShare),
  }));

  const maxVal = Math.max(1, ...combos.map((c) => c.totalDamage));
  for (const c of combos) {
    const def = COMBO_BY_ID[c.comboId];
    const [heroA, heroB] = c.heroIds;
    const names = c.heroIds.map((id) => HERO_BY_ID[id]?.name ?? id).join(' ＋ ');
    const ownerA = coopOwnerLabel(app, coopMode, heroA);
    const ownerB = coopOwnerLabel(app, coopMode, heroB);
    const owners = [ownerA, ownerB].filter(Boolean);
    const fill = h('div', { class: 'report-bar-fill bar-combo' });
    fill.style.width = `${Math.max(c.totalDamage > 0 ? 6 : 0, Math.round((c.totalDamage / maxVal) * 100))}%`;

    listEl.append(h('div', { class: 'report-row report-combo-row' },
      h('div', { class: 'report-combo-pics' }, portrait('hero', heroA), portrait('hero', heroB)),
      h('div', { class: 'report-main' },
        h('div', { class: 'report-head' },
          h('div', { class: 'report-identity' },
            h('strong', { class: 'report-name', text: `⚡ ${def?.name ?? c.comboId}` }),
            h('span', { class: 'report-role', text: names }),
            ...owners.map((o) => h('span', { class: `report-owner ${o.cls}`, text: o.text }))),
          h('div', { class: 'report-nums' },
            h('strong', { text: comboRowTexts(c).nums }),
            c.totalDamage > 0 ? h('span', { class: 'dim', text: fmtPct(c.damageShare) }) : null)),
        h('div', { class: 'report-bar-track' }, fill),
        h('div', { class: 'report-sub', text: comboRowTexts(c).sub }))));
  }
}

function buildCombatReport(app, result, coopMode) {
  const report = result?.report
    ?? (result?.partyIds
      ? buildBattleReport(result.partyIds, result.duration, result.log?.heroStats, null, result.log?.comboUses)
      : null);
  if (!report || !report.heroes?.length) return null;

  const partyIds = result?.partyIds ?? report.heroes.map((x) => x.heroId);
  const showComboTab = Boolean(coopMode || (report.totalCombos ?? 0) > 0 || activeCombosForParty(partyIds).length > 0);
  const tabs = showComboTab ? [...REPORT_TABS, { id: 'combo', label: '⚡ 連攜絕招' }] : REPORT_TABS;

  let activeTab = 'dps';
  const tabRow = h('div', { class: 'report-tabs' });
  const listEl = h('div', { class: 'report-list' });

  function drawReport() {
    clear(tabRow);
    clear(listEl);

    for (const tab of tabs) {
      tabRow.append(h('button', {
        class: `btn report-tab${tab.id === activeTab ? ' active' : ''}`,
        text: tab.label,
        onClick: () => { activeTab = tab.id; drawReport(); },
      }));
    }

    if (activeTab === 'combo') {
      renderComboReport(app, report, partyIds, coopMode, listEl);
      return;
    }

    const items = report.heroes
      .map((row) => ({ row, metric: metricForTab(row, activeTab) }))
      .sort((a, b) => b.metric.value - a.metric.value || b.row.score - a.row.score);
    const maxVal = Math.max(1, ...items.map((x) => x.metric.value));

    for (const { row, metric } of items) {
      const heroDef = HERO_BY_ID[row.heroId];
      const owner = coopOwnerLabel(app, coopMode, row.heroId);
      const fill = h('div', { class: `report-bar-fill ${metric.barClass}` });
      fill.style.width = `${Math.max(metric.value > 0 ? 4 : 0, Math.round((metric.value / maxVal) * 100))}%`;

      const badges = row.badges.map((b) => h('span', { class: `award-badge tone-${b.tone}`, text: t(`badge.${b.id}`) }));
      const isMvp = row.heroId === report.mvpId;

      listEl.append(h('div', { class: `report-row${isMvp ? ' is-mvp' : ''}${row.alive ? '' : ' is-down'}` },
        portrait('hero', row.heroId),
        h('div', { class: 'report-main' },
          h('div', { class: 'report-head' },
            h('div', { class: 'report-identity' },
              h('strong', { class: 'report-name', text: heroDef?.name ?? row.heroId }),
              h('span', { class: 'report-role', text: ROLE_LABEL[heroDef?.role] ?? '' }),
              owner ? h('span', { class: `report-owner ${owner.cls}`, text: owner.text }) : null,
              ...badges),
            h('div', { class: 'report-nums' },
              h('strong', { text: metric.primary }),
              h('span', { class: 'dim', text: metric.share }))),
          h('div', { class: 'report-bar-track' }, fill),
          h('div', { class: 'report-sub', text: metric.detail }))));
    }
  }

  drawReport();

  const summaryStrip = h('div', { class: 'report-totals' },
    h('span', { text: `⏱ 歷時 ${report.duration.toFixed(1)} 秒` }),
    h('span', { text: `⚔ 全隊總傷 ${fmtNum(report.totalDamage)}` }),
    report.totalHealing > 0 ? h('span', { text: `💚 總治療 ${fmtNum(report.totalHealing)}` }) : null,
    report.totalInterrupts > 0 ? h('span', { text: `⚡ 打斷 ${report.totalInterrupts} 次` }) : null,
    report.totalCombos > 0 ? h('span', { text: `🔥 連攜 ${report.totalCombos} 次` }) : null);

  return h('section', { class: 'report-panel' },
    h('div', { class: 'report-panel-head' },
      h('h2', { text: '📊 戰後數據分析' }),
      summaryStrip),
    tabRow,
    listEl);
}

// 有完整結果就依勝負播短曲(合作的主人與客人都會播),否則回主選單音樂
export function startResultMusic(music, valid, params) {
  const outcome = params?.result?.outcome;
  if (valid && outcome) music.playStinger(outcome);
  else music.enterMenu();
}

function coopButtons(app, coopMode) {
  const backToLobby = () => {
    if (coopMode === 'host') app.coop.hostReturnToLobby();
    app.navigate('coop');
  };
  const leaveRoom = () => {
    app.coop.leave();
    app.navigate(app.state.slot !== null ? 'map' : 'menu');
  };
  const buttons = [
    h('button', { class: 'btn', text: '離開房間', onClick: leaveRoom }),
    h('button', { class: 'btn btn-primary', text: '👥 回到組隊房間', onClick: backToLobby }),
  ];
  const unsub = coopMode === 'guest' && app.coop
    ? app.coop.subscribe((ev) => {
      if (ev.type === 'returnToLobby') app.navigate('coop');
      else if (ev.type === 'disconnected') {
        app.toast(t(ev.key, ev.params));
        app.navigate('coop');
      }
    })
    : null;
  return { buttons, unsub };
}

function actionButtons(app, boss, coopMode, won) {
  if (coopMode) return coopButtons(app, coopMode);
  const toParty = () => app.navigate('party', { bossId: boss.id });
  return {
    buttons: [
      h('button', { class: 'btn', text: '回地圖', onClick: () => app.navigate('map') }),
      h('button', { class: 'btn btn-primary', text: won ? '再打一次' : '再試一次', onClick: toParty }),
    ],
    unsub: null,
  };
}

export function render(app, params) {
  const boss = BOSS_BY_ID[params?.bossId];
  const coopMode = params?.coopMode ?? null;
  const valid = Boolean(boss && (params.summary || coopMode));
  startResultMusic(app.music, valid, params);
  if (!valid) {
    return { el: h('section', { class: 'screen result' }, h('button', { class: 'btn', text: '回地圖', onClick: () => app.navigate('map') })) };
  }
  const won = params.result.outcome === 'win';
  const { save } = app.state;
  const { buttons, unsub } = actionButtons(app, boss, coopMode, won);
  const share = won ? createShareButton(app, { boss, result: params.result, stars: params.stars, coopMode }) : null;

  const reportPanel = buildCombatReport(app, params.result, coopMode);
  const summaryCard = h('div', { class: 'result-card' },
    h('p', { class: 'result-boss', text: `${boss.stage} ${boss.name}` }),
    ...(won ? winBody(params, boss, save) : loseBody(params, save)),
    h('div', { class: 'result-actions' }, share?.el, ...(won || coopMode ? buttons : [...buttons].reverse())));

  const el = h('section', { class: `screen result${reportPanel ? ' has-report' : ''}`, attrs: { 'data-chapter': boss.chapter } },
    h('div', { class: 'result-layout' }, summaryCard, reportPanel));
  return {
    el,
    dispose: () => {
      unsub?.();
      share?.dispose();
    },
  };
}
