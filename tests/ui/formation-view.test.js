import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  formationPicker, formationReadout, formationReportLines, formationSection,
} from '../../src/ui/formation-view.js';
import { stubDom, unstubDom } from './fake-dom.js';

const seg = (over = {}) => ({
  formationId: 'balanced', from: 0, to: 30, damageBonus: 0, damageLost: 0, damageBlocked: 0, healingBonus: 0, healingLost: 0, attacksLost: 0, ...over,
});

describe('formationReportLines', () => {
  it('all-balanced segments produce no section', () => {
    expect(formationReportLines([seg(), seg({ from: 30, to: 60 })])).toEqual([]);
    expect(formationReportLines([])).toEqual([]);
  });
  it('single non-balanced segment: no label, only non-zero lines, exact copy', () => {
    const rows = formationReportLines([seg({ formationId: 'iron-wall', damageBlocked: 12345, attacksLost: 3.6 })]);
    expect(rows).toEqual([{
      formationId: 'iron-wall', name: '鐵壁陣', label: null, lines: ['擋下 12,345 傷害', '少打了 4 次普攻'],
    }]);
  });
  it('two segments get before/after labels and every field has its copy', () => {
    const rows = formationReportLines([
      seg({ formationId: 'assault', damageBonus: 1000, healingLost: 50 }),
      seg({ formationId: 'renewal', from: 30, to: 60, healingBonus: 2000, damageLost: 700 }),
    ]);
    expect(rows.map((r) => r.label)).toEqual(['變身前', '變身後']);
    expect(rows[0].lines).toEqual(['多打出 1,000 傷害', '少回了 50 血']);
    expect(rows[1].lines).toEqual(['少打了 700 傷害', '多回了 2,000 血']);
  });
  it('keeps a balanced segment when the other one is not balanced', () => {
    const rows = formationReportLines([seg(), seg({ formationId: 'assault', from: 30, damageBonus: 5 })]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ name: '均衡', label: '變身前', lines: [] });
  });
});

describe('formationSection (DOM)', () => {
  beforeEach(stubDom);
  afterEach(unstubDom);

  it('returns null when every segment is balanced', () => {
    expect(formationSection([seg(), seg({ from: 30 })])).toBeNull();
  });
  it('renders the heading, both labels and one li per ledger line', () => {
    const el = formationSection([
      seg({ formationId: 'assault', damageBonus: 1000, healingLost: 50 }),
      seg({ formationId: 'renewal', from: 30, healingBonus: 2000, damageLost: 700, attacksLost: 2 }),
    ]);
    expect(el.byTag('h2')[0].textContent).toBe('陣形');
    const names = el.all((n) => n.className === 'formation-report-name').map((n) => n.textContent);
    expect(names).toEqual(['變身前:突擊陣', '變身後:回春陣']);
    expect(el.byTag('li')).toHaveLength(5);
  });
  it('an all-zero non-balanced segment shows the fallback copy and no list', () => {
    const el = formationSection([seg({ formationId: 'iron-wall' })]);
    expect(el.byTag('li')).toHaveLength(0);
    expect(el.all((n) => n.className.includes('formation-report-none'))[0].textContent).toBe('沒有明顯的影響');
  });
});

describe('formationPicker', () => {
  beforeEach(stubDom);
  afterEach(unstubDom);
  const unlocked = (ids) => ({ unlockedFormations: ids });
  const buttons = (el) => el.byTag('button');

  it('is null until a formation is unlocked', () => {
    expect(formationPicker({ save: unlocked([]), selectedId: 'balanced', onSelect() {} })).toBeNull();
  });
  it('lists exactly balanced plus the unlocked ones, with name and desc', () => {
    const el = formationPicker({ save: unlocked(['assault']), selectedId: 'balanced', onSelect() {} });
    const btns = buttons(el);
    expect(btns).toHaveLength(2);
    expect(btns[0].textContent).toContain('均衡');
    expect(btns[1].textContent).toContain('突擊陣');
    expect(btns[1].textContent).toContain('全隊打得更痛');
  });
  it('ignores unknown or inherited ids in the unlocked list', () => {
    const el = formationPicker({ save: unlocked(['assault', 'toString', 'nope']), selectedId: 'balanced', onSelect() {} });
    expect(buttons(el)).toHaveLength(2);
  });
  it('marks the selected one with aria-pressed and reports clicks', () => {
    const picked = [];
    const el = formationPicker({ save: unlocked(['assault']), selectedId: 'assault', onSelect: (id) => picked.push(id) });
    const [balanced, assault] = buttons(el);
    expect(balanced.attrs['aria-pressed']).toBe('false');
    expect(assault.attrs['aria-pressed']).toBe('true');
    balanced.click();
    expect(picked).toEqual(['balanced']);
  });
  it('read-only buttons are disabled and do not report clicks', () => {
    const picked = [];
    const el = formationPicker({ save: unlocked(['assault']), selectedId: 'assault', onSelect: (id) => picked.push(id), readOnly: true });
    expect(buttons(el).every((b) => b.disabled)).toBe(true);
    buttons(el)[0].click();
    expect(picked).toEqual([]);
  });
});

describe('formationReadout (guest view)', () => {
  beforeEach(stubDom);
  afterEach(unstubDom);

  it('shows the host formation name and desc', () => {
    expect(formationReadout('iron-wall').textContent).toContain('鐵壁陣');
  });
  it('shows balanced too, so a guest can tell it from "no formations"', () => {
    expect(formationReadout('balanced').textContent).toContain('均衡');
  });
  it('is null when the host offers none (null) or the id is unknown, inherited or not a string', () => {
    for (const id of ['nope', 'toString', '__proto__', undefined, 7, null]) {
      expect(formationReadout(id)).toBeNull();
    }
  });
});
