// Formation report: what the chosen formation(s) actually did during the fight.
import { t } from '../i18n/index.js';
import { DEFAULT_FORMATION_ID, FORMATIONS, FORMATION_BY_ID } from '../data/formations.js';
import { formationsUnlocked } from '../game/progression.js';
import { h } from './dom.js';

const SEGMENT_KEYS = ['formation.before', 'formation.after'];
const TWO_SEGMENTS = 2;

// 帳上欄位 → 一行文字(依顯示順序)
const LEDGER_FIELDS = ['damageBlocked', 'damageBonus', 'damageLost', 'healingBonus', 'healingLost'];
const ATTACKS_FIELD = 'attacksLost';

const fmt = (n) => n.toLocaleString('en-US');

function segmentLines(seg) {
  const lines = LEDGER_FIELDS
    .filter((field) => Math.round(seg[field] ?? 0) > 0)
    .map((field) => t(`formation.${field}`, { n: fmt(Math.round(seg[field])) }));
  const attacks = Math.round(seg[ATTACKS_FIELD] ?? 0);
  if (attacks > 0) lines.push(t(`formation.${ATTACKS_FIELD}`, { n: fmt(attacks) }));
  return lines;
}

// 全是均衡就回傳空陣列(不顯示這一節)
export function formationReportLines(segments) {
  const list = segments ?? [];
  if (list.every((seg) => seg.formationId === DEFAULT_FORMATION_ID)) return [];
  const labelled = list.length === TWO_SEGMENTS;
  return list.map((seg, i) => ({
    formationId: seg.formationId,
    name: FORMATION_BY_ID[seg.formationId]?.name ?? seg.formationId,
    label: labelled ? t(SEGMENT_KEYS[i]) : null,
    lines: segmentLines(seg),
  }));
}

// 戰後報告的「陣形」一節;沒有東西可報時回傳 null
export function formationSection(segments) {
  const rows = formationReportLines(segments);
  if (rows.length === 0) return null;
  return h('section', { class: 'formation-report' },
    h('h2', { class: 'formation-report-title', text: t('formation.title') }),
    ...rows.map((row) => h('div', { class: 'formation-report-row' },
      h('p', { class: 'formation-report-name', text: row.label ? t('formation.segment', { label: row.label, name: row.name }) : row.name }),
      row.lines.length > 0
        ? h('ul', {}, ...row.lines.map((line) => h('li', { text: line })))
        : h('p', { class: 'formation-report-none dim', text: t('formation.none') }))));
}

// 均衡加上這個存檔已解鎖的陣形(依表上順序);沒解鎖任何陣形就是空陣列
export function availableFormations(save) {
  if (!formationsUnlocked(save)) return [];
  const owned = new Set(save.unlockedFormations);
  return FORMATIONS.filter((f) => f.id === DEFAULT_FORMATION_ID || owned.has(f.id));
}

// 戰前選陣形:沒解鎖任何陣形就整列不出現。readOnly 給房客看房主的選擇
export function formationPicker({
  save, selectedId, onSelect, readOnly = false,
}) {
  const options = availableFormations(save);
  if (options.length === 0) return null;
  return h('div', { class: 'formation-picker', attrs: { role: 'group', 'aria-label': t('formation.title') } },
    h('span', { class: 'formation-picker-title', text: t('formation.title') }),
    ...options.map((f) => {
      const picked = f.id === selectedId;
      return h('button', {
        class: `btn formation-option${picked ? ' active' : ''}`,
        attrs: { 'aria-pressed': picked, 'data-formation': f.id },
        disabled: readOnly,
        onClick: readOnly ? undefined : () => onSelect(f.id),
      },
      h('span', { class: 'formation-option-head' },
        h('strong', { text: f.name }),
        picked ? h('span', { class: 'formation-option-badge', text: `✓ ${t('party.picked')}` }) : null),
      h('span', { class: 'formation-option-desc dim', text: f.desc }));
    }),
    // Phones show names only in the row; this line carries the selected one's description there.
    h('p', { class: 'formation-picker-note dim', text: options.find((f) => f.id === selectedId)?.desc ?? '' }));
}

// 房客大廳:只讀的房主陣形(含均衡);網路來的 id 先對照表,不認得或房主沒有陣形(null)就不顯示
export function formationReadout(formationId) {
  const def = typeof formationId === 'string' ? FORMATION_BY_ID[formationId] : null;
  if (!def) return null;
  return h('div', { class: 'formation-picker formation-readout' },
    h('span', { class: 'formation-picker-title', text: t('formation.hostPick') }),
    h('strong', { text: def.name }),
    h('span', { class: 'formation-option-desc dim', text: def.desc }));
}

// 戰鬥 HUD 的小標籤文字;均衡或不認得的 id 回傳空字串
export function formationLabelText(formationId) {
  const def = typeof formationId === 'string' ? FORMATION_BY_ID[formationId] : null;
  return def && def.id !== DEFAULT_FORMATION_ID ? def.name : '';
}
