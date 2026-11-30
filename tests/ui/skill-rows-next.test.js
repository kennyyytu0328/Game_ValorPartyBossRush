import { describe, it, expect } from 'vitest';
import { skillRows } from '../../src/ui/view-models.js';
import { HERO_BY_ID } from '../../src/data/heroes.js';
import { createNewSave } from '../../src/save/schema.js';

const knight = HERO_BY_ID['shield-knight'];
const withLevels = (levels) => {
  const save = createNewSave(0);
  return { ...save, heroes: { ...save.heroes, [knight.id]: { unlocked: true, skillLevels: levels } } };
};
const percent = (scale) => Math.round((scale - 1) * 100);

describe('skillRows nextText', () => {
  it('derives the level 2 text from the upgrade data', () => {
    const rows = skillRows(withLevels([1, 1]), knight);
    knight.skills.forEach((skill, i) => {
      expect(rows[i].nextText).toContain(`效果 +${percent(skill.upgrades[0].powerScale)}%`);
    });
  });
  it('level 3 text mentions the cooldown change when the data has one', () => {
    const rows = skillRows(withLevels([2, 2]), knight);
    knight.skills.forEach((skill, i) => {
      const upgrade = skill.upgrades[1];
      expect(rows[i].nextText).toContain(`效果 +${percent(upgrade.powerScale)}%`);
      if (upgrade.cooldownDelta) expect(rows[i].nextText).toContain(`冷卻 −${-upgrade.cooldownDelta} 秒`);
      else expect(rows[i].nextText).not.toContain('冷卻');
    });
  });
  it('is empty at max level', () => {
    expect(skillRows(withLevels([3, 3]), knight).map((r) => r.nextText)).toEqual(['', '']);
  });
});
