// Per-frame step of one battle unit. A pure function of the unit and its rig: it reads and writes only
// `unit` and `unit.rig`, so the battle loop's behaviour can be tested without a renderer.
//
// Unit fields: { side, kind, rig, basePos, alive, phase, attackAnim, hitAnim, castAnim, spawnAnim,
// deathProgress, casting }. `casting` is set on the boss unit while it winds up an ability.
import { flashRig, clearFlash, applyDeathLook, restoreDeathLook } from './model-parts.js';

// Peak emissive intensity of the white hit flash, scaled by the recoil curve.
const HIT_FLASH_GAIN = 0.85;
const SPAWN_RATE = 3.5;
const SPAWN_START_SCALE = 0.7;
const DEATH_RATE = 2.5;
const DEATH_TIP = Math.PI / 2.2;
const DEATH_SINK = 0.35;
const ATTACK_RATE = 3.8;
const CAST_RATE = 2.6;
const HIT_RATE = 5.2;
const BOB_SPEED = { boss: 2.1, other: 3.2 };
const BOB_AMP = { boss: 0.08, other: 0.055 };
const ORBIT_SPEED = 1.4;
const ORBIT_HEIGHT = 1.65;
const ORBIT_BOB_SPEED = 3;
const ORBIT_BOB_AMP = 0.22;
const ORBIT_SPIN = 2.0;
const ARM_SWAY_SPEED = 2.4;
const ARM_SWAY = 0.14;

function stepSpawn(unit, dt) {
  if (unit.spawnAnim <= 0) return;
  unit.spawnAnim = Math.max(0, unit.spawnAnim - dt * SPAWN_RATE);
  unit.rig.root.scale.setScalar(1 - unit.spawnAnim * SPAWN_START_SCALE);
}

// A fallen unit keeps the pose it died in; the death look runs once, on the first dead frame.
function stepDown(unit, dt) {
  const { rig } = unit;
  if (unit.deathProgress === 0) {
    clearFlash(rig.flashMeshes);
    rig.body.scale.set(1, 1, 1);
    // Heroes keep their staff orb and halo; only enemies go dark.
    applyDeathLook(rig, { glowOff: unit.side === 'enemy' });
  }
  unit.deathProgress = Math.min(1, unit.deathProgress + dt * DEATH_RATE);
  rig.body.rotation.x = unit.deathProgress * DEATH_TIP;
  rig.body.position.y = -unit.deathProgress * DEATH_SINK;
  if (unit.kind === 'minion' && unit.deathProgress >= 1) rig.root.visible = false;
}

// Attack lunge, cast raise, boss windup or idle arm sway. Returns the offsets it adds to the body.
function stepArms(unit, dt, t, bob) {
  const { rig } = unit;
  const offset = { y: bob, z: 0 };
  if (unit.attackAnim > 0) {
    unit.attackAnim = Math.max(0, unit.attackAnim - dt * ATTACK_RATE);
    const swing = Math.sin(unit.attackAnim * Math.PI);
    offset.z += (unit.side === 'hero' ? -1 : 1) * swing * (rig.ranged ? 0.25 : 0.85);
    rig.rightArm.rotation.x = -swing * 1.45;
    rig.leftArm.rotation.x = swing * 0.45;
  } else if (unit.castAnim > 0) {
    unit.castAnim = Math.max(0, unit.castAnim - dt * CAST_RATE);
    const raise = Math.sin(unit.castAnim * Math.PI);
    rig.rightArm.rotation.x = -raise * 2.1;
    rig.leftArm.rotation.x = -raise * 2.1;
    offset.y += raise * 0.28;
  } else if (unit.kind === 'boss' && unit.casting) {
    const pulse = Math.sin(t * 14) * 0.12;
    rig.rightArm.rotation.x = -2.1 + pulse;
    rig.leftArm.rotation.x = -2.1 - pulse;
    offset.y += 0.22 + Math.sin(t * 8) * 0.08;
  } else {
    const sway = Math.sin(t * ARM_SWAY_SPEED + unit.phase) * ARM_SWAY;
    rig.rightArm.rotation.x = sway;
    rig.leftArm.rotation.x = -sway;
  }
  return offset;
}

// Hit recoil, squash and stretch, and the white flash. Returns the z offset it adds.
function stepHit(unit, dt) {
  const { rig } = unit;
  if (unit.hitAnim <= 0) {
    rig.body.rotation.x = 0;
    rig.body.scale.set(1, 1, 1);
    clearFlash(rig.flashMeshes);
    return 0;
  }
  unit.hitAnim = Math.max(0, unit.hitAnim - dt * HIT_RATE);
  const recoil = Math.sin(unit.hitAnim * Math.PI);
  const away = unit.side === 'hero' ? 1 : -1;
  rig.body.rotation.x = -away * recoil * 0.22;
  rig.body.scale.set(1 + recoil * 0.16, 1 - recoil * 0.14, 1 + recoil * 0.16);
  flashRig(rig.flashMeshes, recoil * HIT_FLASH_GAIN, { damped: unit.side === 'enemy' });
  return away * recoil * 0.35;
}

// Orbitals with an orbitRadius circle the unit (crystals, halos, spore pods); the rest spin in place.
export function stepOrbitals(rig, t) {
  rig.orbitals.forEach((o, i) => {
    if (o.userData.orbitRadius) {
      const a = o.userData.orbitAngle + t * ORBIT_SPEED;
      o.position.x = Math.cos(a) * o.userData.orbitRadius;
      o.position.z = Math.sin(a) * o.userData.orbitRadius;
      o.position.y = ORBIT_HEIGHT + Math.sin(t * ORBIT_BOB_SPEED + i) * ORBIT_BOB_AMP;
    } else {
      o.rotation.y = t * ORBIT_SPIN + i;
    }
  });
}

function stepOverlays(unit, t) {
  const { rig } = unit;
  if (rig.shieldDome.visible) rig.shieldDome.rotation.y = t * 0.9;
  if (rig.statusAura.visible) {
    rig.statusAura.position.y = 0.35 + Math.sin(t * 4.5 + unit.phase) * 0.14;
    rig.statusAura.rotation.z = t * 2.2;
  }
  if (rig.staggerGroup.visible) rig.staggerGroup.rotation.y = t * 4.5;
  if (rig.focusRing.visible) {
    const s = 1 + Math.sin(t * 7) * 0.08;
    rig.focusRing.scale.set(s, 1, s);
  }
}

// Boss units wind up while a cast is in progress; called whenever the battle state syncs.
export function syncCasting(units, cast) {
  for (const unit of units) {
    if (unit.kind === 'boss') unit.casting = Boolean(cast);
  }
}

export function stepUnit(unit, dt, t) {
  const { rig } = unit;
  stepSpawn(unit, dt);
  if (!unit.alive) {
    stepDown(unit, dt);
    return;
  }
  // Revived: undo the death look so the next death starts from a clean state.
  if (unit.deathProgress > 0) {
    unit.deathProgress = 0;
    restoreDeathLook(rig);
  }
  const key = unit.kind === 'boss' ? 'boss' : 'other';
  const bob = Math.sin(t * BOB_SPEED[key] + unit.phase) * BOB_AMP[key];
  const offset = stepArms(unit, dt, t, bob);
  offset.z += stepHit(unit, dt);
  rig.body.position.y = offset.y;
  rig.root.position.set(unit.basePos.x, 0, unit.basePos.z + offset.z);
  stepOrbitals(rig, t);
  // idle comes last and may move only nodes the loop does not own (see the rig contract in model-parts.js).
  rig.idle?.(t);
  stepOverlays(unit, t);
}
