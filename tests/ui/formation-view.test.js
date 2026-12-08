import { describe, expect, it } from 'vitest';
import { formationReportLines } from '../../src/ui/formation-view.js';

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
