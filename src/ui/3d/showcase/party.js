import {
  AdditiveBlending,
  CircleGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
  Vector3,
} from '../vendor/three-slim.js';
import { HERO_BY_ID } from '../../../data/heroes.js';
import { orderParty } from '../../../game/party.js';
import { createHeroModel } from '../models.js';
import { HUB_SCENE } from '../palette.js';
import { bossLook } from '../appearance.js';
import { sceneRecipe } from '../scene-recipes.js';
import { applySky } from '../sky.js';
import { addSceneLights } from '../lighting.js';
import { disposeTree } from '../budget.js';
import { addScenery, propsOutside } from './scenery.js';
import { brightRecipe } from './hub.js';
import { makePedestal, pedestalDepth } from './pedestal.js';
import {
  bossTheme,
  initRenderer,
  makeParticles,
  updateParticles,
  animateRigIdle,
  startLoop,
} from './common.js';

const STAGE_RADIUS = 4.8;
const STAGE_HEIGHT = 0.35;
// The platform's top is at ground level; the scenery drops to meet the foot of its plinth.
const STAGE_DROP = pedestalDepth(STAGE_HEIGHT);
const STAGE_CLEAR_RADIUS = 5.8;
const PARTY_SHADOW_EXTENT = 9;

// ---- 2. 3D Party Squad Formation Stage ----
export function createPartyShowcase({ container, bossId }) {
  // Everything that can throw on an unknown boss is resolved before the renderer exists, so a throw cannot leak it.
  const theme = bossTheme(bossId);
  const arenaProps = propsOutside(bossLook(bossId).props, STAGE_CLEAR_RADIUS);
  sceneRecipe(bossId);
  const renderer = initRenderer(container, 'showcase-canvas');
  if (!renderer) return { active: false, setParty() {}, dispose() {} };

  // The hub's sky and lights, brightened like the turntables, on the boss's own ground and props for identity.
  const recipe = brightRecipe(sceneRecipe('hub'));
  const scene = new Scene();
  applySky(scene, recipe);

  const camera = new PerspectiveCamera(35, 2.4, 0.5, 50);
  camera.position.set(0, 4.4, 8.6);
  camera.lookAt(0, 1.05, 0);

  addSceneLights(scene, recipe, { shadowExtent: PARTY_SHADOW_EXTENT });
  // The platform stands on the ground of the boss's own arena: its painted ground and props round the edge.
  const scenery = addScenery(scene, { sceneId: bossId, props: arenaProps, drop: STAGE_DROP });

  // Circular staging platform with a plinth, trim band and a curb of stone blocks
  scene.add(makePedestal({ radius: STAGE_RADIUS, height: STAGE_HEIGHT, bodyColor: HUB_SCENE.stage, recipe }));

  const outerRing = new Mesh(
    new RingGeometry(4.3, 4.65, 40),
    new MeshBasicMaterial({
      color: theme.ring, transparent: true, opacity: 0.55, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    }),
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.02;
  scene.add(outerRing);

  const squadGroup = new Group();
  scene.add(squadGroup);

  const particles = makeParticles(theme.ring, 36, 10, 6, 3.6);
  scene.add(particles.points);

  const slots = [
    new Vector3(-2.6, 0, -0.45),
    new Vector3(-1.3, 0, 0.45),
    new Vector3(0, 0, -0.25),
    new Vector3(1.3, 0, 0.45),
    new Vector3(2.6, 0, -0.45),
  ];

  // Empty glowing slot markers
  for (const pos of slots) {
    const pad = new Mesh(
      new CircleGeometry(0.68, 20),
      new MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.25, side: DoubleSide }),
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(pos.x, 0.015, pos.z);
    scene.add(pad);
  }

  let activeRigs = [];
  let dragRotY = 0;
  let dragging = false;
  let lastX = 0;

  const canvas = renderer.domElement;
  canvas.style.cursor = 'grab';
  const onDown = (e) => { dragging = true; lastX = e.clientX; canvas.style.cursor = 'grabbing'; };
  const onMove = (e) => {
    if (!dragging) return;
    dragRotY += (e.clientX - lastX) * 0.01;
    lastX = e.clientX;
  };
  const onUp = () => { dragging = false; canvas.style.cursor = 'grab'; };
  canvas.addEventListener('pointerdown', onDown);
  globalThis.addEventListener('pointermove', onMove);
  globalThis.addEventListener('pointerup', onUp);

  function setParty(heroIds) {
    for (const item of activeRigs) {
      squadGroup.remove(item.rig.root);
      disposeTree(item.rig.root);
    }
    activeRigs = [];
    const ordered = orderParty(heroIds);
    ordered.forEach((id, i) => {
      const def = HERO_BY_ID[id];
      if (!def) return;
      const rig = createHeroModel(def);
      const pos = slots[i] ?? new Vector3(0, 0, 0);
      rig.root.position.copy(pos);
      rig.root.scale.setScalar(1.08);
      squadGroup.add(rig.root);
      activeRigs.push({ rig, pop: 1, phase: i * 1.1 });
    });
  }

  const stop = startLoop(container, renderer, camera, (dt, t) => {
    outerRing.rotation.z = t * 0.22;
    squadGroup.rotation.y += (dragRotY - squadGroup.rotation.y) * Math.min(1, dt * 8);
    if (!dragging) dragRotY *= Math.max(0, 1 - dt * 1.5);
    updateParticles(particles, dt, t);
    scenery.update(dt, t);
    for (const item of activeRigs) {
      if (item.pop > 0) {
        item.pop = Math.max(0, item.pop - dt * 4.5);
        item.rig.root.scale.setScalar(1.08 * (1 - item.pop * 0.45));
      }
      animateRigIdle(item.rig, t, item.phase);
    }
    renderer.render(scene, camera);
  }, scene);

  return {
    active: true,
    setParty,
    dispose() {
      canvas.removeEventListener('pointerdown', onDown);
      globalThis.removeEventListener('pointermove', onMove);
      globalThis.removeEventListener('pointerup', onUp);
      stop();
    },
  };
}
