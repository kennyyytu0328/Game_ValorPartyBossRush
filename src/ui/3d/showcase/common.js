import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  PCFSoftShadowMap,
  Points,
  PointsMaterial,
  SRGBColorSpace,
  WebGLRenderer,
} from '../vendor/three-slim.js';
import { createGlowTexture } from '../textures.js';
import { disposeRenderer, disposeTree } from '../budget.js';
import { stepOrbitals } from '../unit-step.js';

export const BOSS_THEME = {
  'stone-golem': { floor: 0x3b7346, ring: 0x5ce6ff },
  'spore-king': { floor: 0x382866, ring: 0x52ffc8 },
  'goblin-chief': { floor: 0x6b3d28, ring: 0xff7b36 },
  'lava-colossus': { floor: 0x5c2620, ring: 0xff6b2b },
  'flame-shaman': { floor: 0x611c2b, ring: 0xffb733 },
  'magma-dragon': { floor: 0x4a1414, ring: 0xff4500 },
  'frost-yeti': { floor: 0x2e4d6e, ring: 0x7dd3fc },
  'ice-lich': { floor: 0x1e2e5c, ring: 0x67e8f9 },
  'frost-wyrm': { floor: 0x1b3b5c, ring: 0x5eead4 },
  'abyss-gargoyle': { floor: 0x3a2060, ring: 0xc084fc },
  'abyss-assassin': { floor: 0x2e1650, ring: 0xe879f9 },
  'void-mage': { floor: 0x1a0b30, ring: 0xd946ef },
  'temple-warden': { floor: 0x4a4636, ring: 0xf2c94c },
  'storm-hawk-knight': { floor: 0x2e4a66, ring: 0x7fd4f0 },
  'fallen-angel': { floor: 0x3a3060, ring: 0xffe28a },
  'coral-crab': { floor: 0x1c4a52, ring: 0xff8fa0 },
  'abyss-siren': { floor: 0x1a3e56, ring: 0x5ae0ff },
  'abyss-leviathan': { floor: 0x0e2c44, ring: 0x6ab8ff },
  'bog-crocodile': { floor: 0x3a3622, ring: 0xc8e65a },
  'sticky-slime': { floor: 0x2c3a2a, ring: 0x9ef0c0 },
  'plague-matron': { floor: 0x383a1e, ring: 0xd8e84a },
};

export function bossTheme(bossId) {
  const theme = BOSS_THEME[bossId];
  if (!theme) throw new Error(`missing appearance: boss theme ${bossId}`);
  return theme;
}

export function initRenderer(container, className) {
  if (!container || typeof globalThis.document === 'undefined') return null;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    return null;
  }
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.domElement.className = className;
  container.append(renderer.domElement);
  return renderer;
}

// A recipe with a sky motif, for the showcases that paint a sky; battle recipes carry none.
export const withSkyMotif = (recipe, skyMotif) => ({ ...recipe, skyMotif });

export function makeParticles(colorHex, count, spreadX, spreadZ, maxY) {
  const geo = new BufferGeometry();
  const pos = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = (Math.random() - 0.5) * spreadX;
    pos[i * 3 + 1] = 0.3 + Math.random() * maxY;
    pos[i * 3 + 2] = (Math.random() - 0.5) * spreadZ;
    phases[i] = Math.random() * Math.PI * 2;
  }
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const mat = new PointsMaterial({
    size: 0.35,
    map: createGlowTexture(),
    color: colorHex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  return { points: new Points(geo, mat), phases, maxY };
}

export function updateParticles(p, dt, t) {
  const attr = p.points.geometry.getAttribute('position');
  for (let i = 0; i < p.phases.length; i += 1) {
    let y = attr.getY(i) + dt * 0.38;
    if (y > p.maxY) y = 0.25;
    const x = attr.getX(i) + Math.sin(t * 1.1 + p.phases[i]) * dt * 0.2;
    attr.setXYZ(i, x, y, attr.getZ(i));
  }
  attr.needsUpdate = true;
}

export function animateRigIdle(rig, t, phase = 0) {
  rig.body.position.y = Math.sin(t * 2.8 + phase) * 0.06;
  rig.rightArm.rotation.x = Math.sin(t * 2.2 + phase) * 0.14;
  rig.leftArm.rotation.x = -Math.sin(t * 2.2 + phase) * 0.14;
  stepOrbitals(rig, t);
  rig.idle?.(t);
}

// Passing the scene lets the returned stop function release its geometry and materials as well.
export function startLoop(container, renderer, camera, onFrame, scene = null) {
  let disposed = false;
  let rafId = null;
  let last = globalThis.performance.now();
  let elapsed = 0;

  const resize = () => {
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 240;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  const ro = typeof globalThis.ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(container);

  const tick = (now) => {
    if (disposed) return;
    rafId = globalThis.requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt;
    onFrame(dt, elapsed);
  };
  rafId = globalThis.requestAnimationFrame(tick);

  return () => {
    disposed = true;
    if (rafId !== null) globalThis.cancelAnimationFrame(rafId);
    if (ro) ro.disconnect();
    if (scene) disposeTree(scene);
    disposeRenderer(renderer);
    renderer.domElement.remove();
  };
}
