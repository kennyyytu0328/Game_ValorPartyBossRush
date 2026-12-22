// Pieces of a battle scene that the arena and the showcases build the same way: the painted ground disc, the props of
// a scene and the per-frame animation of the props that move. One definition, so a showcase's scenery and the arena
// it stands for cannot drift apart.
import { CircleGeometry, Mesh, MeshStandardMaterial } from './vendor/three-slim.js';
import { createArenaBumpTexture, createArenaGroundTexture, createEdgeFadeTexture } from './textures.js';
import { PROP_BUILDERS } from './props/index.js';
import { ARENA_DISC_RADIUS, CRYSTAL_HEIGHT } from './constants.js';

const GROUND_SEGMENTS = 48;
const GROUND_ORDER = -2;
export const GROUND_BUMP_SCALE = 0.14;
export const GROUND_ROUGHNESS = 0.86;
export const GROUND_METALNESS = 0.06;
const FLOATER_SPEED = 0.8;
const FLOATER_DRIFT_RATIO = 0.35; // a drifting floater sways slower than it bobs
const CRYSTAL_BOB_SPEED = 2.4;
const CRYSTAL_BOB_PHASE = 1.4;
const CRYSTAL_BOB_AMP = 0.12;
const CRYSTAL_SPIN = 1.1;
const FLAME_SPEED = 14;
const FLAME_PHASE = 2.1;
const FLAME_AMP = 0.16;
const FLAME_BASE = 0.88;

// The scene's painted ground as a disc with a feathered edge. A smaller `radius` shows only the middle of the painting.
export function makeGroundDisc(sceneId, radius = ARENA_DISC_RADIUS) {
  const material = new MeshStandardMaterial({
    map: createArenaGroundTexture(sceneId),
    bumpMap: createArenaBumpTexture(sceneId),
    bumpScale: GROUND_BUMP_SCALE,
    roughness: GROUND_ROUGHNESS,
    metalness: GROUND_METALNESS,
    alphaMap: createEdgeFadeTexture(),
    transparent: true,
  });
  const circle = new CircleGeometry(radius, GROUND_SEGMENTS);
  const { uv } = circle.attributes;
  const share = radius / ARENA_DISC_RADIUS;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + (uv.getX(i) - 0.5) * share, 0.5 + (uv.getY(i) - 0.5) * share);
  const ground = new Mesh(circle, material);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.renderOrder = GROUND_ORDER;
  return ground;
}

// Builds each prop row into `root`; returns the lists of things stepProps animates (`tickers` are (t) => void).
export function buildProps(root, props, recipe) {
  const anim = { crystals: [], flames: [], floaters: [], tickers: [] };
  for (const prop of props) PROP_BUILDERS[prop.kind](root, prop, anim, recipe);
  return anim;
}

export function stepProps(anim, t) {
  anim.tickers.forEach((tick) => tick(t));
  anim.crystals.forEach((c, i) => {
    c.position.y = CRYSTAL_HEIGHT + Math.sin(t * CRYSTAL_BOB_SPEED + i * CRYSTAL_BOB_PHASE) * CRYSTAL_BOB_AMP;
    c.rotation.y = t * CRYSTAL_SPIN + i;
  });
  anim.flames.forEach((f, i) => {
    f.scale.set(1, FLAME_BASE + Math.sin(t * FLAME_SPEED + i * FLAME_PHASE) * FLAME_AMP, 1);
  });
  anim.floaters.forEach((f) => {
    f.object.position.y = f.baseY + Math.sin(t * FLOATER_SPEED + f.phase) * f.bob;
    if (f.drift) f.object.position.x = Math.sin(t * FLOATER_SPEED * FLOATER_DRIFT_RATIO + f.phase) * f.drift;
  });
}
