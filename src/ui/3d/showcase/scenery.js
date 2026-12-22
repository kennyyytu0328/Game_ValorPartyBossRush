// Scenery for the showcases: the painted ground of one battle scene with its liquid and props, built from that
// scene's recipe so a map, a stage or a turntable looks like the place it stands for. Showcases keep their own
// camera, so only what a showcase asks for is built; the far backdrop ring is never part of it.
import { Group } from '../vendor/three-slim.js';
import { bossLook } from '../appearance.js';
import { buildLiquidShape } from '../props/water.js';
import { LANDMARK_KINDS } from '../props/index.js';
import { sceneRecipe } from '../scene-recipes.js';
import { buildProps, makeGroundDisc, stepProps } from '../scenery-parts.js';

// The same props with every spot closer than `radius` to the centre removed, and the backdrop ring and landmarks dropped: a stage or
// pedestal in the middle must not have scenery growing through it.
export function propsOutside(props, radius) {
  return props
    .filter(({ kind }) => kind !== 'backdrop' && !LANDMARK_KINDS.includes(kind))
    .map((prop) => (prop.spots ? { ...prop, spots: prop.spots.filter(([x, z]) => Math.hypot(x, z) >= radius) } : prop))
    .filter((prop) => !prop.spots || prop.spots.length > 0);
}

// `sceneId` names the battle scene whose ground and liquid are drawn; `props` is the list to build on it. `drop` lowers
// everything, for a showcase whose own platform stands at ground level. Props are built with the scene's own recipe
// object so their merged geometry comes from the shared cache.
export function addScenery(parent, { sceneId, props, drop = 0 }) {
  const recipe = sceneRecipe(sceneId);
  const root = new Group();
  root.position.y = -drop;
  parent.add(root);

  root.add(makeGroundDisc(sceneId));
  const liquid = bossLook(sceneId).liquid;
  const water = liquid ? buildLiquidShape(liquid, recipe) : null; // a scene with a terrain has no pond
  if (water) root.add(water.group);

  const anim = buildProps(root, props, recipe);

  return {
    root,
    update(dt, t) {
      if (water) water.tex.offset.x = (water.tex.offset.x + dt * liquid.flowSpeed) % 1;
      stepProps(anim, t);
    },
  };
}
