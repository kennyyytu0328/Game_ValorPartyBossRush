import { hasText, attachText, attachKey } from './data-text.js';

// Bosses whose strings live in the catalogs read them through getters, so the text
// follows the active language. Bosses without catalog entries keep their literals.
export function hydrateBossText(boss) {
  const prefix = `boss.${boss.id}`;
  if (!hasText(`${prefix}.name`)) return boss;
  attachText(boss, prefix, ['name']);
  attachText(boss.info, prefix, ['traits', 'tips']);
  attachKey(boss.star3, 'label', `${prefix}.star3`);
  if (boss.phaseHints) {
    boss.phaseHints = { ...boss.phaseHints };
    for (const phase of Object.keys(boss.phaseHints)) attachKey(boss.phaseHints, phase, `${prefix}.phaseHint.${phase}`);
  }
  for (const ability of boss.abilities) {
    attachText(ability, `${prefix}.ability.${ability.id}`, ['name', 'hint']);
  }
  for (const [minionId, minion] of Object.entries(boss.minions)) {
    attachKey(minion, 'name', `enemy.${minionId}.name`);
  }
  return boss;
}
