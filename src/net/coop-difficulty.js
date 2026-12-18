// Co-op room difficulty rules: which protocol version a guest speaks and when the host may pick Hard.
import { DIFFICULTY_HARD, DIFFICULTY_NORMAL } from '../data/hard.js';
import { normalizeDifficulty } from '../game/difficulty.js';
import { VARIANT_HERO_IDS } from '../data/heroes.js';
import { usesVariant } from '../game/party.js';
import { isHardUnlocked } from '../game/progression.js';
import { MIN_CH7_FINALE_PROTOCOL, MIN_HARD_PROTOCOL, MIN_VARIANT_PROTOCOL } from './protocol.js';

const LEGACY_PROTOCOL = 1;
const MAX_PLAYERS = 5;

// A missing or non-integer `v` is a protocol-1 client.
export function helloVersion(msg) {
  return Number.isInteger(msg?.v) && msg.v >= LEGACY_PROTOCOL ? msg.v : LEGACY_PROTOCOL;
}

const isOutdated = (player) => (player.v ?? LEGACY_PROTOCOL) < MIN_HARD_PROTOCOL;
const lacksVariants = (player) => (player.v ?? LEGACY_PROTOCOL) < MIN_VARIANT_PROTOCOL;
const OUTDATED_KEY = 'coop.error.outdated';
const FINALE_BOSS_ID = 'plague-matron';
const FINALE_HERO_ID = 'swamp-jaguar';

// The plague matron and the swamp jaguar exist only for protocol 5 clients.
export const needsFinaleProtocol = (bossId, partyIds) => bossId === FINALE_BOSS_ID || partyIds.includes(FINALE_HERO_ID);
const lacksFinale = (player) => (player.v ?? LEGACY_PROTOCOL) < MIN_CH7_FINALE_PROTOCOL;

// A host room on the finale content cannot take, or switch to it with, a guest that cannot rebuild it.
export const finaleRoomRefusal = (bossId, partyIds, players) => needsFinaleProtocol(bossId, partyIds) && players.some(lacksFinale);

// Join side of the same rule: the guest's version is known, the room is not yet changed.
export const finaleRefusal = (room, version) => needsFinaleProtocol(room.bossId, room.partyIds ?? []) && version < MIN_CH7_FINALE_PROTOCOL;

// The party heroes whose host save has a variant active (the feature unlocked and the hero choosing it).
export function variantIdsFor(save, partyIds) {
  return save ? partyIds.filter((id) => usesVariant(save, id)) : [];
}

// Only known variant heroes, each once; anything else from the wire is dropped.
export function cleanVariantIds(ids) {
  return Array.isArray(ids) ? VARIANT_HERO_IDS.filter((id) => ids.includes(id)) : [];
}

// A host room with active variants cannot take a guest whose client cannot rebuild them.
export const variantsRefusal = (ids, players) => ids.length > 0 && players.some(lacksVariants);

// The error key to answer a joining guest with, or null when they may enter.
export function joinRefusal(room, version) {
  if (room.players.length >= MAX_PLAYERS) return 'coop.error.roomFull';
  if (room.difficulty === DIFFICULTY_HARD && version < MIN_HARD_PROTOCOL) return OUTDATED_KEY;
  if ((room.variantHeroIds?.length ?? 0) > 0 && version < MIN_VARIANT_PROTOCOL) return OUTDATED_KEY;
  if (finaleRefusal(room, version)) return OUTDATED_KEY;
  return null;
}

// Hard needs the host's Normal clear of this boss and a room with only current clients.
export function checkHostDifficulty(room, difficulty, save) {
  if (normalizeDifficulty(difficulty) !== DIFFICULTY_HARD) return { ok: true, difficulty: DIFFICULTY_NORMAL };
  if (!save || !isHardUnlocked(save, room.bossId)) return { ok: false, reason: 'locked' };
  if (room.players.some(isOutdated)) return { ok: false, reason: 'outdatedGuest' };
  return { ok: true, difficulty: DIFFICULTY_HARD };
}
