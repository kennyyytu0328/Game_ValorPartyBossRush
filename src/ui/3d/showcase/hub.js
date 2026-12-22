// The hub look shared by the title, the party stage and the turntables: the arcane-sanctuary floor and skies and lights
// built from the hub recipe. Hub screens stay dark (spec 5.1), whatever the scene they show on the ground; the
// turntables and the party stage are lifted, so the models on show are easy to see (user feedback 2026-12-22).
import { CircleGeometry, Mesh, MeshStandardMaterial } from '../vendor/three-slim.js';
import { createTitleBumpTexture, createTitleFloorTexture } from '../textures.js';
import { mixHex, roleBackdrop, ROLE_HEX } from '../palette.js';
import { WHITE } from '../constants.js';
import { sceneRecipe } from '../scene-recipes.js';

const FLOOR_SEGMENTS = 48;
const FLOOR_BUMP_SCALE = 0.14;
const FLOOR_ROUGHNESS = 0.78;
const FLOOR_METALNESS = 0.14;
// How far a hero's role colour pulls the hub's horizon towards itself.
const ROLE_HORIZON_MIX = 0.25;
// The turntables and the party stage show models off, so they get a lighter sky and stronger, whiter light.
const BRIGHT = {
  skyTint: 0x8fa4f0, skyTopMix: 0.32, skyHorizonMix: 0.5,
  keyIntensity: 2.3, keyWhiten: 0.6, fillIntensity: 2.0, fillWhiten: 0.65, groundWhiten: 0.35,
};

export function addHubFloor(parent, { radius, y = 0 }) {
  const floor = new Mesh(
    new CircleGeometry(radius, FLOOR_SEGMENTS),
    new MeshStandardMaterial({
      map: createTitleFloorTexture(),
      bumpMap: createTitleBumpTexture(),
      bumpScale: FLOOR_BUMP_SCALE,
      roughness: FLOOR_ROUGHNESS,
      metalness: FLOOR_METALNESS,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  floor.receiveShadow = true;
  parent.add(floor);
  return floor;
}

// The hub recipe tinted for one hero role: the sky leans towards the role's colour and so does the rim light.
export function roleRecipe(role) {
  const hub = sceneRecipe('hub');
  const tint = ROLE_HEX[role];
  if (tint === undefined) return hub;
  return {
    ...hub,
    skyTop: roleBackdrop(role).sky,
    skyHorizon: mixHex(hub.skyHorizon, tint, ROLE_HORIZON_MIX),
    rim: { ...hub.rim, color: tint },
  };
}

// A hub or role recipe brightened for a turntable or the party stage. The rim light keeps its colour, so a hero's role still shows.
export function brightRecipe(recipe) {
  const { key, fill } = recipe;
  return {
    ...recipe,
    skyTop: mixHex(recipe.skyTop, BRIGHT.skyTint, BRIGHT.skyTopMix),
    skyHorizon: mixHex(recipe.skyHorizon, BRIGHT.skyTint, BRIGHT.skyHorizonMix),
    key: { ...key, color: mixHex(key.color, WHITE, BRIGHT.keyWhiten), intensity: BRIGHT.keyIntensity },
    fill: {
      sky: mixHex(fill.sky, WHITE, BRIGHT.fillWhiten),
      ground: mixHex(fill.ground, WHITE, BRIGHT.groundWhiten),
      intensity: BRIGHT.fillIntensity,
    },
  };
}
