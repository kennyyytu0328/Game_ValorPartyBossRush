import {
  AdditiveBlending,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
} from '../vendor/three-slim.js';
import { HERO_BY_ID } from '../../../data/heroes.js';
import { BOSS_BY_ID } from '../../../data/bosses.js';
import { createEnemyModel, createHeroModel } from '../models.js';
import { TITLE_LOOK } from '../appearance.js';
import { sceneRecipe } from '../scene-recipes.js';
import { applySky } from '../sky.js';
import { addSceneLights } from '../lighting.js';
import { addHubFloor } from './hub.js';
import { buildProps, stepProps } from '../scenery-parts.js';
import {
  initRenderer,
  makeParticles,
  updateParticles,
  animateRigIdle,
  startLoop,
} from './common.js';

const FLOOR_RADIUS = 16;
const TITLE_SHADOW_EXTENT = 14;

// ---- 4. 3D Epic Home / Title Screen Showcase (5 Heroes facing Magma Dragon) ----
export function createTitleShowcase({ container }) {
  const renderer = initRenderer(container, 'showcase-canvas title-3d-canvas');
  if (!renderer) return { active: false, dispose() {} };

  const recipe = sceneRecipe('hub');
  const scene = new Scene();
  applySky(scene, recipe);

  const camera = new PerspectiveCamera(40, 16 / 9, 0.5, 80);
  camera.position.set(0, 6.4, 13.5);
  camera.lookAt(0, 1.8, -1.2);

  addSceneLights(scene, recipe, { shadowExtent: TITLE_SHADOW_EXTENT });

  // 1024px Grand Obsidian & Gold Arcane Sanctuary floor with bump relief
  addHubFloor(scene, { radius: FLOOR_RADIUS });

  const runeRing = new Mesh(
    new RingGeometry(4.8, 5.25, 48),
    new MeshBasicMaterial({
      color: recipe.ringColor, transparent: true, opacity: 0.5, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    }),
  );
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.03;
  scene.add(runeRing);

  // Stone, crystals and floating lanterns framing the sanctuary, all in the hub recipe's colours
  const props = buildProps(scene, TITLE_LOOK.props, recipe);

  // Towering 3D Magma Dragon looming in the background
  const dragonDef = BOSS_BY_ID['magma-dragon'];
  const dragon = createEnemyModel({ id: 'magma-dragon', kind: 'boss', def: dragonDef }, 'magma-dragon');
  dragon.root.position.set(0, 0, -4.6);
  dragon.root.scale.setScalar(1.22);
  scene.add(dragon.root);

  // 5 iconic starter heroes standing in heroic V-formation facing the dragon
  const heroSpecs = [
    ['shield-knight', -1.5, 2.2],
    ['flame-swordsman', 1.5, 2.2],
    ['star-mage', -3.4, 3.6],
    ['gale-ranger', 0, 3.9],
    ['dawn-priest', 3.4, 3.6],
  ];
  const heroes = [];
  heroSpecs.forEach(([id, x, z], i) => {
    const def = HERO_BY_ID[id];
    if (!def) return;
    const rig = createHeroModel(def);
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = Math.PI;
    scene.add(rig.root);
    heroes.push({ rig, phase: i * 1.15 });
  });

  const embers = makeParticles(0xffb733, 64, 22, 16, 6.5);
  scene.add(embers.points);

  const stop = startLoop(container, renderer, camera, (dt, t) => {
    runeRing.rotation.z = t * 0.12;
    camera.position.x = Math.sin(t * 0.28) * 2.2;
    camera.position.y = 6.2 + Math.cos(t * 0.22) * 0.35;
    camera.lookAt(0, 1.75, -1.2);
    animateRigIdle(dragon, t, 0);
    // Subtle majestic dragon wing flap
    dragon.leftArm.rotation.z = Math.sin(t * 2.2) * 0.22;
    dragon.rightArm.rotation.z = -Math.sin(t * 2.2) * 0.22;
    for (const h of heroes) animateRigIdle(h.rig, t, h.phase);
    stepProps(props, t);
    updateParticles(embers, dt, t);
    renderer.render(scene, camera);
  }, scene);

  return { active: true, dispose: stop };
}
