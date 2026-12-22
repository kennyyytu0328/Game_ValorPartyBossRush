import {
  AdditiveBlending,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
} from '../vendor/three-slim.js';
import { HERO_BY_ID } from '../../../data/heroes.js';
import { BOSS_BY_ID } from '../../../data/bosses.js';
import { createEnemyModel, createHeroModel } from '../models.js';
import { HUB_SCENE, ROLE_HEX, roleBackdrop } from '../palette.js';
import { bossLook } from '../appearance.js';
import { sceneRecipe } from '../scene-recipes.js';
import { applySky } from '../sky.js';
import { addSceneLights } from '../lighting.js';
import { addScenery, propsOutside } from './scenery.js';
import { addHubFloor, brightRecipe, roleRecipe } from './hub.js';
import { makePedestal, pedestalDepth } from './pedestal.js';
import {
  bossTheme,
  initRenderer,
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
const PEDESTAL_HEIGHT = 0.28;
// The pedestal's top is at ground level; the floor and scenery drop to meet the foot of its plinth.
const PEDESTAL_DROP = pedestalDepth(PEDESTAL_HEIGHT);
const BOSS_SCENERY_CLEAR_RADIUS = 5;
const HERO_FLOOR_RADIUS = 8;
const TURNTABLE_SHADOW_EXTENT = 10;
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
  // The hub's sky and lights (tinted by role for a hero), brightened, whatever ground a boss stands on.
  const stageColor = isHero ? roleBackdrop(def.role).stage : HUB_SCENE.stage;
  const recipe = brightRecipe(isHero ? roleRecipe(def.role) : sceneRecipe('hub'));
  const scene = new Scene();
  applySky(scene, recipe);

  const camera = new PerspectiveCamera(CAMERA_FOV, 1, 0.5, CAMERA_FAR);
  if (isHero) {
    camera.position.set(0, 2.25, 4.8);
    camera.lookAt(0, 0.98, 0);
  }

  // A hero also gets the camera-side fill, so the face and colours read on the dark hub floor.
  addSceneLights(scene, recipe, { shadowExtent: TURNTABLE_SHADOW_EXTENT, heroFill: isHero });
  // Heroes stand on the hub's sanctuary floor; a boss stands on the ground of its own arena.
  let scenery = null;
  if (isHero) addHubFloor(scene, { radius: HERO_FLOOR_RADIUS, y: -PEDESTAL_DROP });
  else scenery = addScenery(scene, { sceneId: id, props: propsOutside(bossLook(id).props, BOSS_SCENERY_CLEAR_RADIUS), drop: PEDESTAL_DROP });

  const pedestal = new Group();
  scene.add(pedestal);

  const r = isHero ? HERO_PEDESTAL_RADIUS : BOSS_PEDESTAL_RADIUS;
  pedestal.add(makePedestal({ radius: r, height: PEDESTAL_HEIGHT, bodyColor: stageColor, recipe }));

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
    scenery?.update(dt, t);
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
