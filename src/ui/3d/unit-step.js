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
const ATTACK_RATE = 3.1;
const CAST_RATE = 2.1;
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

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Three-phase motion envelope for p in [0, 1]: windup (0..0.28), strike (0.28..0.58), recover (0.58..1).
function attackPhases(p) {
  const wind = p < 0.28 ? Math.sin((p / 0.28) * (Math.PI / 2)) : 1 - smoothstep(0.28, 0.42, p);
  const strike = p < 0.24 ? 0 : p < 0.56 ? Math.sin(((p - 0.24) / 0.32) * Math.PI) : 0;
  const follow = p < 0.42 ? 0 : (1 - smoothstep(0.42, 1.0, p)) * smoothstep(0.42, 0.54, p);
  return { wind, strike, follow };
}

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
    rig.body.rotation.y = 0;
    rig.body.rotation.z = 0;
    rig.rightArm.rotation.z = 0;
    rig.leftArm.rotation.z = 0;
    // Heroes keep their staff orb and halo; only enemies go dark.
    applyDeathLook(rig, { glowOff: unit.side === 'enemy' });
  }
  unit.deathProgress = Math.min(1, unit.deathProgress + dt * DEATH_RATE);
  rig.body.rotation.x = unit.deathProgress * DEATH_TIP;
  rig.body.position.y = -unit.deathProgress * DEATH_SINK;
  if (unit.kind === 'minion' && unit.deathProgress >= 1) rig.root.visible = false;
}

function attackStyleOf(unit) {
  if (unit.rig.attackStyle) return unit.rig.attackStyle;
  if (unit.rig.ranged) return 'cast';
  return unit.kind === 'boss' ? 'heavy' : 'slash';
}

// A low body with a long reach would push its claws through the floor on the downswing: `rig.strikeDip` (0 to 1) says how
// much of the forward tilt and of the arms' downward swing it keeps. Rigs without it swing in full.
// `rig.armRaise` (0 to 1) does the same for the upward swing of a rig whose hands already reach forward at rest: in full
// they would end up behind its head.
function limitSwing({ rig }, out, dir) {
  const { strikeDip = 1, armRaise = 1 } = rig;
  if (strikeDip === 1 && armRaise === 1) return;
  const keep = (angle) => angle * (angle > 0 ? strikeDip : 1);
  const swing = (angle) => (angle > 0 ? angle * strikeDip : angle * armRaise);
  out.rotX = dir * keep(dir * out.rotX);
  rig.rightArm.rotation.x = swing(rig.rightArm.rotation.x);
  rig.leftArm.rotation.x = swing(rig.leftArm.rotation.x);
}

// Attack lunge, cast raise, boss windup or idle arm sway. Returns the offsets and body pose deltas.
function stepArms(unit, dt, t, bob) {
  const { rig } = unit;
  const dir = unit.side === 'hero' ? -1 : 1;
  const out = { y: bob, z: 0, rotX: 0, rotY: 0, sx: 1, sy: 1, sz: 1, orbitBoost: 1 };

  rig.rightArm.rotation.z = 0;
  rig.leftArm.rotation.z = 0;

  if (unit.attackAnim > 0) {
    unit.attackAnim = Math.max(0, unit.attackAnim - dt * ATTACK_RATE);
    const p = 1 - unit.attackAnim;
    const { wind, strike, follow } = attackPhases(p);
    const style = attackStyleOf(unit);

    if (style === 'heavy') {
      out.z += dir * (-wind * 0.22 + strike * 1.05 + follow * 0.35);
      out.y += strike * 0.28;
      out.rotX = dir * (-wind * 0.22 + strike * 0.3);
      out.rotY = -wind * 0.42 + strike * 0.55 + follow * 0.2;
      rig.rightArm.rotation.x = -wind * 2.15 + strike * 0.85 - follow * 0.2;
      rig.rightArm.rotation.z = wind * 0.3 - strike * 0.45;
      rig.leftArm.rotation.x = -wind * 1.1 + strike * 0.5;
      out.sx = 1 + strike * 0.08;
      out.sy = 1 - strike * 0.08 + wind * 0.06;
      out.sz = 1 + strike * 0.08;
    } else if (style === 'dual') {
      const s1 = p < 0.5 ? Math.sin((p / 0.5) * Math.PI) : 0;
      const s2 = p >= 0.35 ? Math.sin(((p - 0.35) / 0.65) * Math.PI) : 0;
      const dash = Math.sin(p * Math.PI);
      out.z += dir * dash * 1.05;
      out.y += dash * 0.16;
      out.rotX = dir * dash * 0.24;
      out.rotY = s1 * 0.58 - s2 * 0.62;
      rig.rightArm.rotation.x = -s1 * 1.9 + s2 * 0.45;
      rig.rightArm.rotation.z = -s1 * 0.65;
      rig.leftArm.rotation.x = -s2 * 1.9 + s1 * 0.45;
      rig.leftArm.rotation.z = s2 * 0.65;
    } else if (style === 'bow') {
      const draw = p < 0.45 ? smoothstep(0, 0.45, p) : 1 - smoothstep(0.45, 0.72, p);
      const release = p >= 0.42 ? Math.sin(((p - 0.42) / 0.58) * Math.PI) : 0;
      out.z += dir * (-draw * 0.14 - release * 0.18);
      out.rotY = draw * 0.52 + release * 0.2;
      out.rotX = -dir * release * 0.12;
      rig.leftArm.rotation.x = -1.45 * (draw + release * 0.6);
      rig.leftArm.rotation.z = -0.22 * draw;
      rig.rightArm.rotation.x = -1.2 * draw + release * 0.35;
      rig.rightArm.rotation.z = -0.45 * draw + release * 0.25;
    } else if (style === 'cannon') {
      const aim = p < 0.3 ? smoothstep(0, 0.3, p) : 0;
      const kick = p >= 0.28 ? Math.sin(((p - 0.28) / 0.72) * Math.PI) : 0;
      out.z += dir * (aim * 0.15 - kick * 0.45);
      out.rotX = -dir * kick * 0.24;
      out.rotY = -kick * 0.22;
      rig.rightArm.rotation.x = -aim * 0.35 - kick * 0.85;
      rig.leftArm.rotation.x = -0.5 * aim + kick * 0.4;
      out.sx = 1 + kick * 0.1;
      out.sy = 1 - kick * 0.08;
      out.sz = 1 + kick * 0.1;
    } else if (style === 'cast') {
      out.z += dir * (-wind * 0.12 + strike * 0.34);
      out.y += (wind * 0.12 + strike * 0.22);
      out.rotX = dir * (-wind * 0.12 + strike * 0.16);
      out.rotY = -wind * 0.25 + strike * 0.3;
      rig.rightArm.rotation.x = -wind * 1.9 - strike * 0.95;
      rig.rightArm.rotation.z = wind * 0.35 - strike * 0.2;
      rig.leftArm.rotation.x = -wind * 0.7 + strike * 0.35;
      out.orbitBoost = 2.6;
    } else {
      // Crisp sword-and-shield / spear / melee slash
      out.z += dir * (-wind * 0.18 + strike * 0.92 + follow * 0.25);
      out.y += strike * 0.16;
      out.rotX = dir * (-wind * 0.14 + strike * 0.22);
      out.rotY = -wind * 0.38 + strike * 0.52 + follow * 0.16;
      rig.rightArm.rotation.x = -wind * 1.75 + strike * 0.65 - follow * 0.15;
      rig.rightArm.rotation.z = wind * 0.25 - strike * 0.42;
      rig.leftArm.rotation.x = -0.65 * (wind + strike);
      rig.leftArm.rotation.z = -0.28 * strike;
    }
    limitSwing(unit, out, dir);
  } else if (unit.castAnim > 0) {
    unit.castAnim = Math.max(0, unit.castAnim - dt * CAST_RATE);
    const p = 1 - unit.castAnim;
    const charge = p < 0.48 ? Math.sin((p / 0.48) * (Math.PI / 2)) : 1 - smoothstep(0.48, 0.72, p);
    const unleash = p < 0.42 ? 0 : Math.sin(((p - 0.42) / 0.58) * Math.PI);
    rig.rightArm.rotation.x = -charge * 2.25 - unleash * 0.9;
    rig.leftArm.rotation.x = -charge * 2.25 - unleash * 0.75;
    rig.rightArm.rotation.z = charge * 0.42 - unleash * 0.22;
    rig.leftArm.rotation.z = -charge * 0.42 + unleash * 0.22;
    out.y += charge * 0.38 + unleash * 0.14;
    out.z += dir * (-charge * 0.12 + unleash * 0.36);
    out.rotX = dir * (-charge * 0.16 + unleash * 0.18);
    out.sy = 1 + charge * 0.08 - unleash * 0.04;
    out.sx = 1 - charge * 0.04 + unleash * 0.06;
    out.sz = out.sx;
    out.orbitBoost = 3.2;
    limitSwing(unit, out, dir);
  } else if (unit.kind === 'boss' && unit.casting) {
    const pulse = Math.sin(t * 14) * 0.11;
    rig.rightArm.rotation.x = -2.1 + pulse;
    rig.leftArm.rotation.x = -2.1 - pulse;
    rig.rightArm.rotation.z = 0.26 + Math.sin(t * 9) * 0.08;
    rig.leftArm.rotation.z = -0.26 - Math.sin(t * 9) * 0.08;
    out.y += 0.26 + Math.sin(t * 9) * 0.1;
    const breath = Math.sin(t * 12) * 0.035;
    out.sx = 1 + breath;
    out.sy = 1 - breath * 0.6;
    out.sz = 1 + breath;
    out.orbitBoost = 2.8;
    limitSwing(unit, out, dir);
  } else {
    const sway = Math.sin(t * ARM_SWAY_SPEED + unit.phase) * ARM_SWAY;
    rig.rightArm.rotation.x = sway;
    rig.leftArm.rotation.x = -sway;
  }
  return out;
}

// Hit recoil, squash and stretch, and the white flash. Returns the z/rot/scale deltas it adds.
function stepHit(unit, dt) {
  const { rig } = unit;
  if (unit.hitAnim <= 0) {
    clearFlash(rig.flashMeshes);
    return { z: 0, rotX: 0, sx: 1, sy: 1, sz: 1 };
  }
  unit.hitAnim = Math.max(0, unit.hitAnim - dt * HIT_RATE);
  const recoil = Math.sin(unit.hitAnim * Math.PI);
  const away = unit.side === 'hero' ? 1 : -1;
  flashRig(rig.flashMeshes, recoil * HIT_FLASH_GAIN, { damped: unit.side === 'enemy' });
  return {
    z: away * recoil * 0.35,
    rotX: -away * recoil * 0.22,
    sx: 1 + recoil * 0.16,
    sy: 1 - recoil * 0.14,
    sz: 1 + recoil * 0.16,
  };
}

// Orbitals with an orbitRadius circle the unit (crystals, halos, spore pods); the rest spin in place.
export function stepOrbitals(rig, t, boost = 1) {
  rig.orbitals.forEach((o, i) => {
    if (o.userData.orbitRadius) {
      const a = o.userData.orbitAngle + t * ORBIT_SPEED;
      o.position.x = Math.cos(a) * o.userData.orbitRadius;
      o.position.z = Math.sin(a) * o.userData.orbitRadius;
      o.position.y = ORBIT_HEIGHT + Math.sin(t * ORBIT_BOB_SPEED + i) * ORBIT_BOB_AMP;
    } else {
      o.rotation.y = t * ORBIT_SPIN * boost + i;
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
  const pose = stepArms(unit, dt, t, bob);
  const hit = stepHit(unit, dt);
  rig.body.position.y = pose.y;
  rig.body.rotation.x = pose.rotX + hit.rotX;
  rig.body.rotation.y = pose.rotY;
  rig.body.scale.set(pose.sx * hit.sx, pose.sy * hit.sy, pose.sz * hit.sz);
  rig.root.position.set(unit.basePos.x, 0, unit.basePos.z + pose.z + hit.z);
  stepOrbitals(rig, t, pose.orbitBoost);
  // idle comes last and may move only nodes the loop does not own (see the rig contract in model-parts.js).
  rig.idle?.(t);
  stepOverlays(unit, t);
}
