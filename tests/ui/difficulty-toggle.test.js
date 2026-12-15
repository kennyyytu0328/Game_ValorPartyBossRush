import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { difficultyToggle } from '../../src/ui/difficulty-toggle.js';
import { t } from '../../src/i18n/index.js';
import { stubDom, unstubDom } from './fake-dom.js';

beforeEach(stubDom);
afterEach(unstubDom);

const buttons = (el) => el.byTag('button');
const hardOf = (el) => buttons(el)[1];

describe('difficultyToggle', () => {
  it('the hard button is disabled and explains why when locked', () => {
    const el = difficultyToggle({ value: 'normal', hardUnlocked: false, onChange: vi.fn() });
    expect(hardOf(el).disabled).toBe(true);
    expect(el.textContent).toContain(t('boss.hardLocked'));
  });

  it('does not call onChange for a locked hard button', () => {
    const onChange = vi.fn();
    const el = difficultyToggle({ value: 'normal', hardUnlocked: false, onChange });
    hardOf(el).click();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('clicking hard calls onChange("hard"); the pressed state follows value', () => {
    const onChange = vi.fn();
    const el = difficultyToggle({ value: 'normal', hardUnlocked: true, onChange });
    const [normal, hard] = buttons(el);
    expect(normal.attrs['aria-pressed']).toBe('true');
    expect(hard.attrs['aria-pressed']).toBe('false');
    hard.click();
    expect(onChange).toHaveBeenCalledWith('hard');
    const hardOn = difficultyToggle({ value: 'hard', hardUnlocked: true, onChange });
    expect(buttons(hardOn)[1].attrs['aria-pressed']).toBe('true');
    expect(buttons(hardOn)[0].attrs['aria-pressed']).toBe('false');
    buttons(hardOn)[0].click();
    expect(onChange).toHaveBeenCalledWith('normal');
  });
});
