// 3D Battle Scene controller: WebGLRenderer, stylized arenas, articulated character rigs,
// animations, VFX, dynamic camera, raycasting (tap 3D enemy to focus) and 3D->2D projection.
import {
  ACESFilmicToneMapping,
  CylinderGeometry,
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
import { stepUnit, syncCasting } from './unit-step.js';
import { BOSS_HITBOX, MINION_HITBOX } from './constants.js';
import { createVfxManager } from './vfx.js';
import { telegraphFollowId } from './telegraph.js';
import { createTelegraph, markerStyleFor, styleMarker } from './markers.js';
import { sceneRecipe } from './scene-recipes.js';

const CAMERA_BASE = new Vector3(0, 12.2, 16.8);
const CAMERA_LOOK = new Vector3(0, 0.65, 0.25);

const MINION_SLOTS = [
  [-3.8, -2.5], [3.8, -2.5], [-2.3, -1.6], [2.3, -1.6], [-4.8, -3.5], [4.8, -3.5],
];

const FREEZE_CAGE_COLOR = 0x99f6ff;
const FREEZE_CAGE_EMISSIVE = 0x38e8ff;
const SEAL_CAGE_COLOR = 0xc026d3;

// The aura shows the first status here that a unit carries, so plague (the one a player must act on) comes first.
export const STATUS_AURA_COLOR = {
  plague: 0xb5c935,
  dot: 0x80ed45,
  atkUp: 0xff5a26,
  haste: 0xffe066,
  mitigate: 0x4cc9ff,
  vulnerable: 0xff6b8b,
  regen: 0x5cf09a,
  reflect: 0xd06bff,
};

const PLAGUE_MIST_COLOR = 0x9bd23c;
const PLAGUE_MIST_LIFT = 1.1;
const PLAGUE_MIST_DURATION = 0.9;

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
  'seraph-healer': 'orb',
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
    setPhase() {},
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

  const recipe = sceneRecipe(bossId);
  const env = buildArenaEnvironment(scene, bossId);
  const vfx = createVfxManager(scene);

  // Ground red danger telegraph circle (fills from 0% -> 100% during boss cast)
  const {
    group: telegraphGroup, border: telegraphBorder, fill: telegraphFill, fillMat: telegraphFillMat,
  } = createTelegraph(recipe);
  const markerStyle = markerStyleFor(recipe);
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
      hitbox = makeHitbox(unit.id, ...(unit.kind === 'boss' ? BOSS_HITBOX : MINION_HITBOX));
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
      casting: false,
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
    syncPhase(state);
    const { cast } = state.boss;
    syncCasting(units.values(), cast);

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
      } else if (ev.type === 'plagueSpread') {
        const from = units.get(ev.sourceId);
        const to = units.get(ev.targetId);
        if (from && to) {
          const lift = new Vector3(0, PLAGUE_MIST_LIFT, 0);
          vfx.spawnMistLine(from.basePos.clone().add(lift), to.basePos.clone().add(lift), PLAGUE_MIST_COLOR, PLAGUE_MIST_DURATION);
        }
      } else if (ev.type === 'valorStrike') {
        for (const u of units.values()) {
          if (u.side === 'hero' && u.alive) u.attackAnim = 1;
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
          vfx.spawnRuneCircle(src.basePos.x, src.basePos.z, src.rig.projColor, 1.55, 0.58, 0.07);
          vfx.spawnChargeMotes(src.basePos, src.rig.projColor, 6, 1.35, 0.42);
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
    const spellColor = {
      blizzard: 0x8ceeff,
      dome: 0x5cd6ff,
      'poison-cloud': 0x6eff8d,
      wind: 0x69f08a,
      'leaf-wave': 0x5cf09a,
      slash: 0xd06bff,
      'boss-wave': 0xff3b30,
      shockwave: 0xff3b30,
      'fire-sweep': 0xff5a1f,
      meteors: 0xff7b29,
    }[name] ?? 0xffb703;
    env.pulseSpellLight(spellColor, 3.6);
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

  // The boss transformed: apply the recipe's phase lighting and let the boss model change its look.
  let appliedPhase = 1;
  function setPhase(phase) {
    if (disposed) return;
    appliedPhase = phase;
    env.setPhase(phase);
    const boss = [...units.values()].find((u) => u.kind === 'boss');
    boss?.rig.root.userData.setPhase?.(phase);
  }

  // A scene built while a battle is already past a transform (a rebuilt scene) shows the boss's current phase, not
  // the first one; once applied, the same phase is not applied again.
  function syncPhase(state) {
    const phase = state.boss.phase ?? 1;
    if (phase !== appliedPhase) setPhase(phase);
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

  let bossCastFxAcc = 0;
  function animateUnits(dt, t) {
    for (const u of units.values()) {
      stepUnit(u, dt, t);
      if (u.kind === 'boss' && u.alive && u.casting) {
        bossCastFxAcc += dt;
        if (bossCastFxAcc >= 0.36) {
          bossCastFxAcc = 0;
          vfx.spawnChargeMotes(u.basePos, u.rig.projColor ?? 0xff4d6d, 7, 2.4, 0.42);
        }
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
    const { position } = entry.rig.root;
    tmpVec.set(position.x, entry.rig.headHeight, position.z);
    tmpVec.project(camera);
    if (tmpVec.z > 1) return null;
    const x = (tmpVec.x * 0.5 + 0.5) * w;
    const y = (-tmpVec.y * 0.5 + 0.5) * h;
    // body half-width on screen: the radius, seen at mid height
    tmpVec.set(position.x + (entry.rig.radius ?? 0), entry.rig.headHeight * 0.5, position.z);
    tmpVec.project(camera);
    return {
      x,
      y,
      halfWidth: Math.abs((tmpVec.x * 0.5 + 0.5) * w - x),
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
    setPhase,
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
