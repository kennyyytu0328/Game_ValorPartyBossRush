// 招式對應表:每個英雄大招與魔王招式對應的畫面、聲音、震動。純資料,不碰 DOM 與音訊。
import { ultimateSound } from '../audio/hero-sounds.js';

export const ULTIMATE_INDEX = 1;
export const CUTIN_MS = 400;
export const HIT_STOP_MS = 120;

export const SHAKES = {
  light: { px: 3, ms: 200, rank: 1 },
  medium: { px: 6, ms: 300, rank: 2 },
  heavy: { px: 12, ms: 400, rank: 3 },
  'heavy-v': { px: 12, ms: 400, rank: 3 },
};

// parts:畫面用的子節點數(上限 12);ms:演出長度(上限 900)
export const VISUALS = {
  dome: { parts: 6, ms: 700 },
  'fire-sweep': { parts: 5, ms: 600 },
  meteors: { parts: 8, ms: 850 },
  wind: { parts: 6, ms: 800 },
  slash: { parts: 2, ms: 450 },
  'light-wave': { parts: 8, ms: 800 },
  'leaf-wave': { parts: 7, ms: 800 },
  blizzard: { parts: 10, ms: 850 },
  burst: { parts: 5, ms: 500 },
  fist: { parts: 6, ms: 600 },
  'poison-cloud': { parts: 7, ms: 850 },
  shockwave: { parts: 3, ms: 700 },
  'boss-wave': { parts: 4, ms: 600 },
  'valor-burst': { parts: 6, ms: 800 },
};

const fx = (visual, zone, sound, shake) => ({ visual, zone, sound, shake });

export const ULTIMATE_FX = {
  'shield-knight': fx('dome', 'heroes', ultimateSound('shield-knight'), 'none'),
  'flame-swordsman': fx('fire-sweep', 'enemies', ultimateSound('flame-swordsman'), 'medium'),
  'star-mage': fx('meteors', 'enemies', ultimateSound('star-mage'), 'medium'),
  'gale-ranger': fx('wind', 'self', ultimateSound('gale-ranger'), 'none'),
  'shadow-blade': fx('slash', 'target', ultimateSound('shadow-blade'), 'medium'),
  'dawn-priest': fx('light-wave', 'heroes', ultimateSound('dawn-priest'), 'none'),
  'forest-guardian': fx('leaf-wave', 'heroes', ultimateSound('forest-guardian'), 'none'),
  'frost-queen': fx('blizzard', 'enemies', ultimateSound('frost-queen'), 'light'),
  'thunder-valkyrie': fx('burst', 'target', ultimateSound('thunder-valkyrie'), 'medium'),
  'starlight-bard': fx('light-wave', 'heroes', ultimateSound('starlight-bard'), 'none'),
  'storm-duelist': fx('slash', 'target', ultimateSound('storm-duelist'), 'medium'),
  'ember-gunner': fx('fire-sweep', 'enemies', ultimateSound('ember-gunner'), 'medium'),
  'glacier-paladin': fx('dome', 'heroes', ultimateSound('glacier-paladin'), 'none'),
  'aurora-oracle': fx('light-wave', 'heroes', ultimateSound('aurora-oracle'), 'none'),
  'winter-berserker': fx('blizzard', 'enemies', ultimateSound('winter-berserker'), 'medium'),
  'moon-mystic': fx('meteors', 'enemies', ultimateSound('moon-mystic'), 'medium'),
  'curse-breaker': fx('burst', 'target', ultimateSound('curse-breaker'), 'medium'),
  'void-walker': fx('slash', 'target', ultimateSound('void-walker'), 'medium'),
  'seraph-healer': fx('dome', 'heroes', ultimateSound('seraph-healer'), 'none'),
  'tide-warden': fx('dome', 'heroes', ultimateSound('tide-warden'), 'none'),
  'swamp-jaguar': fx('slash', 'target', ultimateSound('swamp-jaguar'), 'medium'),
};

export const ABILITY_FX = {
  'earth-smash': fx('fist', 'target', 'bossBoom', 'heavy-v'),
  'spore-burst': fx('poison-cloud', 'heroes', 'bossPoison', 'heavy'),
  'war-cry': fx('shockwave', 'boss', 'bossRoar', 'light'),
  'call-goblins': fx('none', 'none', 'bossHorn', 'light'),
  'magma-shell': fx('shockwave', 'boss', 'bossRoar', 'light'),
  'molten-slam': fx('fist', 'target', 'bossBoom', 'heavy-v'),
  'summon-imps': fx('none', 'none', 'bossHorn', 'light'),
  'inferno-chant': fx('boss-wave', 'heroes', 'bossBoom', 'heavy'),
  'dragon-breath': fx('boss-wave', 'heroes', 'bossBoom', 'heavy'),
  'dragon-roar': fx('shockwave', 'boss', 'bossRoar', 'light'),
  'avalanche-slam': fx('fist', 'target', 'bossBoom', 'heavy-v'),
  'frost-bite': fx('blizzard', 'heroes', 'ultBlizzard', 'heavy'),
  'summon-wisp': fx('none', 'none', 'bossHorn', 'light'),
  'glacial-curse': fx('boss-wave', 'heroes', 'bossBoom', 'heavy'),
  'frost-barrier': fx('shockwave', 'boss', 'bossRoar', 'light'),
  'blizzard-breath': fx('blizzard', 'heroes', 'ultBlizzard', 'heavy'),
  'absolute-zero': fx('shockwave', 'boss', 'bossRoar', 'light'),
  'stone-dive': fx('fist', 'target', 'bossBoom', 'heavy-v'),
  'abyss-howl': fx('boss-wave', 'heroes', 'bossBoom', 'heavy'),
  'shadow-ambush': fx('slash', 'target', 'bossBoom', 'heavy-v'),
  'shadow-veil': fx('shockwave', 'boss', 'bossRoar', 'light'),
  'void-chant': fx('boss-wave', 'heroes', 'bossBoom', 'heavy'),
  'void-cage': fx('burst', 'target', 'bossRoar', 'light'),
  'warden-slash': fx('fist', 'target', 'bossBoom', 'heavy-v'),
  'temple-hymn': fx('boss-wave', 'heroes', 'bossBoom', 'heavy'),
  'gale-ambush': fx('slash', 'target', 'bossBoom', 'heavy-v'),
  'call-hawks': fx('none', 'none', 'bossHorn', 'light'),
  'holy-chant': fx('light-wave', 'heroes', 'bossBoom', 'heavy'),
  'radiant-ward': fx('shockwave', 'boss', 'bossRoar', 'light'),
  'dark-ambush': fx('slash', 'target', 'bossBoom', 'heavy-v'),
  'claw-crush': fx('fist', 'target', 'bossBoom', 'heavy-v'),
  'coral-ambush': fx('slash', 'target', 'bossBoom', 'heavy-v'),
  'bubble-cage': fx('burst', 'target', 'bossRoar', 'light'),
  'call-piranhas': fx('none', 'none', 'bossHorn', 'light'),
  'abyss-chant': fx('boss-wave', 'heroes', 'bossBoom', 'heavy'),
  'tidal-wave': fx('boss-wave', 'heroes', 'nukeCrash', 'heavy'),
  'jaw-crush': fx('fist', 'target', 'bossBoom', 'heavy'),
  'mud-ambush': fx('slash', 'target', 'bossBoom', 'heavy-v'),
  'call-leeches': fx('none', 'none', 'bossHorn', 'light'),
  gulp: fx('boss-wave', 'heroes', 'bossBoom', 'heavy'),
  'sticky-goo': fx('burst', 'target', 'bossRoar', 'light'),
  'jelly-shell': fx('shockwave', 'boss', 'bossRoar', 'light'),
  'final-wave': fx('boss-wave', 'heroes', 'nukeCrash', 'heavy'),
  // Hard blasts of the chapter bosses: 4-3 borrows the purple-green cloud of the spore king (chapter 4's only party-wide look is the
  // ocean wave, which these must not use); 5-3 reuses the gold light wave
  'void-collapse': fx('poison-cloud', 'heroes', 'nukeCrash', 'heavy'),
  'final-judgment': fx('light-wave', 'heroes', 'nukeCrash', 'heavy'),
  // 7-3: the plague lands on one hero and the surge rolls over the party, both as the green cloud
  'plague-touch': fx('poison-cloud', 'target', 'bossPoison', 'light'),
  'miasma-surge': fx('poison-cloud', 'heroes', 'nukeCrash', 'heavy'),
  'rot-bloom': fx('poison-cloud', 'target', 'bossPoison', 'light'),
};

const hasEffect = (def, type) => (def.effects ?? []).some((e) => e.type === type);

export function isDamaging(def) {
  return hasEffect(def, 'damage');
}

export function ultimateFx(heroDef) {
  const known = ULTIMATE_FX[heroDef.id];
  if (known) return known;
  const ult = heroDef.skills[ULTIMATE_INDEX];
  if (isDamaging(ult)) {
    return fx('burst', ult.target === 'focus' ? 'target' : 'enemies', 'ultGeneric', 'medium');
  }
  const mitigates = (ult.effects ?? []).some((e) => e.type === 'status' && e.kind === 'mitigate');
  if (hasEffect(ult, 'shield') || mitigates) return ULTIMATE_FX['shield-knight'];
  if (hasEffect(ult, 'heal') || hasEffect(ult, 'cleanse')) return ULTIMATE_FX['dawn-priest'];
  return ULTIMATE_FX['gale-ranger'];
}

export function abilityFx(abilityDef) {
  const known = ABILITY_FX[abilityDef.id];
  if (known) return known;
  if (hasEffect(abilityDef, 'summon')) return ABILITY_FX['call-goblins'];
  if (isDamaging(abilityDef)) {
    return abilityDef.target === 'allHeroes'
      ? fx('boss-wave', 'heroes', 'bossBoom', 'heavy')
      : ABILITY_FX['earth-smash'];
  }
  return ABILITY_FX['war-cry'];
}
