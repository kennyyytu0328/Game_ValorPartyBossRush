// Picks the difficulty and the boss definition a battle or result screen works with.
import { BOSS_BY_ID } from '../../data/bosses.js';
import { DIFFICULTY_HARD, DIFFICULTY_NORMAL } from '../../data/hard.js';
import { normalizeDifficulty, resolveBossDef } from '../../game/difficulty.js';
import { battleDifficulty } from '../../game/progression.js';
import { bossDefFromSnap } from '../../net/protocol.js';

// A guest fights what the host's snapshot says; solo and host honour Hard only when it is unlocked.
export function battleSetup(save, params) {
  if (params.coopMode === 'guest') {
    const boss = bossDefFromSnap(params.initialSnap);
    return { difficulty: normalizeDifficulty(boss?.difficulty), boss };
  }
  const base = BOSS_BY_ID[params.bossId];
  if (!base || !save) return { difficulty: DIFFICULTY_NORMAL, boss: base };
  const difficulty = battleDifficulty(save, base.id, params.difficulty);
  return { difficulty, boss: resolveBossDef(base, { difficulty, teamLevel: save.teamLevel }) };
}

// The result screen only needs names, labels and star conditions; a guest never needs the Hard numbers.
export function resultSetup(save, params) {
  if (!Object.hasOwn(BOSS_BY_ID, params?.bossId)) return { difficulty: DIFFICULTY_NORMAL, boss: undefined };
  const base = BOSS_BY_ID[params.bossId];
  if (params.coopMode === 'guest' || !save) {
    return { difficulty: normalizeDifficulty(params.difficulty), boss: base };
  }
  return battleSetup(save, { bossId: base.id, difficulty: params.difficulty });
}

export const isHard = (difficulty) => difficulty === DIFFICULTY_HARD;

// The difficulty a resolved definition was built for (Normal definitions carry none).
export const defDifficulty = (def) => def?.difficulty ?? DIFFICULTY_NORMAL;

// First attempt means the first Normal attempt: Hard is only reachable after a Normal win, and its
// own attempt counter must not replay the one-time tutorial cards.
export function isFirstAttempt(save, bossId, difficulty) {
  if (isHard(difficulty)) return false;
  return (save?.bosses?.[bossId]?.attempts ?? 0) === 0;
}
