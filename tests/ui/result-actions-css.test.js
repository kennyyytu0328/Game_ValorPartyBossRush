import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const css = readFileSync('styles/screens.css', 'utf8');

function ruleBody(selector) {
  const at = css.indexOf(`${selector} {`);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
}

// Three result buttons (share, back, retry) share a narrow column on phone landscape.
describe('result action buttons', () => {
  it('keep each label on one line and wrap the row instead', () => {
    expect(ruleBody('.result.has-report .result-actions .btn')).toMatch(/white-space:\s*nowrap/);
    expect(ruleBody('.result.has-report .result-actions')).toMatch(/flex-wrap:\s*wrap/);
  });
});
