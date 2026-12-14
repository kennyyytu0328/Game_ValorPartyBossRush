import { describe, it, expect } from 'vitest';
import { slotSummary } from '../../src/ui/app.js';
import { createNewSave } from '../../src/save/schema.js';

describe('slotSummary', () => {
  it('空的與損壞的存檔位', () => {
    expect(slotSummary({ status: 'empty' })).toEqual({ kind: 'empty' });
    expect(slotSummary({ status: 'corrupt' })).toEqual({ kind: 'corrupt' });
  });
  it('統計等級、通關數與星數', () => {
    const save = createNewSave(0);
    save.teamLevel = 4;
    save.bosses['stone-golem'] = { cleared: true, stars: [true, true, false], lossStreak: 0, attempts: 2 };
    save.bosses['spore-king'] = { cleared: true, stars: [true, false, false], lossStreak: 0, attempts: 1 };
    expect(slotSummary({ status: 'ok', save })).toEqual({ kind: 'save', level: 4, clearedCount: 2, starCount: 3 });
  });
  it('星數加上困難星', () => {
    const save = createNewSave(0);
    save.teamLevel = 4;
    save.bosses['stone-golem'] = { cleared: true, stars: [true, true, false], lossStreak: 0, attempts: 2, hard: { cleared: true, stars: [true, true, true], attempts: 1 } };
    expect(slotSummary({ status: 'ok', save })).toEqual({ kind: 'save', level: 4, clearedCount: 1, starCount: 5 });
  });
});
