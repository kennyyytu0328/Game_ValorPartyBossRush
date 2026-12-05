import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  FogExp2,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  RingGeometry,
  Scene,
} from '../vendor/three-slim.js';
import { HERO_BY_ID } from '../../../data/heroes.js';
import { BOSS_BY_ID } from '../../../data/bosses.js';
import { createArenaBumpTexture, createSurfaceTexture, createTitleFloorTexture } from '../textures.js';
import { createEnemyModel, createHeroModel } from '../models.js';
import { HUB_SCENE } from '../palette.js';
import {
  initRenderer,
  addBaseLights,
  makeParticles,
  updateParticles,
  animateRigIdle,
  startLoop,
} from './common.js';

// ---- 4. 3D Epic Home / Title Screen Showcase (5 Heroes facing Magma Dragon) ----
export function createTitleShowcase({ container }) {
  const renderer = initRenderer(container, 'showcase-canvas title-3d-canvas');
  if (!renderer) return { active: false, dispose() {} };

  const scene = new Scene();
  scene.background = new Color(HUB_SCENE.sky);
  scene.fog = new FogExp2(HUB_SCENE.sky, 0.024);

  const camera = new PerspectiveCamera(40, 16 / 9, 0.5, 80);
  camera.position.set(0, 6.4, 13.5);
  camera.lookAt(0, 1.8, -1.2);

  addBaseLights(scene, 0xff7b29);

  // 1024px Grand Obsidian & Gold Arcane Sanctuary floor with bump relief
  const titleTex = createTitleFloorTexture();
  const titleBump = createArenaBumpTexture();
  const floor = new Mesh(
    new CircleGeometry(16, 48),
    new MeshStandardMaterial({ map: titleTex, bumpMap: titleBump, bumpScale: 0.14, roughness: 0.78, metalness: 0.14 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const runeRing = new Mesh(
    new RingGeometry(4.8, 5.25, 48),
    new MeshBasicMaterial({
      color: 0xffc847, transparent: true, opacity: 0.5, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    }),
  );
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.03;
  scene.add(runeRing);

  // Textured volcanic basalt spires & glowing golden rune pillars framing the sanctuary
  const spireTex = createSurfaceTexture('magma-rock');
  const rockMat = new MeshStandardMaterial({
    color: 0xcfc2cc, map: spireTex, bumpMap: spireTex, bumpScale: 0.12, emissive: 0xff4500, emissiveMap: spireTex, emissiveIntensity: 0.42, roughness: 0.82, flatShading: true,
  });
  for (const [x, z, s] of [[-9.5, -5.5, 1.9], [9.5, -5.5, 1.9], [-11, 1.5, 1.5], [11, 1.5, 1.5]]) {
    const rock = new Mesh(new DodecahedronGeometry(s, 0), rockMat);
    rock.position.set(x, s * 0.55, z);
    rock.castShadow = true;
    scene.add(rock);
  }
  const pillarMat = new MeshStandardMaterial({ color: 0x5c6b8a, map: createSurfaceTexture('stone'), roughness: 0.75, flatShading: true });
  const crystalMat = new MeshStandardMaterial({ color: 0x5ce6ff, emissive: 0x38bdf8, emissiveIntensity: 1.4, roughness: 0.2 });
  const crystals = [];
  for (const [x, z] of [[-6.8, -1.8], [6.8, -1.8], [-6.2, 3.2], [6.2, 3.2]]) {
    const p = new Mesh(new CylinderGeometry(0.22, 0.34, 1.9, 6), pillarMat);
    p.position.set(x, 0.95, z);
    p.castShadow = true;
    scene.add(p);
    const c = new Mesh(new DodecahedronGeometry(0.32, 0), crystalMat);
    c.position.set(x, 2.35, z);
    scene.add(c);
    crystals.push(c);
  }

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
    for (let i = 0; i < crystals.length; i += 1) {
      crystals[i].position.y = 2.35 + Math.sin(t * 2.4 + i) * 0.14;
      crystals[i].rotation.y = t * 1.2 + i;
    }
    updateParticles(embers, dt, t);
    renderer.render(scene, camera);
  }, scene);

  return { active: true, dispose: stop };
}
