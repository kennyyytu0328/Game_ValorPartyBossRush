// 3D Battle Scene controller: WebGLRenderer, stylized arenas, articulated character rigs,
// animations, VFX, dynamic camera, raycasting (tap 3D enemy to focus) and 3D->2D projection.
import {
  ACESFilmicToneMapping,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Raycaster,
  SRGBColorSpace,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from './vendor/three-slim.js';
import { buildArenaEnvironment } from './environments.js';
import { disposeRenderer, disposeTree } from './budget.js';
import { createEnemyModel, createHeroModel } from './models.js';
import { flashRig, clearFlash, applyDeathLook, restoreDeathLook } from './model-parts.js';
import { createVfxManager } from './vfx.js';
import { telegraphFollowId } from './telegraph.js';
import { makeGroundDisc, makeGroundRing, markerStyleFor, styleMarker } from './markers.js';
import { SCENE_RECIPES } from './scene-recipes.js';

const CAMERA_BASE = new Vector3(0, 12.2, 16.8);
const CAMERA_LOOK = new Vector3(0, 0.65, 0.25);

const MINION_SLOTS = [
  [-3.8, -2.5], [3.8, -2.5], [-2.3, -1.6], [2.3, -1.6], [-4.8, -3.5], [4.8, -3.5],
];

// Peak emissive intensity of the white hit flash, scaled by the recoil curve.
const HIT_FLASH_GAIN = 0.85;
const FREEZE_CAGE_COLOR = 0x99f6ff;
const FREEZE_CAGE_EMISSIVE = 0x38e8ff;
const SEAL_CAGE_COLOR = 0xc026d3;

const STATUS_AURA_COLOR = {
  dot: 0x80ed45,
  atkUp: 0xff5a26,
  haste: 0xffe066,
  mitigate: 0x4cc9ff,
  vulnerable: 0xff6b8b,
  regen: 0x5cf09a,
  reflect: 0xd06bff,
};

export const PROJ_STYLE = {
  'gale-ranger': 'arrow',
  'frost-queen': 'ice',
  'ember-gunner': 'cannon',
  'star-mage': 'star',
  'moon-mystic': 'star',
  'curse-breaker': 'arrow',
  'dawn-priest': 'orb',
  'starlight-bard': 'orb',
  'aurora-oracle': 'orb',
};

function createNoopScene() {
  return {
    active: false,
    canvas: null,
    syncState() {},
    handleEvents() {},
    playVisual() {},
    playBlock() {},
    playInterrupt() {},
    shake() {},
    setThreat() {},
    pulseUltimate() {},
    setPaused() {},
    projectUnit() { return null; },
    stats() { return { calls: 0, triangles: 0 }; },
    dispose() {},
  };
}

function layoutHeroes(heroes) {
  const front = heroes.filter((h) => h.row === 'front');
  const back = heroes.filter((h) => h.row !== 'front');
  const map = new Map();
  const spread = (list, z, spacing) => {
    const start = -((list.length - 1) * spacing) / 2;
    list.forEach((h, i) => map.set(h.id, new Vector3(start + i * spacing, 0, z)));
  };
  spread(front, 1.75, 2.65);
  spread(back, 3.75, 2.75);
  return map;
}

function makeHitbox(unitId, radius, height) {
  const box = new Mesh(
    new CylinderGeometry(radius, radius, height, 8),
    new MeshBasicMaterial({ visible: false }),
  );
  box.position.y = height / 2;
  box.userData.enemyId = unitId;
  return box;
}

export function createBattleScene({ container, bossId, onFocus, strong = true }) {
  if (!container || typeof globalThis.document === 'undefined') return createNoopScene();

  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch {
    return createNoopScene();
  }
  if (!renderer.getContext()) {
    renderer.dispose();
    return createNoopScene();
  }

  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = SRGBColorSpace;

  const canvas = renderer.domElement;
  canvas.className = 'battle-3d-canvas';
  container.prepend(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 16 / 9, 0.5, 90);
  camera.position.copy(CAMERA_BASE);
  camera.lookAt(CAMERA_LOOK);

  const env = buildArenaEnvironment(scene, bossId);
  const vfx = createVfxManager(scene);

  // Ground red danger telegraph circle (fills from 0% -> 100% during boss cast)
  const telegraphGroup = new Group();
  telegraphGroup.visible = false;
  const { group: telegraphBorder } = makeGroundRing({
    inner: 0.92, outer: 1.0, color: 0xff2d2d, opacity: 0.9, segments: 40,
  });
  telegraphBorder.position.y = 0.05;
  const { group: telegraphFill, mat: telegraphFillMat } = makeGroundDisc({
    radius: 0.96, color: 0xff2d2d, opacity: 0.34, segments: 40,
  });
  telegraphFill.position.y = 0.045;
  const markerStyle = markerStyleFor(SCENE_RECIPES[bossId]);
  styleMarker(telegraphBorder, markerStyle);
  styleMarker(telegraphFill, markerStyle);
  telegraphGroup.add(telegraphBorder, telegraphFill);
  scene.add(telegraphGroup);

  const units = new Map(); // id -> { rig, basePos, anim, alive, ... }
  const hitboxes = [];
  const raycaster = new Raycaster();
  const pointer = new Vector2();

  let rafId = null;
  let lastTime = globalThis.performance.now();
  let simTime = 0;
  let paused = false;
  let threatProgress = null;
  let shakeIntensity = 0;
  let shakeTimeLeft = 0;
  let ultZoom = 0;
  let ultDim = 0;
  let minionSlotIdx = 0;
  let bossCasting = false;
  let disposed = false;

  function resize() {
    const w = container.clientWidth || 960;
    const h = container.clientHeight || 540;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  resize();

  const ro = typeof globalThis.ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null;
  if (ro) ro.observe(container);

  function pickEnemy(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(hitboxes, false);
    for (const hit of hits) {
      const id = hit.object.userData.enemyId;
      const entry = units.get(id);
      if (entry?.alive) return id;
    }
    return null;
  }

  const onPointerDown = (e) => {
    const id = pickEnemy(e.clientX, e.clientY);
    if (id && onFocus) onFocus(id);
  };
  const onPointerMove = (e) => {
    const id = pickEnemy(e.clientX, e.clientY);
    canvas.style.cursor = id ? 'pointer' : 'default';
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);

  function addUnitRig(unit, rig, basePos) {
    rig.root.position.copy(basePos);
    rig.root.rotation.y = unit.side === 'hero' ? Math.PI : 0;
    styleMarker(rig.baseRing, markerStyle);
    styleMarker(rig.focusRing, markerStyle);
    scene.add(rig.root);

    let hitbox = null;
    if (unit.side === 'enemy') {
      hitbox = makeHitbox(unit.id, unit.kind === 'boss' ? 2.1 : 0.9, unit.kind === 'boss' ? 4.0 : 1.7);
      rig.root.add(hitbox);
      hitboxes.push(hitbox);
    }

    units.set(unit.id, {
      id: unit.id,
      side: unit.side,
      kind: unit.kind,
      rig,
      hitbox,
      basePos: basePos.clone(),
      alive: unit.alive,
      phase: Math.random() * Math.PI * 2,
      attackAnim: 0,
      hitAnim: 0,
      castAnim: 0,
      spawnAnim: unit.kind === 'minion' ? 1 : 0,
      deathProgress: 0,
      focused: false,
      targeted: false,
    });
  }

  function ensureUnits(state) {
    // Heroes
    const heroPositions = layoutHeroes(state.heroes);
    for (const hero of state.heroes) {
      if (!units.has(hero.id)) {
        const rig = createHeroModel(hero);
        addUnitRig(hero, rig, heroPositions.get(hero.id) ?? new Vector3(0, 0, 2.5));
      }
    }
    // Boss & Minions
    for (const enemy of state.enemies) {
      if (!units.has(enemy.id) && enemy.alive) {
        const rig = createEnemyModel(enemy, state.boss.def.id);
        let pos;
        if (enemy.kind === 'boss') {
          pos = new Vector3(0, 0, -4.2);
        } else {
          const slot = MINION_SLOTS[minionSlotIdx % MINION_SLOTS.length];
          minionSlotIdx += 1;
          pos = new Vector3(slot[0], 0, slot[1]);
        }
        addUnitRig(enemy, rig, pos);
        if (enemy.kind === 'minion') vfx.spawnRing(pos.x, pos.z, 0xff7043, 0.2, 1.5, 0.45);
      }
    }
  }

  function syncUnitVisuals(entry, unit, { isFocused, isBossTarget, hasBossShield }) {
    const { rig } = entry;
    entry.alive = unit.alive;
    entry.focused = isFocused;
    entry.targeted = isBossTarget;

    // Shield dome
    const shielded = unit.alive && (Boolean(unit.shield) || hasBossShield);
    rig.shieldDome.visible = shielded;

    // Statuses
    const kinds = new Set(unit.statuses.map((s) => s.kind));
    const sealed = kinds.has('seal');
    rig.freezeCage.visible = unit.alive && (kinds.has('freeze') || sealed);
    const cageMat = rig.freezeCage.material;
    cageMat.color.setHex(sealed ? SEAL_CAGE_COLOR : FREEZE_CAGE_COLOR);
    cageMat.emissive.setHex(sealed ? SEAL_CAGE_COLOR : FREEZE_CAGE_EMISSIVE);
    rig.staggerGroup.visible = unit.alive && kinds.has('stagger');

    const auraKind = Object.keys(STATUS_AURA_COLOR).find((k) => kinds.has(k));
    if (unit.alive && auraKind) {
      rig.statusAura.visible = true;
      rig.auraMat.color.setHex(STATUS_AURA_COLOR[auraKind]);
    } else {
      rig.statusAura.visible = false;
    }

    // Focus / Boss-target ground ring
    if (unit.alive && isFocused) {
      rig.focusRing.visible = true;
      rig.focusMat.color.setHex(0xffc83d);
    } else if (unit.alive && isBossTarget) {
      rig.focusRing.visible = true;
      rig.focusMat.color.setHex(0xff3b30);
    } else {
      rig.focusRing.visible = false;
    }
  }

  function syncState(state, { focusId, bossTargetId }) {
    if (disposed) return;
    ensureUnits(state);
    const { cast } = state.boss;
    bossCasting = Boolean(cast);

    // Update red ground telegraph circle under boss cast target(s)
    if (cast) {
      const progress = Math.max(0.05, Math.min(1, 1 - cast.remaining / cast.total));
      const ability = state.boss.def.abilities.find((a) => a.id === cast.abilityId);
      telegraphGroup.visible = true;
      let radius = 4.6;
      let cx = 0;
      let cz = 2.65;
      const single = telegraphFollowId(ability, cast);
      if (single) {
        const tUnit = units.get(single);
        if (tUnit) { cx = tUnit.basePos.x; cz = tUnit.basePos.z; }
        radius = 1.75;
      } else if (ability?.target === 'allEnemies' || ability?.target === 'self') {
        cx = 0; cz = -4.2; radius = 3.0;
      }
      telegraphGroup.position.set(cx, 0, cz);
      telegraphBorder.scale.set(radius, 1, radius);
      const fillR = radius * progress;
      telegraphFill.scale.set(fillR, 1, fillR);
      telegraphFillMat.opacity = 0.22 + progress * 0.32;
    } else {
      telegraphGroup.visible = false;
    }

    for (const hero of state.heroes) {
      const entry = units.get(hero.id);
      if (entry) syncUnitVisuals(entry, hero, { isFocused: false, isBossTarget: bossTargetId === hero.id, hasBossShield: false });
    }
    for (const enemy of state.enemies) {
      const entry = units.get(enemy.id);
      if (!entry) continue;
      syncUnitVisuals(entry, enemy, {
        isFocused: focusId === enemy.id,
        isBossTarget: false,
        hasBossShield: enemy.kind === 'boss' && Boolean(state.boss.shield),
      });
    }
  }

  function handleEvents(events) {
    if (disposed) return;
    for (const ev of events) {
      if (ev.type === 'damage') {
        const src = units.get(ev.sourceId);
        const dst = units.get(ev.targetId);
        if (src && src.alive) {
          src.attackAnim = 1;
          if (dst) {
            if (src.rig.ranged) {
              const pStyle = PROJ_STYLE[src.id] ?? 'orb';
              vfx.spawnProjectile(src.basePos, dst.basePos, src.rig.projColor, src.kind === 'boss' ? 0.34 : 0.2, 0.36, pStyle);
            } else {
              vfx.spawnSlash(dst.basePos, ev.crit ? 0xffe066 : src.rig.projColor, src.kind === 'boss' ? 1.55 : 0.95);
            }
          }
        }
        if (dst && ev.amount > 0) {
          dst.hitAnim = ev.crit ? 1.35 : 1.0;
          if (ev.crit) {
            vfx.spawnCritStar(dst.basePos);
            shake(0.14, 150);
          }
        }
      } else if (ev.type === 'heal') {
        const dst = units.get(ev.targetId);
        if (dst) vfx.spawnHealPillar(dst.basePos, 0x5cf09a);
      } else if (ev.type === 'shield') {
        const dst = units.get(ev.targetId);
        if (dst) vfx.spawnRing(dst.basePos.x, dst.basePos.z, 0x4cc9ff, 0.3, 1.4, 0.45);
      } else if (ev.type === 'skillUsed') {
        const src = units.get(ev.sourceId);
        if (src) {
          src.castAnim = 1;
          vfx.spawnRing(src.basePos.x, src.basePos.z, src.rig.projColor, 0.3, 1.7, 0.45);
        }
      } else if (ev.type === 'bossShieldBroken' || (ev.type === 'statusApplied' && ev.kind === 'stagger')) {
        const dst = units.get(ev.targetId);
        if (dst) {
          vfx.spawnBurst(dst.basePos.clone().add(new Vector3(0, 1.8, 0)), 0x7fd4ff, 14, 6.2, 0.22, 0.55);
          env.pulseSpellLight(0x7fd4ff, 3.6);
        }
      }
    }
  }

  function playVisual(name, { targetId, casterId } = {}) {
    if (disposed) return;
    const heroPositions = [];
    const enemyPositions = [];
    for (const u of units.values()) {
      if (!u.alive) continue;
      if (u.side === 'hero') heroPositions.push(u.basePos);
      else enemyPositions.push(u.basePos);
    }
    const targetPos = targetId ? units.get(targetId)?.basePos : null;
    const casterPos = casterId ? units.get(casterId)?.basePos : null;
    vfx.playUltimateVisual(name, { heroPositions, enemyPositions, targetPos, casterPos });
    env.pulseSpellLight(name === 'blizzard' ? 0x8ceeff : name === 'poison-cloud' ? 0x6eff8d : 0xffb703, 3.4);
  }

  function shake(intensity = 0.28, ms = 320) {
    if (!strong) return;
    if (intensity >= shakeIntensity) {
      shakeIntensity = intensity;
      shakeTimeLeft = ms / 1000;
    }
  }

  function setThreat(progress) {
    threatProgress = progress;
    env.setThreat(progress);
  }

  function playBlock(unitId) {
    if (disposed) return;
    const u = units.get(unitId);
    if (u) vfx.spawnBlockWave(u.basePos);
  }

  function playInterrupt() {
    if (disposed) return;
    const boss = [...units.values()].find((u) => u.kind === 'boss');
    if (boss) {
      vfx.spawnInterruptBurst(boss.basePos);
      shake(0.24, 240);
    }
  }

  function pulseUltimate(heroId) {
    if (!strong) return;
    ultZoom = 1;
    ultDim = 1;
    const caster = heroId ? units.get(heroId) : null;
    if (caster) {
      caster.castAnim = 1;
      vfx.spawnUltPillar(caster.basePos, caster.rig.projColor);
    }
    env.pulseSpellLight(caster?.rig.projColor ?? 0xffe066, 4.5);
  }

  function animateUnits(dt, t) {
    for (const u of units.values()) {
      const { rig } = u;

      // Minion spawn pop-in
      if (u.spawnAnim > 0) {
        u.spawnAnim = Math.max(0, u.spawnAnim - dt * 3.5);
        const s = 1 - u.spawnAnim * 0.7;
        rig.root.scale.setScalar(s);
      }

      // Alive vs Down
      if (!u.alive) {
        if (u.deathProgress === 0) {
          clearFlash(rig.flashMeshes);
          rig.body.scale.set(1, 1, 1);
          // Heroes keep their staff orb and halo; only enemies go dark.
          applyDeathLook(rig, { glowOff: u.side === 'enemy' });
        }
        u.deathProgress = Math.min(1, u.deathProgress + dt * 2.5);
        rig.body.rotation.x = u.deathProgress * (Math.PI / 2.2);
        rig.body.position.y = -u.deathProgress * 0.35;
        if (u.kind === 'minion' && u.deathProgress >= 1) rig.root.visible = false;
        continue;
      }

      // Revived: undo the death look so the next death starts from a clean state
      if (u.deathProgress > 0) {
        u.deathProgress = 0;
        restoreDeathLook(rig);
      }

      // Idle breathing & subtle sway
      const bobSpeed = u.kind === 'boss' ? 2.1 : 3.2;
      const bobAmp = u.kind === 'boss' ? 0.08 : 0.055;
      let yOff = Math.sin(t * bobSpeed + u.phase) * bobAmp;
      let zOff = 0;

      // Attack lunge & arm swing
      if (u.attackAnim > 0) {
        u.attackAnim = Math.max(0, u.attackAnim - dt * 3.8);
        const swing = Math.sin(u.attackAnim * Math.PI);
        const dir = u.side === 'hero' ? -1 : 1;
        zOff += dir * swing * (u.rig.ranged ? 0.25 : 0.85);
        rig.rightArm.rotation.x = -swing * 1.45;
        rig.leftArm.rotation.x = swing * 0.45;
      } else if (u.castAnim > 0) {
        u.castAnim = Math.max(0, u.castAnim - dt * 2.6);
        const raise = Math.sin(u.castAnim * Math.PI);
        rig.rightArm.rotation.x = -raise * 2.1;
        rig.leftArm.rotation.x = -raise * 2.1;
        yOff += raise * 0.28;
      } else if (u.kind === 'boss' && bossCasting) {
        // Dramatic boss windup pose: raise both arms & pulse!
        const pulse = Math.sin(t * 14) * 0.12;
        rig.rightArm.rotation.x = -2.1 + pulse;
        rig.leftArm.rotation.x = -2.1 - pulse;
        yOff += 0.22 + Math.sin(t * 8) * 0.08;
      } else {
        rig.rightArm.rotation.x = Math.sin(t * 2.4 + u.phase) * 0.14;
        rig.leftArm.rotation.x = -Math.sin(t * 2.4 + u.phase) * 0.14;
      }

      // Hit recoil, squash & stretch, and white flash
      if (u.hitAnim > 0) {
        u.hitAnim = Math.max(0, u.hitAnim - dt * 5.2);
        const recoil = Math.sin(u.hitAnim * Math.PI);
        zOff += (u.side === 'hero' ? 1 : -1) * recoil * 0.35;
        rig.body.rotation.x = (u.side === 'hero' ? -1 : 1) * recoil * 0.22;
        rig.body.scale.set(1 + recoil * 0.16, 1 - recoil * 0.14, 1 + recoil * 0.16);
        flashRig(rig.flashMeshes, recoil * HIT_FLASH_GAIN, { damped: u.side === 'enemy' });
      } else {
        rig.body.rotation.x = 0;
        rig.body.scale.set(1, 1, 1);
        clearFlash(rig.flashMeshes);
      }

      rig.body.position.y = yOff;
      rig.root.position.set(u.basePos.x, 0, u.basePos.z + zOff);

      // Orbitals (crystals, halos, spore pods)
      for (let i = 0; i < rig.orbitals.length; i += 1) {
        const o = rig.orbitals[i];
        if (o.userData.orbitRadius) {
          const a = o.userData.orbitAngle + t * 1.4;
          o.position.x = Math.cos(a) * o.userData.orbitRadius;
          o.position.z = Math.sin(a) * o.userData.orbitRadius;
          o.position.y = 1.65 + Math.sin(t * 3 + i) * 0.22;
        } else {
          o.rotation.y = t * 2.0 + i;
        }
      }

      rig.idle?.(t);

      // Overlays animation
      if (rig.shieldDome.visible) rig.shieldDome.rotation.y = t * 0.9;
      if (rig.statusAura.visible) {
        rig.statusAura.position.y = 0.35 + Math.sin(t * 4.5 + u.phase) * 0.14;
        rig.statusAura.rotation.z = t * 2.2;
      }
      if (rig.staggerGroup.visible) rig.staggerGroup.rotation.y = t * 4.5;
      if (rig.focusRing.visible) {
        const s = 1 + Math.sin(t * 7) * 0.08;
        rig.focusRing.scale.set(s, 1, s);
      }
    }
  }

  function updateCamera(dt, t) {
    if (ultZoom > 0) ultZoom = Math.max(0, ultZoom - dt * 2.1);
    if (ultDim > 0) {
      ultDim = Math.max(0, ultDim - dt * 2.4);
      renderer.toneMappingExposure = 1.15 - Math.sin(ultDim * Math.PI) * 0.52;
    } else if (renderer.toneMappingExposure !== 1.15) {
      renderer.toneMappingExposure = 1.15;
    }
    const threatZoom = threatProgress !== null ? threatProgress * 0.85 : 0;
    const zoom = threatZoom + Math.sin(ultZoom * Math.PI) * 2.1;

    let sx = 0;
    let sy = 0;
    if (shakeTimeLeft > 0) {
      shakeTimeLeft = Math.max(0, shakeTimeLeft - dt);
      const decay = shakeTimeLeft > 0 ? shakeIntensity : 0;
      sx = (Math.random() - 0.5) * 2 * decay;
      sy = (Math.random() - 0.5) * 2 * decay;
      if (shakeTimeLeft === 0) shakeIntensity = 0;
    }

    const swayX = Math.sin(t * 0.45) * 0.45;
    const swayY = Math.cos(t * 0.35) * 0.16;
    camera.position.set(
      CAMERA_BASE.x + swayX + sx,
      CAMERA_BASE.y + swayY - zoom * 0.55 + sy,
      CAMERA_BASE.z - zoom * 1.15,
    );
    camera.lookAt(CAMERA_LOOK.x + sx * 0.4, CAMERA_LOOK.y + sy * 0.4, CAMERA_LOOK.z);
  }

  function frame(now) {
    if (disposed) return;
    rafId = globalThis.requestAnimationFrame(frame);
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (!paused) {
      simTime += dt;
      env.update(dt, simTime);
      animateUnits(dt, simTime);
      vfx.update(dt);
      updateCamera(dt, simTime);
    }
    renderer.render(scene, camera);
  }
  rafId = globalThis.requestAnimationFrame(frame);

  const tmpVec = new Vector3();
  function projectUnit(unitId) {
    const entry = units.get(unitId);
    if (!entry || !entry.alive) return null;
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return null;
    tmpVec.set(entry.rig.root.position.x, entry.rig.headHeight, entry.rig.root.position.z);
    tmpVec.project(camera);
    if (tmpVec.z > 1) return null;
    return {
      x: (tmpVec.x * 0.5 + 0.5) * w,
      y: (-tmpVec.y * 0.5 + 0.5) * h,
    };
  }

  return {
    active: true,
    canvas,
    syncState,
    handleEvents,
    playVisual,
    playBlock,
    playInterrupt,
    shake,
    setThreat,
    pulseUltimate,
    setPaused(isPaused) { paused = Boolean(isPaused); },
    projectUnit,
    stats() {
      const { calls, triangles } = renderer.info.render;
      return { calls, triangles };
    },
    dispose() {
      disposed = true;
      if (rafId !== null) globalThis.cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      vfx.dispose();
      disposeTree(scene);
      disposeRenderer(renderer);
      canvas.remove();
    },
  };
}
