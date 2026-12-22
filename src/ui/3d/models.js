// Hero and enemy model entry points. The overlays every rig shares live in shared-overlays.js.
import { Group } from './vendor/three-slim.js';
import { bossLook, minionLook } from './appearance.js';
import { ENEMY_BUILDERS } from './bosses/index.js';
import { BOSS_BY_ID } from '../../data/bosses.js';
import { attachSharedOverlays, ROLE_RING } from './shared-overlays.js';

export { createHeroModel } from './hero-model.js';

// The unit carries its own key in the boss's minions table; identity matching is the fallback for old units.
function minionIdOf(unit, bossId) {
  if (unit.minionId) return unit.minionId;
  const minions = BOSS_BY_ID[bossId]?.minions ?? {};
  const found = Object.keys(minions).find((id) => minions[id] === unit.def);
  if (!found) throw new Error(`missing appearance: minion of ${bossId}`);
  return found;
}

export function createEnemyModel(unit, bossId) {
  const root = new Group();
  const body = new Group();
  root.add(body);

  const flashMeshes = [];
  const orbitals = [];

  const look = unit.kind === 'minion' ? minionLook(minionIdOf(unit, bossId)) : bossLook(bossId);
  const built = ENEMY_BUILDERS[look.model](body, flashMeshes, orbitals);
  // A builder with a second look (a boss that transforms) hands its switch to the scene through the root's userData.
  if (built.setPhase) root.userData.setPhase = built.setPhase;
  const overlays = attachSharedOverlays(root, built.radius, built.headHeight * 0.85, ROLE_RING.enemy);

  return {
    id: unit.id,
    side: 'enemy',
    kind: unit.kind,
    root,
    body,
    leftArm: built.leftArm,
    rightArm: built.rightArm,
    orbitals,
    flashMeshes,
    ranged: look.ranged,
    projColor: look.projColor,
    headHeight: built.headHeight,
    radius: built.radius,
    idle: built.idle ?? null,
    ...(built.strikeDip === undefined ? {} : { strikeDip: built.strikeDip }),
    ...overlays,
  };
}

export { ENEMY_BUILDERS };
