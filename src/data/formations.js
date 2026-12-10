// 陣形:全隊共用的加成與代價。mods 缺的欄位視為 1(無變化)。數值於第 14 項任務調整
import { hydrateNamedText } from '../i18n/hero-text.js';

export const FORMATIONS = [
  { id: 'balanced', mods: {} },
  {
    id: 'iron-wall', mods: { damageTaken: 0.85, attackSpeed: 0.8 },
  },
  {
    id: 'assault', mods: { damageDealt: 1.15, healingTaken: 0.9 },
  },
  {
    id: 'renewal', mods: { healingTaken: 1.3, damageDealt: 0.9 },
  },
];

FORMATIONS.forEach((f) => hydrateNamedText('formation', f));

// 無原型物件:'toString'、'__proto__' 這類繼承名稱查不到
export const FORMATION_BY_ID = Object.assign(Object.create(null), Object.fromEntries(FORMATIONS.map((f) => [f.id, f])));

export const DEFAULT_FORMATION_ID = 'balanced';
