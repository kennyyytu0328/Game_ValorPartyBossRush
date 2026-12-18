import { t } from './index.js';
import { hasText, attachText, attachKey } from './data-text.js';

// Bosses whose strings live in the catalogs read them through getters, so the text
// follows the active language. Bosses without catalog entries keep their literals.
export function hydrateBossText(boss) {
  const prefix = `boss.${boss.id}`;
  if (!hasText(`${prefix}.name`)) return boss;
  attachText(boss, prefix, ['name']);
  attachText(boss.info, prefix, ['traits', 'tips']);
  attachKey(boss.star3, 'label', `${prefix}.star3`);
  if (hasText(`${prefix}.rescue`)) attachText(boss, prefix, ['rescue']);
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

const hardKey = (def, suffix) => `boss.${def.id}.hard.${suffix}`;

// Normal traits stay first (live getter); Hard traits are appended when the catalog has them.
function attachHardTraits(def) {
  const key = hardKey(def, 'traits');
  if (!hasText(key)) return;
  const normal = Object.getOwnPropertyDescriptor(def.info, 'traits');
  const read = () => (normal.get ? normal.get() : normal.value);
  Object.defineProperty(def.info, 'traits', {
    enumerable: true, configurable: true, get: () => [...read(), ...t(key)],
  });
}

// Expects a Hard definition built by buildHardDef (its info, abilities and phaseHints are fresh copies).
// Live text for the extras a Hard definition adds: extra abilities, phase hints, traits.
// Missing keys fall back to whatever the definition already carries.
export function hydrateHardText(def) {
  attachHardTraits(def);
  for (const ability of def.abilities) {
    const prefix = hardKey(def, `ability.${ability.id}`);
    if (hasText(`${prefix}.name`)) attachText(ability, prefix, ['name', 'hint']);
  }
  for (const phase of Object.keys(def.phaseHints ?? {})) {
    const key = hardKey(def, `phaseHint.${phase}`);
    if (hasText(key)) attachKey(def.phaseHints, phase, key);
  }
  return def;
}
