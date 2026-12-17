import { attachText } from './data-text.js';

// Hero, passive and skill strings come from the catalogs, so they follow the active language.
export function hydrateHeroText(hero) {
  const prefix = `hero.${hero.id}`;
  attachText(hero, prefix, ['name']);
  attachText(hero.passive, `${prefix}.passive`, ['name', 'desc']);
  hero.skills.forEach((skill, i) => attachText(skill, `${prefix}.skill.${i}`, ['name', 'desc']));
  if (hero.variant) attachText(hero.variant, `${prefix}.variant`, ['name', 'desc']);
  return hero;
}

// Combos and formations: same idea, fields name + desc under `<kind>.<id>`.
export function hydrateNamedText(kind, entry) {
  return attachText(entry, `${kind}.${entry.id}`, ['name', 'desc']);
}
