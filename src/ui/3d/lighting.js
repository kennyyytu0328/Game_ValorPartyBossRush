// Shared three-light rig for arenas and showcases: a shadow-casting key, a sky/ground fill and a rim.
// Colours come from the scene recipe; shadow settings match the arena sun this replaces.
import { mixHex } from './palette.js';
import { WHITE } from './constants.js';
import { DirectionalLight, HemisphereLight, PointLight } from './vendor/three-slim.js';

const SUN_POSITION = [9, 16, 10];
const SHADOW_NEAR = 2;
const SHADOW_FAR = 42;
const SHADOW_BIAS = -0.001;
const RIM_POSITION = [-6, 5, -7];
const RIM_DISTANCE = 24;
// The battle arena and the hero turntable ask for a short-range fill (dark scenes only) from the camera side over the hero row, so heroes stay easy to
// pick out while the floor and props beyond keep the scene's dark mood.
const HERO_FILL_POSITION = [0, 4, 7];
const HERO_FILL_DISTANCE = 11;
const HERO_FILL_INTENSITY = 12;
const HERO_FILL_DECAY = 1;
const HERO_FILL_WHITEN = 0.75; // how far the fill colour moves toward white, so role colours keep their hue

export function addSceneLights(target, recipe, { shadowMapSize = 1024, shadowExtent = 12, heroFill = false } = {}) {
  const hemi = new HemisphereLight(recipe.fill.sky, recipe.fill.ground, recipe.fill.intensity);
  target.add(hemi);

  const sun = new DirectionalLight(recipe.key.color, recipe.key.intensity);
  sun.position.set(...(recipe.key.position ?? SUN_POSITION));
  sun.castShadow = true;
  sun.shadow.mapSize.width = shadowMapSize;
  sun.shadow.mapSize.height = shadowMapSize;
  sun.shadow.camera.near = SHADOW_NEAR;
  sun.shadow.camera.far = SHADOW_FAR;
  sun.shadow.camera.left = -shadowExtent;
  sun.shadow.camera.right = shadowExtent;
  sun.shadow.camera.top = shadowExtent;
  sun.shadow.camera.bottom = -shadowExtent;
  sun.shadow.bias = SHADOW_BIAS;
  target.add(sun);

  const rim = new PointLight(recipe.rim.color, recipe.rim.intensity, RIM_DISTANCE);
  rim.position.set(...RIM_POSITION);
  target.add(rim);

  if (heroFill && recipe.tone === 'dark') {
    const heroFill = new PointLight(mixHex(recipe.fill.sky, WHITE, HERO_FILL_WHITEN), HERO_FILL_INTENSITY, HERO_FILL_DISTANCE, HERO_FILL_DECAY);
    heroFill.position.set(...HERO_FILL_POSITION);
    target.add(heroFill);
  }

  return { sun, rim, hemi };
}

// A recipe may carry `phase<N>` lighting overrides: { key?: {color, intensity}, fill?: {sky, ground, intensity},
// rim?: {color, intensity} }. Returns the override for that phase, or null when the recipe has none.
export function phaseLightingOverrides(recipe, phase) {
  return recipe?.[`phase${phase}`] ?? null;
}

// Pushes the overridden values onto the lights from addSceneLights; anything not named stays as it was.
export function applyLightingOverrides({ sun, rim, hemi }, overrides) {
  if (!overrides) return;
  const { key, fill, rim: rimOverride } = overrides;
  if (key?.color !== undefined) sun.color.setHex(key.color);
  if (key?.intensity !== undefined) sun.intensity = key.intensity;
  if (fill?.sky !== undefined) hemi.color.setHex(fill.sky);
  if (fill?.ground !== undefined) hemi.groundColor.setHex(fill.ground);
  if (fill?.intensity !== undefined) hemi.intensity = fill.intensity;
  if (rimOverride?.color !== undefined) rim.color.setHex(rimOverride.color);
  if (rimOverride?.intensity !== undefined) rim.intensity = rimOverride.intensity;
}
