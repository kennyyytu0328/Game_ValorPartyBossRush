// 第六章的守護連攜正式加入前,測試用的需解鎖連攜。installFixtureCombo() 回傳移除函式
import { COMBOS, COMBO_BY_ID } from '../src/data/combos.js';
import { BOSS_BY_ID } from '../src/data/bosses.js';

export const FIXTURE_COMBO_ID = 'test-bulwark';
export const FIXTURE_COMBO = {
  id: FIXTURE_COMBO_ID,
  name: '測試聖壁',
  desc: '測試用的守護連攜',
  heroes: ['shield-knight', 'dawn-priest'],
  responds: ['mitigate', 'heal'],
  colors: ['#facc15', '#fde68a'],
  fx: { visual: 'dome', zone: 'heroes', sound: 'ultShield', shake: 'none' },
  requiresUnlock: true,
  parts: [
    { heroId: 'shield-knight', target: 'allAllies', effects: [{ type: 'status', kind: 'mitigate', value: 0.3, duration: 5 }] },
    { heroId: 'dawn-priest', target: 'allAllies', effects: [{ type: 'heal', percentMaxHp: 0.2 }] },
  ],
};

export function installFixtureCombo() {
  COMBOS.push(FIXTURE_COMBO);
  COMBO_BY_ID[FIXTURE_COMBO_ID] = FIXTURE_COMBO;
  return () => {
    COMBOS.splice(COMBOS.indexOf(FIXTURE_COMBO), 1);
    delete COMBO_BY_ID[FIXTURE_COMBO_ID];
  };
}

// 暫時讓某隻王首通給這個連攜;回傳還原函式
export function grantFixtureComboFrom(bossId) {
  const boss = BOSS_BY_ID[bossId];
  const before = boss.rewards;
  boss.rewards = { ...before, unlockCombos: [FIXTURE_COMBO_ID] };
  return () => { boss.rewards = before; };
}
