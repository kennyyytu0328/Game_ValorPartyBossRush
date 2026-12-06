// Scenery for the showcases: the painted ground of one battle scene with its liquid and props, built from that
// scene's recipe so a map, a stage or a turntable looks like the place it stands for. Showcases keep their own
// camera, so only what a showcase asks for is built; the far backdrop ring is never part of it.
import { CircleGeometry, Group, Mesh, MeshStandardMaterial } from '../vendor/three-slim.js';
import { createArenaBumpTexture, createArenaGroundTexture, createEdgeFadeTexture } from '../textures.js';
import { bossLook } from '../appearance.js';
import { PROP_BUILDERS } from '../props/index.js';
import { buildLiquidShape } from '../props/water.js';
import { sceneRecipe } from '../scene-recipes.js';
import { ARENA_DISC_RADIUS, CRYSTAL_HEIGHT } from '../constants.js';

const GROUND_SEGMENTS = 48;
const GROUND_ORDER = -2;
const GROUND_BUMP_SCALE = 0.14;
const GROUND_ROUGHNESS = 0.86;
const GROUND_METALNESS = 0.06;
const FLOATER_SPEED = 0.8;
const CRYSTAL_BOB_SPEED = 2.4;
const CRYSTAL_BOB_PHASE = 1.4;
const CRYSTAL_BOB_AMP = 0.12;
const CRYSTAL_SPIN = 1.1;
const FLAME_SPEED = 14;
const FLAME_PHASE = 2.1;
const FLAME_AMP = 0.16;
const FLAME_BASE = 0.88;

function makeGround(sceneId) {
  const material = new MeshStandardMaterial({
    map: createArenaGroundTexture(sceneId),
    bumpMap: createArenaBumpTexture(sceneId),
    bumpScale: GROUND_BUMP_SCALE,
    roughness: GROUND_ROUGHNESS,
    metalness: GROUND_METALNESS,
    alphaMap: createEdgeFadeTexture(),
    transparent: true,
  });
  const ground = new Mesh(new CircleGeometry(ARENA_DISC_RADIUS, GROUND_SEGMENTS), material);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.renderOrder = GROUND_ORDER;
  return ground;
}

// The same props with every spot closer than `radius` to the centre removed, and the backdrop ring dropped: a stage or
// pedestal in the middle must not have scenery growing through it.
export function propsOutside(props, radius) {
  return props
    .filter((prop) => prop.kind !== 'backdrop')
    .map((prop) => (prop.spots ? { ...prop, spots: prop.spots.filter(([x, z]) => Math.hypot(x, z) >= radius) } : prop))
    .filter((prop) => !prop.spots || prop.spots.length > 0);
}

// Builds each prop row into `root`; returns the lists of things stepProps animates.
export function buildProps(root, props, recipe) {
  const anim = { crystals: [], flames: [], floaters: [] };
  for (const prop of props) PROP_BUILDERS[prop.kind](root, prop, anim, recipe);
  return anim;
}

export function stepProps(anim, t) {
  anim.crystals.forEach((c, i) => {
    c.position.y = CRYSTAL_HEIGHT + Math.sin(t * CRYSTAL_BOB_SPEED + i * CRYSTAL_BOB_PHASE) * CRYSTAL_BOB_AMP;
    c.rotation.y = t * CRYSTAL_SPIN + i;
  });
  anim.flames.forEach((f, i) => {
    f.scale.set(1, FLAME_BASE + Math.sin(t * FLAME_SPEED + i * FLAME_PHASE) * FLAME_AMP, 1);
  });
  anim.floaters.forEach((f) => {
    f.object.position.y = f.baseY + Math.sin(t * FLOATER_SPEED + f.phase) * f.bob;
  });
}

// `sceneId` names the battle scene whose ground and liquid are drawn; `props` is the list to build on it. `drop` lowers
// everything, for a showcase whose own platform stands at ground level. Props are built with the scene's own recipe
// object so their merged geometry comes from the shared cache.
export function addScenery(parent, { sceneId, props, drop = 0 }) {
  const recipe = sceneRecipe(sceneId);
  const root = new Group();
  root.position.y = -drop;
  parent.add(root);

  root.add(makeGround(sceneId));
  const liquid = bossLook(sceneId).liquid;
  const water = buildLiquidShape(liquid, recipe);
  root.add(water.group);

  const anim = buildProps(root, props, recipe);

  return {
    root,
    update(dt, t) {
      water.tex.offset.x = (water.tex.offset.x + dt * liquid.flowSpeed) % 1;
      stepProps(anim, t);
    },
  };
}
