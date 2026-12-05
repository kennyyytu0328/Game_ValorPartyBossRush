// Scene budget helpers: count what a tree costs to draw, and release its GPU resources.
const SPRITE_TRIANGLES = 2;
const TRIANGLE_VERTICES = 3;

function materialsOf(node) {
  if (!node.material) return [];
  return Array.isArray(node.material) ? node.material : [node.material];
}

function isDrawn(node) {
  for (let n = node; n; n = n.parent) if (n.visible === false) return false;
  return materialsOf(node).every((m) => m.visible !== false);
}

function triangleCount(node) {
  if (node.isSprite) return SPRITE_TRIANGLES;
  const geo = node.geometry;
  const count = geo?.index ? geo.index.count : geo?.attributes?.position?.count ?? 0;
  return Math.floor(count / TRIANGLE_VERTICES);
}

// Shared overlays (base ring, focus ring and their backings) are marked `userData.sharedOverlay` by the model builder.
function inSharedOverlay(node) {
  for (let n = node; n; n = n.parent) if (n.userData?.sharedOverlay) return true;
  return false;
}

// `excludeOverlays` counts a unit's own model only; the whole-battle budget counts the overlays too.
export function countTree(root, { excludeOverlays = false } = {}) {
  const total = { meshes: 0, triangles: 0, shadowCasters: 0 };
  root.traverse((node) => {
    if (!(node.isMesh || node.isSprite) || !isDrawn(node)) return;
    if (excludeOverlays && inSharedOverlay(node)) return;
    total.meshes += 1;
    total.triangles += triangleCount(node);
    if (node.castShadow) total.shadowCasters += 1;
  });
  return total;
}

// Textures are cached and shared across rigs, so they are deliberately left alone.
export function disposeTree(root) {
  const seen = new Set();
  const release = (resource) => {
    if (!resource || seen.has(resource)) return;
    seen.add(resource);
    resource.dispose();
  };
  root.traverse((node) => {
    release(node.geometry);
    materialsOf(node).forEach(release);
  });
}

// WebGLRenderer.dispose() frees what three.js uploaded but leaves the WebGL context itself (and the few objects three
// creates at startup) alive until the garbage collector reaches the canvas. Losing the context on purpose hands the GPU
// memory back at once, so the browser never has to force-lose a context that is still on screen.
export function disposeRenderer(renderer) {
  renderer.dispose();
  renderer.forceContextLoss();
}
