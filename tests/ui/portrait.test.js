import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setLang } from '../../src/i18n/index.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { portrait } from '../../src/ui/portrait.js';
import { stubDom, unstubDom } from './fake-dom.js';

describe('photo portraits', () => {
  beforeEach(() => { stubDom(); setLang('en'); });
  afterEach(() => { unstubDom(); setLang('en'); });

  it.each(['enemy', 'boss'])('kind "%s" shows the photo of the 3D model, named once for screen readers', (kind) => {
    const el = portrait(kind, 'stone-golem');
    expect(el.className).toBe(`portrait portrait-${kind} portrait-art`);
    expect(el.attrs).toMatchObject({ role: 'img', 'aria-label': 'Mossback Golem' });
    const [img] = el.byTag('img');
    expect(img.attrs).toMatchObject({ src: 'assets/boss-stone-golem.webp', alt: '', draggable: 'false' });
  });

  it('a hero shows the photo of their 3D model too', () => {
    const el = portrait('hero', 'shield-knight');
    expect(el.className).toBe('portrait portrait-hero portrait-art');
    expect(el.attrs.role).toBe('img');
    expect(el.attrs['aria-label']).toBe(HERO_BY_ID['shield-knight'].name);
    expect(el.byTag('img')[0].attrs).toMatchObject({ src: 'assets/hero-shield-knight.webp', alt: '' });
  });

  it('falls back to a letter block for an unknown id', () => {
    const el = portrait('boss', '');
    expect(el.byTag('img')).toHaveLength(0);
    expect(el.textContent).toBe('?');
  });
});
