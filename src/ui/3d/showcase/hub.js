// The hub look shared by the title, the party stage and the turntables: the arcane-sanctuary floor and skies and lights
// built from the hub recipe. Hub screens stay dark (spec 5.1), whatever the scene they show on the ground; only the
// turntables are lifted, so the model being turned is easy to see (user feedback 2026-12-22).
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
// The party stage and the turntables light a model and its pedestal from close by with no arena to fill the room, so
// the hub's key and fill are lifted; the sky and the dark tone stay the hub's.
const STAGE_KEY_INTENSITY = 1.4;
const STAGE_FILL_INTENSITY = 1.0;
// The turntables are small boxes showing one model, so they get a lighter sky and stronger, whiter light than the stage.
const TURNTABLE = {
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

// The hub stage recipe tinted for one hero role: the sky leans towards the role's colour and so does the rim light.
// It starts from the stage lighting, as the hero turntable lights a single model from close by like the boss turntable.
export function roleRecipe(role) {
  const hub = hubStageRecipe();
  const tint = ROLE_HEX[role];
  if (tint === undefined) return hub;
  return {
    ...hub,
    skyTop: roleBackdrop(role).sky,
    skyHorizon: mixHex(hub.skyHorizon, tint, ROLE_HORIZON_MIX),
    rim: { ...hub.rim, color: tint },
  };
}

// A stage or role recipe brightened for a turntable. The rim light keeps its colour, so a hero's role still shows.
export function turntableRecipe(recipe) {
  const { key, fill } = recipe;
  return {
    ...recipe,
    skyTop: mixHex(recipe.skyTop, TURNTABLE.skyTint, TURNTABLE.skyTopMix),
    skyHorizon: mixHex(recipe.skyHorizon, TURNTABLE.skyTint, TURNTABLE.skyHorizonMix),
    key: { ...key, color: mixHex(key.color, WHITE, TURNTABLE.keyWhiten), intensity: TURNTABLE.keyIntensity },
    fill: {
      sky: mixHex(fill.sky, WHITE, TURNTABLE.fillWhiten),
      ground: mixHex(fill.ground, WHITE, TURNTABLE.groundWhiten),
      intensity: TURNTABLE.fillIntensity,
    },
  };
}

// The hub recipe for the party stage and the turntables: the same dark sky and colours, lit well enough for a model.
export function hubStageRecipe() {
  const hub = sceneRecipe('hub');
  return {
    ...hub,
    key: { ...hub.key, intensity: STAGE_KEY_INTENSITY },
    fill: { ...hub.fill, intensity: STAGE_FILL_INTENSITY },
  };
}
