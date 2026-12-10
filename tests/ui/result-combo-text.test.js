import { describe, expect, it } from 'vitest';
import { comboRowTexts, comboSummaryText } from '../../src/ui/screens/result.js';

describe('result combo tab text', () => {
  it('a damage combo shows its burst numbers', () => {
    const t = comboRowTexts({ totalDamage: 1200, uses: 2, maxCastDamage: 800, avgDamage: 600 });
    expect(t.nums).toBe('1,200 (2次)');
    expect(t.sub).toContain('單次最高爆發 800');
  });
  it('a defense combo shows no zero burst, but says it blocked damage', () => {
    const t = comboRowTexts({ totalDamage: 0, uses: 3, maxCastDamage: 0, avgDamage: 0 });
    expect(t.nums).toBe('3次');
    expect(t.sub).not.toContain('爆發');
    expect(t.sub).toContain('守護連攜');
  });
  it('the summary drops the burst total when no combo dealt damage', () => {
    expect(comboSummaryText({ totalCombos: 2, totalComboDamage: 0 }, '0%')).toBe('⚡ 共發動 2 次連攜絕招');
    expect(comboSummaryText({ totalCombos: 1, totalComboDamage: 500 }, '10%')).toContain('合計爆發 500');
  });
});
