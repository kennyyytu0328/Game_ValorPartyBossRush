// Co-op lobby pieces for the room difficulty: the host's toggle and the guests' read-only badge.
import { DIFFICULTY_HARD, DIFFICULTY_NORMAL } from '../../data/hard.js';
import { isHardUnlocked } from '../../game/progression.js';
import { t } from '../../i18n/index.js';
import { difficultyToggle } from '../difficulty-toggle.js';
import { h } from '../dom.js';

export const roomIsHard = (room) => room?.difficulty === DIFFICULTY_HARD;

const REFUSAL_KEY = { locked: 'coop.hard.locked', outdatedGuest: 'coop.hard.guestOutdated' };

export function hardBadge() {
  return h('span', { class: 'difficulty-badge', text: t('difficulty.hard') });
}

// Host only: a refused switch toasts why and leaves the room as it was.
export function hostDifficultyToggle({ room, hostSave, coop, toast }) {
  return difficultyToggle({
    value: room.difficulty ?? DIFFICULTY_NORMAL,
    hardUnlocked: isHardUnlocked(hostSave, room.bossId),
    onChange: (difficulty) => {
      const outcome = coop.hostSetDifficulty(difficulty, hostSave);
      if (!outcome.ok) toast(t(REFUSAL_KEY[outcome.reason] ?? REFUSAL_KEY.locked));
    },
  });
}
