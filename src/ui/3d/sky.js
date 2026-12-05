// Gradient sky as the scene background, with fog tinted to the horizon colour (spec 5.2).
import { Color, FogExp2 } from './vendor/three-slim.js';
import { createSkyTexture } from './textures/sky.js';

export function applySky(scene, recipe) {
  scene.background = createSkyTexture({
    top: recipe.skyTop,
    horizon: recipe.skyHorizon,
    motif: recipe.skyMotif,
    seed: recipe.skyTop ^ recipe.skyHorizon,
  });
  scene.fog = new FogExp2(recipe.skyHorizon, recipe.fogDensity);
}

// Battle arenas never show the sky (the camera looks down at the ground), so a flat horizon colour is enough.
export function applyBattleBackground(scene, recipe) {
  scene.background = new Color(recipe.skyHorizon);
  scene.fog = new FogExp2(recipe.skyHorizon, recipe.fogDensity);
}
