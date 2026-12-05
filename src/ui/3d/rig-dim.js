// Dims a boss rig into a dark silhouette (used for locked map nodes).
export const LOCKED_DIM_FACTOR = 0.32;
// Emissive glow is switched off entirely so glowing parts read as part of the silhouette.
export const LOCKED_EMISSIVE_INTENSITY = 0;

export function dimLockedRig(rig) {
  const seen = new Set();
  rig.root.traverse((node) => {
    // Sprites have no emissive to switch off, so glow sprites are hidden outright.
    if (node.userData?.isGlow) node.visible = false;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of mats) {
      if (!material || seen.has(material)) continue;
      seen.add(material);
      material.color?.multiplyScalar(LOCKED_DIM_FACTOR);
      if (material.emissive) material.emissiveIntensity = LOCKED_EMISSIVE_INTENSITY;
    }
  });
}
