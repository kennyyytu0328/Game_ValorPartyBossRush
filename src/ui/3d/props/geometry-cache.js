// Merged prop geometry is deterministic, so it is built once per scene and reused when the same arena is
// entered again. Geometry is shared between builds; materials and meshes never are. disposeTree releases a
// geometry's GPU buffers when a battle ends, and three.js uploads them again the next time a mesh that still
// holds the geometry is rendered. The cache keeps the newest MAX_CACHED_SCENES scenes (by recipe) and drops
// the rest, so only a few arenas' worth of vertex data stays in memory.
import { requireRecipe } from '../scene-recipes.js';

const MAX_CACHED_SCENES = 3;
const scenes = new Map();

export const keyOf = (kind, params) => `${kind}:${JSON.stringify(params)}`;

// Returns build()'s result, remembered under (recipe, key). A build without a recipe throws.
export function cachedBuild(recipe, key, build) {
  requireRecipe(recipe, key.split(':')[0]);
  const entries = scenes.get(recipe) ?? new Map();
  scenes.delete(recipe);
  scenes.set(recipe, entries);
  if (scenes.size > MAX_CACHED_SCENES) scenes.delete(scenes.keys().next().value);
  if (!entries.has(key)) entries.set(key, build());
  return entries.get(key);
}

export const cachedSceneCount = () => scenes.size;
export const clearGeometryCache = () => scenes.clear();
export { MAX_CACHED_SCENES };
