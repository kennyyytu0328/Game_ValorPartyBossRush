// 3D Showcase scenes for non-battle screens:
// 1. createMapShowcase: 3D Mist Forest diorama with all 3 bosses on connected pedestals (clickable!)
// 2. createPartyShowcase: Live 3D 5-hero squad formation stage that updates as you pick/unpick heroes
// 3. createTurntableShowcase: Interactive drag-to-rotate 3D pedestal for a single Hero or Boss
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  Float32BufferAttribute,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Raycaster,
  RingGeometry,
  SRGBColorSpace,
  Scene,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from './vendor/three-slim.js';
import { HERO_BY_ID } from '../../data/heroes.js';
import { BOSS_BY_ID } from '../../data/bosses.js';
import { orderParty } from '../../game/party.js';
import {
  createArenaBumpTexture,
  createArenaGroundTexture,
  createGlowTexture,
  createSurfaceTexture,
  createTitleFloorTexture,
} from './textures.js';
import { createEnemyModel, createHeroModel } from './models.js';
import { HUB_SCENE, ROLE_HEX, chapterScene, roleBackdrop } from './palette.js';

const BOSS_THEME = {
  'stone-golem': { floor: 0x3b7346, ring: 0x5ce6ff, light: 0xffe6a3 },
  'spore-king': { floor: 0x382866, ring: 0x52ffc8, light: 0x8dffcf },
  'goblin-chief': { floor: 0x6b3d28, ring: 0xff7b36, light: 0xffa654 },
  'lava-colossus': { floor: 0x5c2620, ring: 0xff6b2b, light: 0xffaa55 },
  'flame-shaman': { floor: 0x611c2b, ring: 0xffb733, light: 0xffcc66 },
  'magma-dragon': { floor: 0x4a1414, ring: 0xff4500, light: 0xffd152 },
  'frost-yeti': { floor: 0x2e4d6e, ring: 0x7dd3fc, light: 0xbae6fd },
  'ice-lich': { floor: 0x1e2e5c, ring: 0x67e8f9, light: 0xa5f3fc },
  'frost-wyrm': { floor: 0x1b3b5c, ring: 0x5eead4, light: 0x99f6e4 },
};

function initRenderer(container, className) {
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

function addBaseLights(scene, accentHex = 0x5ce6ff) {
  scene.add(new HemisphereLight(0xc9e4ff, 0x1e293b, 1.05));
  scene.add(new AmbientLight(0xffffff, 0.25));
  const sun = new DirectionalLight(0xfff1d6, 1.5);
  sun.position.set(6, 12, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 512;
  sun.shadow.mapSize.height = 512;
  scene.add(sun);

  const rim = new PointLight(accentHex, 1.6, 18);
  rim.position.set(-5, 4, -5);
  scene.add(rim);
  return { sun, rim };
}

function makeParticles(colorHex, count, spreadX, spreadZ, maxY) {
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

function updateParticles(p, dt, t) {
  const attr = p.points.geometry.getAttribute('position');
  for (let i = 0; i < p.phases.length; i += 1) {
    let y = attr.getY(i) + dt * 0.38;
    if (y > p.maxY) y = 0.25;
    const x = attr.getX(i) + Math.sin(t * 1.1 + p.phases[i]) * dt * 0.2;
    attr.setXYZ(i, x, y, attr.getZ(i));
  }
  attr.needsUpdate = true;
}

function animateRigIdle(rig, t, phase = 0) {
  rig.body.position.y = Math.sin(t * 2.8 + phase) * 0.06;
  rig.rightArm.rotation.x = Math.sin(t * 2.2 + phase) * 0.14;
  rig.leftArm.rotation.x = -Math.sin(t * 2.2 + phase) * 0.14;
  for (let i = 0; i < rig.orbitals.length; i += 1) {
    const o = rig.orbitals[i];
    if (o.userData.orbitRadius) {
      const a = o.userData.orbitAngle + t * 1.4;
      o.position.x = Math.cos(a) * o.userData.orbitRadius;
      o.position.z = Math.sin(a) * o.userData.orbitRadius;
      o.position.y = 1.65 + Math.sin(t * 3 + i) * 0.2;
    } else {
      o.rotation.y = t * 2 + i;
    }
  }
}

function startLoop(container, renderer, camera, onFrame) {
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
    renderer.dispose();
    renderer.domElement.remove();
  };
}

// ---- 1. 3D Map Diorama (Chapter 1 Mist Forest / Chapter 2 Lava Cavern / Chapter 3 Frost Tundra) ----
export function createMapShowcase({ container, nodes, chapter = 1, onSelect }) {
  const renderer = initRenderer(container, 'showcase-canvas');
  if (!renderer) return { active: false, dispose() {} };

  const isLava = chapter === 2;
  const isFrost = chapter === 3;
  const skyHex = chapterScene(chapter).sky;
  const scene = new Scene();
  scene.background = new Color(skyHex);
  scene.fog = new FogExp2(skyHex, 0.032);

  const camera = new PerspectiveCamera(36, 2.5, 0.5, 60);
  camera.position.set(0, 6.2, 12.2);
  camera.lookAt(0, 1.3, -0.5);

  addBaseLights(scene, isLava ? 0xff6b2b : isFrost ? 0x7dd3fc : 0x5ce6ff);

  // Stylized textured island floor
  const floorTex = createArenaGroundTexture(isLava ? 'magma-dragon' : isFrost ? 'frost-wyrm' : 'stone-golem');
  const floorBump = createArenaBumpTexture();
  const floor = new Mesh(
    new PlaneGeometry(34, 16),
    new MeshStandardMaterial({ map: floorTex, bumpMap: floorBump, bumpScale: 0.1, roughness: 0.88 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Decorative background trees/rocks, volcanic basalt/magma spires, or glacier crystals
  const rockTex = createSurfaceTexture(isLava ? 'magma-rock' : isFrost ? 'ice-rock' : 'moss-stone');
  const leafTex = createSurfaceTexture('foliage');
  const rockMat = new MeshStandardMaterial({
    color: isLava ? 0xd8c8d0 : isFrost ? 0xdbf4ff : 0x9aa8b4, map: rockTex, bumpMap: rockTex, bumpScale: 0.1, roughness: 0.88, flatShading: true,
  });
  const topMat = new MeshStandardMaterial({
    color: isLava ? 0xff6b2b : isFrost ? 0x7dd3fc : 0xb8f0c8,
    map: isLava || isFrost ? rockTex : leafTex,
    emissive: isLava ? 0xff3b00 : isFrost ? 0x38bdf8 : 0x000000,
    emissiveIntensity: isLava ? 0.65 : isFrost ? 0.45 : 0,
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
    const theme = BOSS_THEME[node.bossId] ?? BOSS_THEME['stone-golem'];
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
    if (locked) {
      for (const m of rig.flashMeshes) {
        if (m.material?.color) m.material.color.multiplyScalar(0.32);
      }
    }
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

  const particles = makeParticles(isLava ? 0xffa63d : 0xb8ff94, 48, 22, 8, 4.2);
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
  });

  return {
    active: true,
    dispose() {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      stop();
    },
  };
}

// ---- 2. 3D Party Squad Formation Stage ----
export function createPartyShowcase({ container, bossId }) {
  const renderer = initRenderer(container, 'showcase-canvas');
  if (!renderer) return { active: false, setParty() {}, dispose() {} };

  const theme = BOSS_THEME[bossId] ?? BOSS_THEME['stone-golem'];
  const backdrop = chapterScene(BOSS_BY_ID[bossId]?.chapter);
  const scene = new Scene();
  scene.background = new Color(backdrop.sky);
  scene.fog = new FogExp2(backdrop.sky, 0.04);

  const camera = new PerspectiveCamera(35, 2.4, 0.5, 50);
  camera.position.set(0, 4.4, 8.6);
  camera.lookAt(0, 1.05, 0);

  addBaseLights(scene, theme.ring);

  // Glowing circular staging platform
  const stage = new Mesh(
    new CylinderGeometry(4.8, 5.2, 0.35, 32),
    new MeshStandardMaterial({ color: backdrop.stage, roughness: 0.75, flatShading: true }),
  );
  stage.position.y = -0.18;
  stage.receiveShadow = true;
  scene.add(stage);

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
    for (const item of activeRigs) squadGroup.remove(item.rig.root);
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
    for (const item of activeRigs) {
      if (item.pop > 0) {
        item.pop = Math.max(0, item.pop - dt * 4.5);
        item.rig.root.scale.setScalar(1.08 * (1 - item.pop * 0.45));
      }
      animateRigIdle(item.rig, t, item.phase);
    }
    renderer.render(scene, camera);
  });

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

// ---- 3. 3D Single-Unit Turntable Showcase (Heroes & Boss Info) ----
export function createTurntableShowcase({ container, kind, id }) {
  const renderer = initRenderer(container, 'showcase-canvas');
  if (!renderer) return { active: false, dispose() {} };

  const isHero = kind === 'hero';
  const def = isHero ? HERO_BY_ID[id] : BOSS_BY_ID[id];
  if (!def) {
    renderer.dispose();
    renderer.domElement.remove();
    return { active: false, dispose() {} };
  }

  const accent = isHero ? (ROLE_HEX[def.role] ?? 0x60a5fa) : (BOSS_THEME[id]?.ring ?? 0xff7043);
  const backdrop = isHero ? roleBackdrop(def.role) : chapterScene(def.chapter);
  const scene = new Scene();
  scene.background = new Color(backdrop.sky);

  const camera = new PerspectiveCamera(34, 1, 0.5, 40);
  if (isHero) {
    camera.position.set(0, 2.25, 4.8);
    camera.lookAt(0, 0.98, 0);
  } else {
    camera.position.set(0, 3.6, 8.2);
    camera.lookAt(0, 1.75, 0);
  }

  addBaseLights(scene, accent);

  const pedestal = new Group();
  scene.add(pedestal);

  const r = isHero ? 1.25 : 2.3;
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
  });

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
  });

  return { active: true, dispose: stop };
}
