// Pure Co-op protocol helpers: room codes, state serialization/hydration, ownership rules, and quick pings.
import { BOSS_BY_ID } from '../data/bosses.js';
import { heroDefFor } from '../data/heroes.js';
import { DIFFICULTY_NORMAL } from '../data/hard.js';
import { normalizeDifficulty, resolveBossDef } from '../game/difficulty.js';

export const ROOM_PREFIX = 'vpbr-';
export const CODE_LENGTH = 5;
// v2 adds the room difficulty; a guest below MIN_HARD_PROTOCOL cannot play Hard.
// v3 adds Valor Strike commands.
// v4 adds skill variants: heroes carry `skillVariant` and the room lists `variantHeroIds`.
// v5 adds the plague and the swamp jaguar
export const PROTOCOL_VERSION = 5;
export const MIN_HARD_PROTOCOL = 3;
export const MIN_VARIANT_PROTOCOL = 4;
export const MIN_CH7_FINALE_PROTOCOL = 5;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const PLAYER_COLORS = [
  '#facc15', '#38bdf8', '#fb7185', '#4ade80', '#c084fc',
];

// Ping text lives in the catalogs (`coop.ping.<id>`); only the id crosses the wire.
export const PING_DEFS = [
  { id: 'interrupt' },
  { id: 'shield' },
  { id: 'heal' },
  { id: 'focus' },
  { id: 'nice' },
];

export function generateRoomCode(rand = Math.random) {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i += 1) {
    code += CODE_CHARS[Math.floor(rand() * CODE_CHARS.length)];
  }
  return code;
}

export function normalizeRoomCode(raw) {
  return String(raw ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function roomPeerId(code) {
  return `${ROOM_PREFIX}${normalizeRoomCode(code)}`;
}

// `name` is a snapshot in the host's language; receivers resolve names from ids (see unitName).
function stripHero(hero) {
  const { def: _def, name: _name, ...rest } = hero;
  return rest;
}

function findMinionKey(bossDef, unitDef) {
  if (!bossDef?.minions) return '';
  return Object.keys(bossDef.minions).find((key) => bossDef.minions[key] === unitDef) ?? '';
}

function stripEnemy(enemy, bossDef) {
  const { def, name: _name, ...rest } = enemy;
  if (enemy.kind === 'minion') {
    return { ...rest, minionKey: findMinionKey(bossDef, def) };
  }
  return rest;
}

// Convert a live engine state into a compact JSON-serializable snapshot (no static `.def` trees).
export function serializeState(state) {
  const bossDef = state.boss.def;
  const { def: _bossDef, name: _bossName, ...bossRest } = state.boss;
  return {
    bossId: bossDef.id,
    difficulty: bossDef.difficulty ?? DIFFICULTY_NORMAL,
    bossLevel: bossDef.scaledLevel ?? null,
    time: state.time,
    seed: state.seed,
    heroes: state.heroes.map(stripHero),
    enemies: state.enemies.map((e) => stripEnemy(e, bossDef)),
    focusId: state.focusId,
    nextMinionId: state.nextMinionId,
    boss: bossRest,
    comboPrep: state.comboPrep ? { ...state.comboPrep } : null,
    log: state.log,
    formationId: state.formationId,
    formationSwitched: state.formationSwitched,
    unlockedCombos: [...(state.unlockedCombos ?? [])],
    valor: state.valor ? { ...state.valor, prep: state.valor.prep ? { ...state.valor.prep } : null } : null,
    outcome: state.outcome,
  };
}

// Rebuild the exact definition the host fights: unknown difficulty is Normal, a bad level is clamped.
export function bossDefFromSnap(snap) {
  if (!Object.prototype.hasOwnProperty.call(BOSS_BY_ID, snap?.bossId)) return null;
  const base = BOSS_BY_ID[snap.bossId];
  return resolveBossDef(base, { difficulty: normalizeDifficulty(snap.difficulty), teamLevel: snap.bossLevel });
}

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// A garbled valor value becomes null (no gauge); prep is kept only as a plain object
function hydrateValor(raw) {
  if (!isPlainObject(raw) || !Number.isFinite(raw.gauge) || !Number.isFinite(raw.max)) return null;
  return { ...raw, prep: isPlainObject(raw.prep) ? { ...raw.prep } : null };
}

// Reattach static hero/boss/minion `.def` references so the snapshot works with all UI/3D/engine readers.
export function hydrateState(snap) {
  const bossDef = bossDefFromSnap(snap);
  if (!bossDef) return null;
  return {
    time: snap.time,
    seed: snap.seed,
    heroes: snap.heroes.map((h) => ({ ...h, def: heroDefFor(h.id, h.skillVariant === true) })),
    enemies: snap.enemies.map((e) => {
      if (e.kind === 'boss') return { ...e, def: bossDef };
      const { minionKey, ...rest } = e;
      return { ...rest, def: bossDef.minions?.[minionKey] ?? null };
    }),
    focusId: snap.focusId,
    nextMinionId: snap.nextMinionId,
    boss: { ...snap.boss, def: bossDef },
    comboPrep: snap.comboPrep ? { ...snap.comboPrep } : null,
    log: snap.log,
    formationId: snap.formationId,
    formationSwitched: snap.formationSwitched,
    unlockedCombos: Array.isArray(snap.unlockedCombos) ? snap.unlockedCombos.filter((id) => typeof id === 'string') : [],
    valor: hydrateValor(snap.valor),
    outcome: snap.outcome,
  };
}

// A player can control any hero assigned to them; Host can also intervene on unassigned (AI) heroes.
export function canPlayerControlHero(assignments, playerId, heroId, isHost) {
  const owner = assignments?.[heroId] ?? null;
  if (owner === playerId) return true;
  if (isHost && owner === null) return true;
  return false;
}

// Determines whether a player can interact with a combo and whether two different human players must both press.
export function comboControlForPlayer(combo, assignments, playerId, isHost) {
  const controllableHeroes = combo.heroes.filter((id) => canPlayerControlHero(assignments, playerId, id, isHost));
  const [ownerA, ownerB] = combo.heroes.map((id) => assignments?.[id] ?? null);
  const needsPartner = Boolean(ownerA && ownerB && ownerA !== ownerB);
  return { controllableHeroes, needsPartner };
}

export function sanitizeAssignments(partyIds, assignments, validPlayerIds) {
  const valid = new Set(validPlayerIds);
  const next = {};
  for (const heroId of partyIds) {
    const owner = assignments?.[heroId] ?? null;
    next[heroId] = owner && valid.has(owner) ? owner : null;
  }
  return next;
}
