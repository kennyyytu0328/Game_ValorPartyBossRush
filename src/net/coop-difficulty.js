// Co-op room difficulty rules: which protocol version a guest speaks and when the host may pick Hard.
import { DIFFICULTY_HARD, DIFFICULTY_NORMAL } from '../data/hard.js';
import { normalizeDifficulty } from '../game/difficulty.js';
import { VARIANT_HERO_IDS } from '../data/heroes.js';
import { usesVariant } from '../game/party.js';
import { isHardUnlocked } from '../game/progression.js';
import { MIN_HARD_PROTOCOL, MIN_VARIANT_PROTOCOL } from './protocol.js';

const LEGACY_PROTOCOL = 1;
const MAX_PLAYERS = 5;

// A missing or non-integer `v` is a protocol-1 client.
export function helloVersion(msg) {
  return Number.isInteger(msg?.v) && msg.v >= LEGACY_PROTOCOL ? msg.v : LEGACY_PROTOCOL;
}

const isOutdated = (player) => (player.v ?? LEGACY_PROTOCOL) < MIN_HARD_PROTOCOL;
const lacksVariants = (player) => (player.v ?? LEGACY_PROTOCOL) < MIN_VARIANT_PROTOCOL;
const OUTDATED_KEY = 'coop.error.outdated';

// The party heroes whose host save has a variant active (the feature unlocked and the hero choosing it).
export function variantIdsFor(save, partyIds) {
  return save ? partyIds.filter((id) => usesVariant(save, id)) : [];
}

// Only known variant heroes, each once; anything else from the wire is dropped.
export function cleanVariantIds(ids) {
  return Array.isArray(ids) ? VARIANT_HERO_IDS.filter((id) => ids.includes(id)) : [];
}

// A host room with active variants cannot take a guest whose client cannot rebuild them.
export function variantsRefusal(ids, players) {
  return ids.length > 0 && players.some(lacksVariants) ? OUTDATED_KEY : null;
}

// The error key to answer a joining guest with, or null when they may enter.
export function joinRefusal(room, version) {
  if (room.players.length >= MAX_PLAYERS) return 'coop.error.roomFull';
  if (room.difficulty === DIFFICULTY_HARD && version < MIN_HARD_PROTOCOL) return OUTDATED_KEY;
  if ((room.variantHeroIds?.length ?? 0) > 0 && version < MIN_VARIANT_PROTOCOL) return OUTDATED_KEY;
  return null;
}

// Hard needs the host's Normal clear of this boss and a room with only current clients.
export function checkHostDifficulty(room, difficulty, save) {
  if (normalizeDifficulty(difficulty) !== DIFFICULTY_HARD) return { ok: true, difficulty: DIFFICULTY_NORMAL };
  if (!save || !isHardUnlocked(save, room.bossId)) return { ok: false, reason: 'locked' };
  if (room.players.some(isOutdated)) return { ok: false, reason: 'outdatedGuest' };
  return { ok: true, difficulty: DIFFICULTY_HARD };
}
