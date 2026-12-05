// Shared three-light rig for arenas and showcases: a shadow-casting key, a sky/ground fill and a rim.
// Colours come from the scene recipe; shadow settings match the arena sun this replaces.
import { DirectionalLight, HemisphereLight, PointLight } from './vendor/three-slim.js';

const SUN_POSITION = [9, 16, 10];
const SHADOW_NEAR = 2;
const SHADOW_FAR = 42;
const SHADOW_BIAS = -0.001;
const RIM_POSITION = [-6, 5, -7];
const RIM_DISTANCE = 24;

export function addSceneLights(target, recipe, { shadowMapSize = 1024, shadowExtent = 12 } = {}) {
  const hemi = new HemisphereLight(recipe.fill.sky, recipe.fill.ground, recipe.fill.intensity);
  target.add(hemi);

  const sun = new DirectionalLight(recipe.key.color, recipe.key.intensity);
  sun.position.set(...SUN_POSITION);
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

  return { sun, rim, hemi };
}
