import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';

const css = readFileSync('styles/screens.css', 'utf8');
const MAX_BYTES = 300 * 1024;

describe('title screen background art', () => {
  it('the home screen paints the title art, with a smaller file on narrow screens', () => {
    const rule = css.slice(css.indexOf('.home-art-bg {'));
    expect(rule.slice(0, rule.indexOf('}'))).toContain('url("../assets/title-bg.webp")');
    expect(css).toMatch(/@media \(max-width: \d+px\)\s*\{\s*\.home-art-bg\s*\{[^}]*title-bg-small\.webp/);
  });
  it.each(['assets/title-bg.webp', 'assets/title-bg-small.webp'])('%s exists and stays small enough to precache', (path) => {
    expect(existsSync(path)).toBe(true);
    expect(statSync(path).size).toBeLessThan(MAX_BYTES);
  });
  it('the old 3D title scene is gone', () => {
    expect(existsSync('src/ui/3d/showcase/title.js')).toBe(false);
    expect(readFileSync('src/ui/screens/menu.js', 'utf8')).not.toContain('createTitleShowcase');
  });
});
