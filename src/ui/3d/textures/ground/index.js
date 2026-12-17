// Ground layout registry. A painter is `(ctx, size, scene) => void` where
// `scene = { recipe, seed, slabSeed, liquid, props }`. A layout name that is not registered throws.
import { paintCave } from './cave.js';
import { paintBasalt } from './basalt.js';
import { paintCamp } from './camp.js';
import { paintMeadow } from './meadow.js';
import { paintBog } from './bog.js';
import { paintReef } from './reef.js';
import { paintSnow } from './snow.js';
import { paintTemple } from './temple.js';
import { paintVoid } from './void.js';
import { paintSlabBump } from './slabs.js';

export { ARENA_CLEAR_RADIUS } from './brushes.js';

export const GROUND_PAINTERS = Object.freeze({
  meadow: paintMeadow,
  cave: paintCave,
  camp: paintCamp,
  basalt: paintBasalt,
  snow: paintSnow,
  void: paintVoid,
  temple: paintTemple,
  reef: paintReef,
  bog: paintBog,
});

const BUMP_PAINTERS = Object.freeze({
  meadow: (ctx, size, scene) => paintSlabBump(ctx, size, 'meadow', scene),
  cave: (ctx, size, scene) => paintSlabBump(ctx, size, 'cave', scene),
  camp: (ctx, size, scene) => paintSlabBump(ctx, size, 'camp', scene),
  basalt: (ctx, size, scene) => paintSlabBump(ctx, size, 'basalt', scene),
  snow: (ctx, size, scene) => paintSlabBump(ctx, size, 'snow', scene),
  void: (ctx, size, scene) => paintSlabBump(ctx, size, 'void', scene),
  temple: (ctx, size, scene) => paintSlabBump(ctx, size, 'temple', scene),
  reef: (ctx, size, scene) => paintSlabBump(ctx, size, 'reef', scene),
  bog: (ctx, size, scene) => paintSlabBump(ctx, size, 'bog', scene),
});

function registered(table, layout) {
  const painter = table[layout];
  if (!painter) throw new Error(`unknown ground layout: ${layout}`);
  return painter;
}

export function paintGround(layout, ctx, size, scene) {
  registered(GROUND_PAINTERS, layout)(ctx, size, scene);
}

export function paintGroundBump(layout, ctx, size, scene) {
  registered(BUMP_PAINTERS, layout)(ctx, size, scene);
}
