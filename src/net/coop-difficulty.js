// Co-op room difficulty rules: which protocol version a guest speaks and when the host may pick Hard.
import { DIFFICULTY_HARD, DIFFICULTY_NORMAL } from '../data/hard.js';
import { normalizeDifficulty } from '../game/difficulty.js';
import { isHardUnlocked } from '../game/progression.js';
import { MIN_HARD_PROTOCOL } from './protocol.js';

const LEGACY_PROTOCOL = 1;
const MAX_PLAYERS = 5;

// A missing or non-integer `v` is a protocol-1 client.
export function helloVersion(msg) {
  return Number.isInteger(msg?.v) && msg.v >= LEGACY_PROTOCOL ? msg.v : LEGACY_PROTOCOL;
}

const isOutdated = (player) => (player.v ?? LEGACY_PROTOCOL) < MIN_HARD_PROTOCOL;

// The error key to answer a joining guest with, or null when they may enter.
export function joinRefusal(room, version) {
  if (room.players.length >= MAX_PLAYERS) return 'coop.error.roomFull';
  if (room.difficulty === DIFFICULTY_HARD && version < MIN_HARD_PROTOCOL) return 'coop.error.outdated';
  return null;
}

// Hard needs the host's Normal clear of this boss and a room with only current clients.
export function checkHostDifficulty(room, difficulty, save) {
  if (normalizeDifficulty(difficulty) !== DIFFICULTY_HARD) return { ok: true, difficulty: DIFFICULTY_NORMAL };
  if (!save || !isHardUnlocked(save, room.bossId)) return { ok: false, reason: 'locked' };
  if (room.players.some(isOutdated)) return { ok: false, reason: 'outdatedGuest' };
  return { ok: true, difficulty: DIFFICULTY_HARD };
}
