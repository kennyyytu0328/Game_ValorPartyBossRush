import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  FogExp2,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  RingGeometry,
  Scene,
  TorusGeometry,
  Vector2,
} from '../vendor/three-slim.js';
import { dimLockedRig } from '../rig-dim.js';
import { BOSS_BY_ID } from '../../../data/bosses.js';
import { GROUND_THEMES, createArenaBumpTexture, createArenaGroundTexture, createSurfaceTexture } from '../textures.js';
import { createEnemyModel } from '../models.js';
import { chapterScene } from '../palette.js';
import { chapterLook } from '../appearance.js';
import {
  bossTheme,
  initRenderer,
  addBaseLights,
  makeParticles,
  updateParticles,
  animateRigIdle,
  startLoop,
} from './common.js';

// ---- 1. 3D Map Diorama (Chapter 1 Mist Forest / Chapter 2 Lava Cavern / Chapter 3 Frost Tundra) ----
export function createMapShowcase({ container, nodes, chapter = 1, onSelect }) {
  const renderer = initRenderer(container, 'showcase-canvas');
  if (!renderer) return { active: false, dispose() {} };

  const look = chapterLook(chapter).map;
  const skyHex = chapterScene(chapter).sky;
  const scene = new Scene();
  scene.background = new Color(skyHex);
  scene.fog = new FogExp2(skyHex, 0.032);

  const camera = new PerspectiveCamera(36, 2.5, 0.5, 60);
  camera.position.set(0, 6.2, 12.2);
  camera.lookAt(0, 1.3, -0.5);

  addBaseLights(scene, look.rimColor);

  // Stylized textured island floor
  const floorTex = createArenaGroundTexture(look.groundKey);
  const floorBump = createArenaBumpTexture(GROUND_THEMES[look.groundKey]?.layout);
  const floor = new Mesh(
    new PlaneGeometry(34, 16),
    new MeshStandardMaterial({ map: floorTex, bumpMap: floorBump, bumpScale: 0.1, roughness: 0.88 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Decorative background trees/rocks, volcanic basalt/magma spires, or glacier crystals
  const rockTex = createSurfaceTexture(look.rockTexture);
  const crownTex = look.crownTexture === 'rock' ? rockTex : createSurfaceTexture(look.crownTexture);
  const rockMat = new MeshStandardMaterial({
    color: look.rockColor, map: rockTex, bumpMap: rockTex, bumpScale: 0.1, roughness: 0.88, flatShading: true,
  });
  const topMat = new MeshStandardMaterial({
    color: look.crownColor,
    map: crownTex,
    emissive: look.crownEmissive,
    emissiveIntensity: look.crownEmissiveIntensity,
    roughness: 0.78,
    flatShading: true,
  });
  for (const [x, z, s] of [[-9.5, -3.5, 1.1], [-3.2, -4.6, 1.2], [3.2, -4.6, 1.2], [9.5, -3.5, 1.1]]) {
    const rock = new Mesh(new DodecahedronGeometry(0.9 * s, 0), rockMat);
    rock.position.set(x, 0.4 * s, z);
    scene.add(rock);
    const crown = new Mesh(new DodecahedronGeometry(1.1 * s, 0), topMat);
    crown.position.set(x + 0.6, 1.8 * s, z - 0.6);
    scene.add(crown);
  }

  const positions = [-6.2, 0, 6.2];
  const entries = [];
  const hitboxes = [];

  // Glowing path connectors between stages
  for (let i = 0; i < positions.length - 1; i += 1) {
    const unlocked = nodes[i + 1]?.status !== 'locked';
    const path = new Mesh(
      new PlaneGeometry(4.4, 0.42),
      new MeshBasicMaterial({
        color: unlocked ? 0xffc83d : 0x3b4a6b,
        transparent: true,
        opacity: unlocked ? 0.65 : 0.35,
      }),
    );
    path.rotation.x = -Math.PI / 2;
    path.position.set((positions[i] + positions[i + 1]) / 2, 0.04, 0);
    scene.add(path);
  }

  nodes.forEach((node, idx) => {
    const x = positions[idx] ?? 0;
    const theme = bossTheme(node.bossId);
    const locked = node.status === 'locked';
    const cleared = node.status === 'cleared';

    const pedestal = new Group();
    pedestal.position.set(x, 0, 0);
    scene.add(pedestal);

    const base = new Mesh(
      new CylinderGeometry(2.15, 2.45, 0.45, 12),
      new MeshStandardMaterial({ color: locked ? 0x262e42 : theme.floor, roughness: 0.8, flatShading: true }),
    );
    base.position.y = 0.22;
    base.receiveShadow = true;
    pedestal.add(base);

    const ringColor = locked ? 0x4b5563 : cleared ? 0x5fd48a : 0xffb23e;
    const ringMat = new MeshBasicMaterial({
      color: ringColor, transparent: true, opacity: locked ? 0.3 : 0.85, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
    });
    const ring = new Mesh(new RingGeometry(2.05, 2.32, 32), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.47;
    pedestal.add(ring);

    const bossDef = BOSS_BY_ID[node.bossId];
    const rig = createEnemyModel({ id: node.bossId, kind: 'boss', def: bossDef }, node.bossId);
    rig.root.position.set(0, 0.45, 0);
    rig.root.scale.setScalar(0.82);
    rig.baseRing.visible = false;
    if (locked) dimLockedRig(rig);
    pedestal.add(rig.root);

    // Cleared golden crown ring floating above boss
    let crownRing = null;
    if (cleared) {
      crownRing = new Mesh(
        new TorusGeometry(0.65, 0.07, 6, 18),
        new MeshBasicMaterial({ color: 0xffd15c }),
      );
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.y = 3.7;
      pedestal.add(crownRing);
    }

    const hit = new Mesh(
      new CylinderGeometry(2.1, 2.1, 3.8, 8),
      new MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 1.9;
    hit.userData = { bossId: node.bossId, locked };
    pedestal.add(hit);
    hitboxes.push(hit);

    entries.push({ node, pedestal, rig, ring, ringMat, crownRing, baseX: x, hovered: false });
  });

  const particles = makeParticles(look.particleColor, 48, 22, 8, 4.2);
  scene.add(particles.points);

  const raycaster = new Raycaster();
  const pointer = new Vector2();
  const canvas = renderer.domElement;

  const pick = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitboxes, false);
    return hits[0]?.object?.userData ?? null;
  };

  const onMove = (e) => {
    const hit = pick(e);
    canvas.style.cursor = hit && !hit.locked ? 'pointer' : 'default';
    for (const item of entries) item.hovered = Boolean(hit && !hit.locked && hit.bossId === item.node.bossId);
  };
  const onDown = (e) => {
    const hit = pick(e);
    if (hit && !hit.locked && onSelect) onSelect(hit.bossId);
  };
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);

  const stop = startLoop(container, renderer, camera, (dt, t) => {
    camera.position.x = Math.sin(t * 0.35) * 0.45;
    camera.lookAt(0, 1.35, -0.3);
    updateParticles(particles, dt, t);
    for (let i = 0; i < entries.length; i += 1) {
      const it = entries[i];
      if (it.node.status !== 'locked') animateRigIdle(it.rig, t, i * 1.7);
      const targetScale = it.hovered ? 0.92 : 0.82;
      it.rig.root.scale.x += (targetScale - it.rig.root.scale.x) * Math.min(1, dt * 10);
      it.rig.root.scale.y = it.rig.root.scale.x;
      it.rig.root.scale.z = it.rig.root.scale.x;
      it.rig.root.rotation.y = Math.sin(t * 0.6 + i) * 0.25 + (it.hovered ? Math.sin(t * 3) * 0.15 : 0);
      if (it.crownRing) it.crownRing.rotation.z = t * 1.4;
    }
    renderer.render(scene, camera);
  }, scene);

  return {
    active: true,
    dispose() {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      stop();
    },
  };
}
