import { describe, it, expect } from 'vitest';
import * as vendor from '../../src/ui/3d/vendor/three-slim.js';

const NEW_CLASSES = [
  'BackSide',
  'CatmullRomCurve3',
  'ExtrudeGeometry',
  'LatheGeometry',
  'Shape',
  'Sprite',
  'SpriteMaterial',
  'TubeGeometry',
];

describe('three vendor build', () => {
  it.each(NEW_CLASSES)('%s is exported', (name) => {
    expect(vendor[name]).toBeDefined();
  });

  it('builds a lathe geometry with vertices', () => {
    const { LatheGeometry, Vector2 } = vendor;
    const geometry = new LatheGeometry([new Vector2(0, 0), new Vector2(1, 1)], 8);
    expect(geometry.attributes.position.count).toBeGreaterThan(0);
  });
});
