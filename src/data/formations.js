// 陣形:全隊共用的加成與代價。mods 缺的欄位視為 1(無變化)。數值於第 14 項任務調整
export const FORMATIONS = [
  { id: 'balanced', name: '均衡', desc: '沒有加成,也沒有代價', mods: {} },
  {
    id: 'iron-wall', name: '鐵壁陣', desc: '全隊受到的傷害變少,但攻擊變慢', mods: { damageTaken: 0.8, attackSpeed: 0.85 },
  },
  {
    id: 'assault', name: '突擊陣', desc: '全隊打得更痛,但受到的治療變少', mods: { damageDealt: 1.15, healingTaken: 0.75 },
  },
  {
    id: 'renewal', name: '回春陣', desc: '全隊受到的治療變多,但打得比較輕', mods: { healingTaken: 1.3, damageDealt: 0.9 },
  },
];

export const FORMATION_BY_ID = Object.fromEntries(FORMATIONS.map((f) => [f.id, f]));

export const DEFAULT_FORMATION_ID = 'balanced';
