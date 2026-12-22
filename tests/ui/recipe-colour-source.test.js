import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Group } from '../../src/ui/3d/vendor/three-slim.js';
import { BOSS_LOOK } from '../../src/ui/3d/appearance.js';
import { SCENE_RECIPES } from '../../src/ui/3d/scene-recipes.js';
import { buildTerrain } from '../../src/ui/3d/terrain/index.js';
import { PROP_BUILDERS } from '../../src/ui/3d/props/index.js';
import { buildLiquidShape } from '../../src/ui/3d/props/water.js';
import { stubCanvas, unstubCanvas } from './fake-canvas.js';

// A recipe scene takes every colour from its recipe. Feed the builders a recipe whose colours are all one grey:
// anything that still has a hue comes from somewhere other than the recipe.
// Not covered here: painted textures (surface maps named by rows are shared materials, ruling R26; the glow
// sprite texture), which need a real canvas, and colours that are exactly black or white in the source.
const GREY = 0x808080;
const CHROMA_LIMIT = 1e-6;
const COLOUR_FIELDS = ['dominant', 'secondaryA', 'secondaryB', 'accent', 'skyTop', 'skyHorizon', 'particleColor', 'liquidColor', 'ringColor'];

function greyRecipe(source) {
  const grey = Object.fromEntries(COLOUR_FIELDS.map((field) => [field, GREY]));
  return Object.freeze({
    ...source,
    ...grey,
    key: Object.freeze({ ...source.key, color: GREY }),
    fill: Object.freeze({ ...source.fill, sky: GREY, ground: GREY }),
    rim: Object.freeze({ ...source.rim, color: GREY }),
  });
}

const chromaOf = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b);

// A subtree flagged userData.heroCoat is a hero's own model (the trapped jaguar of 7-3 is the swamp jaguar in her own
// coat, a character and not scenery), so it keeps the hero's colours; everything round it still takes the recipe's.
function walk(node, visit) {
  if (node.userData?.heroCoat) return;
  visit(node);
  node.children.forEach((child) => walk(child, visit));
}

function chromaticParts(root) {
  const found = [];
  walk(root, (node) => {
    const colours = node.geometry?.attributes.color;
    if (colours) {
      for (let i = 0; i < colours.count; i += 1) {
        if (chromaOf(colours.getX(i), colours.getY(i), colours.getZ(i)) > CHROMA_LIMIT) {
          found.push(`${node.type} vertex colour ${i}`);
          break;
        }
      }
    }
    const materials = [node.material].flat().filter(Boolean);
    for (const material of materials) {
      for (const slot of ['color', 'emissive']) {
        const c = material[slot];
        if (c && chromaOf(c.r, c.g, c.b) > CHROMA_LIMIT) found.push(`${node.type} material ${slot}`);
      }
    }
  });
  return found;
}

beforeAll(stubCanvas);
afterAll(unstubCanvas);

const SCENES = Object.keys(SCENE_RECIPES).filter((id) => id in BOSS_LOOK);

describe('every prop builder of a recipe scene takes its colours from the recipe', () => {
  it('has scenes to check', () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(2);
  });

  describe.each(SCENES)('%s', (id) => {
    const recipe = greyRecipe(SCENE_RECIPES[id]);
    const look = BOSS_LOOK[id];

    it.each(look.props.map((prop) => [prop.kind, prop]))('%s props are neutral under a grey recipe', (_kind, prop) => {
      const root = new Group();
      PROP_BUILDERS[prop.kind](root, prop, { crystals: [], flames: [], floaters: [], tickers: [] }, recipe);
      expect(root.children.length).toBeGreaterThan(0);
      expect(chromaticParts(root)).toEqual([]);
    });

    it('the liquid shape or the terrain is neutral under a grey recipe', () => {
      const root = new Group();
      if (look.terrain) buildTerrain(root, look.terrain, recipe, { crystals: [], flames: [], floaters: [], tickers: [] });
      else root.add(buildLiquidShape(look.liquid, recipe).group);
      expect(chromaticParts(root)).toEqual([]);
    });
  });

  it('the check itself notices a hue (a literal wood colour)', () => {
    const recipe = greyRecipe(SCENE_RECIPES['stone-golem']);
    const root = new Group();
    PROP_BUILDERS.rocks(root, { spots: [[8, 0, 1]], color: 'secondaryA', texture: 'stone' }, {}, recipe);
    expect(chromaticParts(root)).toEqual([]);
    root.children[0].material.emissive.setHex(0xff0000);
    expect(chromaticParts(root)).toEqual(['Mesh material emissive']);
  });
});
