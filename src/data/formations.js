// 陣形:全隊共用的加成與代價。mods 缺的欄位視為 1(無變化)。數值於第 14 項任務調整
import { hydrateNamedText } from '../i18n/hero-text.js';

export const FORMATIONS = [
  { id: 'balanced', name: '均衡', desc: '沒有加成,也沒有代價', mods: {} },
  {
    id: 'iron-wall', name: '鐵壁陣', desc: '全隊受到的傷害變少,但攻擊變慢', mods: { damageTaken: 0.85, attackSpeed: 0.8 },
  },
  {
    id: 'assault', name: '突擊陣', desc: '全隊打得更痛,但受到的治療變少', mods: { damageDealt: 1.15, healingTaken: 0.9 },
  },
  {
    id: 'renewal', name: '回春陣', desc: '全隊受到的治療變多,但打得比較輕', mods: { healingTaken: 1.3, damageDealt: 0.9 },
  },
];

FORMATIONS.forEach((f) => hydrateNamedText('formation', f));

// 無原型物件:'toString'、'__proto__' 這類繼承名稱查不到
export const FORMATION_BY_ID = Object.assign(Object.create(null), Object.fromEntries(FORMATIONS.map((f) => [f.id, f])));

export const DEFAULT_FORMATION_ID = 'balanced';
