import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
} from '../vendor/three-slim.js';
import { HERO_BY_ID } from '../../../data/heroes.js';
import { BOSS_BY_ID } from '../../../data/bosses.js';
import { createEnemyModel, createHeroModel } from '../models.js';
import { ROLE_HEX, chapterScene, roleBackdrop } from '../palette.js';
import {
  bossTheme,
  initRenderer,
  addBaseLights,
  makeParticles,
  updateParticles,
  animateRigIdle,
  startLoop,
} from './common.js';
import { frameBoss, measureRig } from './framing.js';
import { disposeRenderer } from '../budget.js';

const CAMERA_FOV = 34;
const CAMERA_FAR = 40;
const PEDESTAL_RING_OUTER = 1.02;
const BOSS_PEDESTAL_RADIUS = 2.3;
const HERO_PEDESTAL_RADIUS = 1.25;
// How far the boss pedestal's ring reaches on the floor; the framing must keep it in view.
export const BOSS_FLOOR_REACH = BOSS_PEDESTAL_RADIUS * PEDESTAL_RING_OUTER;

// ---- 3. 3D Single-Unit Turntable Showcase (Heroes & Boss Info) ----
export function createTurntableShowcase({ container, kind, id }) {
  const renderer = initRenderer(container, 'showcase-canvas');
  if (!renderer) return { active: false, dispose() {} };

  const isHero = kind === 'hero';
  const def = isHero ? HERO_BY_ID[id] : BOSS_BY_ID[id];
  if (!def) {
    disposeRenderer(renderer);
    renderer.domElement.remove();
    return { active: false, dispose() {} };
  }

  const accent = isHero ? (ROLE_HEX[def.role] ?? 0x60a5fa) : bossTheme(id).ring;
  const backdrop = isHero ? roleBackdrop(def.role) : chapterScene(def.chapter);
  const scene = new Scene();
  scene.background = new Color(backdrop.sky);

  const camera = new PerspectiveCamera(CAMERA_FOV, 1, 0.5, CAMERA_FAR);
  if (isHero) {
    camera.position.set(0, 2.25, 4.8);
    camera.lookAt(0, 0.98, 0);
  }

  addBaseLights(scene, accent);

  const pedestal = new Group();
  scene.add(pedestal);

  const r = isHero ? HERO_PEDESTAL_RADIUS : BOSS_PEDESTAL_RADIUS;
  const base = new Mesh(
    new CylinderGeometry(r, r * 1.15, 0.28, 24),
    new MeshStandardMaterial({ color: backdrop.stage, roughness: 0.7, flatShading: true }),
  );
  base.position.y = -0.14;
  base.receiveShadow = true;
  pedestal.add(base);

  const ring = new Mesh(
    new RingGeometry(r * 0.82, r * 1.02, 32),
    new MeshBasicMaterial({
      color: accent, transparent: true, opacity: 0.72, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  pedestal.add(ring);

  const rig = isHero
    ? createHeroModel(def)
    : createEnemyModel({ id, kind: 'boss', def }, id);
  rig.baseRing.visible = false;
  pedestal.add(rig.root);
  if (!isHero) {
    const { top, reach } = measureRig(rig.root);
    const frame = frameBoss({ top: Math.max(top, rig.headHeight), reach, floorReach: BOSS_FLOOR_REACH, fov: CAMERA_FOV, far: CAMERA_FAR });
    camera.position.set(...frame.position);
    camera.lookAt(...frame.target);
  }

  const particles = makeParticles(accent, 22, r * 3, r * 3, isHero ? 2.6 : 4.2);
  scene.add(particles.points);

  let rotY = 0;
  let dragging = false;
  let lastX = 0;
  const canvas = renderer.domElement;
  canvas.style.cursor = 'grab';
  const onDown = (e) => { dragging = true; lastX = e.clientX; canvas.style.cursor = 'grabbing'; };
  const onMove = (e) => {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * 0.012;
    lastX = e.clientX;
  };
  const onUp = () => { dragging = false; canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerdown', onDown);
  globalThis.addEventListener('pointermove', onMove);
  globalThis.addEventListener('pointerup', onUp);

  const stop = startLoop(container, renderer, camera, (dt, t) => {
    if (!dragging) rotY += dt * 0.45;
    pedestal.rotation.y = rotY;
    animateRigIdle(rig, t, 0);
    updateParticles(particles, dt, t);
    renderer.render(scene, camera);
  }, scene);

  return {
    active: true,
    dispose() {
      canvas.removeEventListener('pointerdown', onDown);
      globalThis.removeEventListener('pointermove', onMove);
      globalThis.removeEventListener('pointerup', onUp);
      stop();
    },
  };
}
