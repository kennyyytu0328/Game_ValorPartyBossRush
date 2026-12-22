// Colours, body archetype, hair, weapon, attack style and projectile of every hero model. Pure data.
// eye: iris colour. brow: slant of the brows, above 0 gentle, below 0 stern. headgear: hero-cute-headgear.js. motif: the
// emblem on the chest and hem. masked, beard, fur (collar) and wings (on the back) are extras.

export const HERO_STYLE = {
  'shield-knight': {
    armor: 0x4b7be5, trim: 0xffd15c, cape: 0x1e3a8a, skin: 0xffdfc4, hair: 0xf5d07a,
    body: 'heavy', hairStyle: 'short', weapon: 'sword-shield', attackStyle: 'slash', ranged: false, projColor: 0x7fd4ff,
    eye: 0x3f7bf0, lashes: true, brow: 0.12, headgear: 'helm', motif: 'star',
  },
  'flame-swordsman': {
    armor: 0xc92a2a, trim: 0xff922b, cape: 0x5c1010, skin: 0xf7cfa8, hair: 0xff5429,
    body: 'heavy', hairStyle: 'spiky', weapon: 'greatsword', attackStyle: 'heavy', ranged: false, projColor: 0xff6b2b,
    eye: 0xd9722a, lashes: false, brow: -0.28, headgear: 'flameBand', motif: 'flame',
  },
  'star-mage': {
    armor: 0x2c3e99, trim: 0x6ce5ff, cape: 0x1a1f5c, skin: 0xffe4cc, hair: 0xd6e8ff,
    body: 'robe', hairStyle: 'bob', weapon: 'star-staff', attackStyle: 'cast', ranged: true, projColor: 0x5ce6ff,
    eye: 0x2fb4e8, lashes: false, brow: -0.1, headgear: 'wizard', motif: 'star',
  },
  'gale-ranger': {
    armor: 0x2b8a3e, trim: 0xb2f2bb, cape: 0x1b5e2a, skin: 0xffe0c2, hair: 0x6b4423,
    body: 'agile', hairStyle: 'ponytail', weapon: 'bow', attackStyle: 'bow', ranged: true, projColor: 0x69f08a,
    eye: 0x2fae6a, lashes: true, brow: 0.1, headgear: 'hood', motif: 'leaf',
  },
  'shadow-blade': {
    armor: 0x3b2259, trim: 0xd06bff, cape: 0x201033, skin: 0xf5d6c6, hair: 0x23192d,
    body: 'agile', hairStyle: 'ponytail', weapon: 'daggers', attackStyle: 'dual', ranged: false, projColor: 0xd06bff,
    eye: 0xe04ad0, lashes: true, brow: -0.4, headgear: 'ninja', motif: 'diamond', masked: true,
  },
  'dawn-priest': {
    armor: 0xf4f1e6, trim: 0xffc93c, cape: 0xe6b800, skin: 0xffe2c6, hair: 0xf2c94c,
    body: 'robe', hairStyle: 'bob', weapon: 'sun-staff', attackStyle: 'cast', ranged: true, projColor: 0xffe680,
    eye: 0xc98a2a, lashes: false, brow: 0.05, headgear: 'halo', motif: 'sun',
  },
  'forest-guardian': {
    armor: 0x4f6d3a, trim: 0x8ce99a, cape: 0x2d4a22, skin: 0xe0a878, hair: 0x7a4a2a,
    body: 'heavy', hairStyle: 'short', weapon: 'hammer-shield', attackStyle: 'heavy', ranged: false, projColor: 0x8ce99a,
    eye: 0x5a8a2e, lashes: false, brow: -0.15, headgear: 'antlers', motif: 'leaf', beard: true,
  },
  'frost-queen': {
    armor: 0x228be6, trim: 0xa5f3fc, cape: 0x1971c2, skin: 0xfff0e6, hair: 0xdbf8ff,
    body: 'robe', hairStyle: 'long', weapon: 'frost-scepter', attackStyle: 'cast', ranged: true, projColor: 0x8ceeff,
    eye: 0x3f9cf0, lashes: true, brow: 0.05, headgear: 'crown', motif: 'diamond',
  },
  'thunder-valkyrie': {
    armor: 0x3b499c, trim: 0xffe066, cape: 0x1e296b, skin: 0xffe4cc, hair: 0xffdf70,
    body: 'heavy', hairStyle: 'ponytail', weapon: 'thunder-hammer', attackStyle: 'heavy', ranged: false, projColor: 0xffe066,
    eye: 0x4a6cf0, lashes: true, brow: -0.15, headgear: 'wings', motif: 'bolt',
  },
  'starlight-bard': {
    armor: 0xdb2777, trim: 0xffe066, cape: 0x6b21a8, skin: 0xffe8d8, hair: 0xf472b6,
    body: 'robe', hairStyle: 'long', weapon: 'harp', attackStyle: 'cast', ranged: true, projColor: 0xf472b6,
    eye: 0xa24af0, lashes: true, brow: 0.18, headgear: 'beret', motif: 'heart',
  },
  'storm-duelist': {
    armor: 0x1d4ed8, trim: 0x7dd3fc, cape: 0x0f172a, skin: 0xf7d8ba, hair: 0xbae6fd,
    body: 'agile', hairStyle: 'spiky', weapon: 'storm-blades', attackStyle: 'dual', ranged: false, projColor: 0x38bdf8,
    eye: 0x2f9cf0, lashes: false, brow: -0.3, headgear: 'boltBand', motif: 'bolt',
  },
  'ember-gunner': {
    armor: 0xc2410c, trim: 0xfbbf24, cape: 0x451a03, skin: 0xf4cea6, hair: 0x3b1705,
    body: 'agile', hairStyle: 'spiky', weapon: 'cannon', attackStyle: 'cannon', ranged: true, projColor: 0xff7a29,
    eye: 0xc9622a, lashes: false, brow: -0.15, headgear: 'goggles', motif: 'flame',
  },
  'glacier-paladin': {
    armor: 0x38bdf8, trim: 0xe0f2fe, cape: 0x0c4a6e, skin: 0xfde4d0, hair: 0xe0f2fe,
    body: 'heavy', hairStyle: 'short', weapon: 'sword-shield', attackStyle: 'slash', ranged: false, projColor: 0x7dd3fc,
    eye: 0x2f8ce0, lashes: true, brow: 0.0, headgear: 'tiara', motif: 'diamond',
  },
  'aurora-oracle': {
    armor: 0x10b981, trim: 0xa7f3d0, cape: 0x064e3b, skin: 0xf6d4b8, hair: 0xccfbf1,
    body: 'robe', hairStyle: 'bob', weapon: 'sun-staff', attackStyle: 'cast', ranged: true, projColor: 0x5eead4,
    eye: 0x22b088, lashes: false, brow: 0.08, headgear: 'circlet', motif: 'leaf',
  },
  'winter-berserker': {
    armor: 0x475569, trim: 0xe2e8f0, cape: 0x1e3a8a, skin: 0xefc29a, hair: 0xcbd5e1,
    body: 'heavy', hairStyle: 'spiky', weapon: 'greatsword', attackStyle: 'heavy', ranged: false, projColor: 0xbae6fd,
    eye: 0x5f8fd0, lashes: false, brow: -0.4, headgear: 'horns', motif: 'diamond', beard: true, fur: true,
  },
  'moon-mystic': {
    armor: 0x6d4fc2, trim: 0xd9dee8, cape: 0x2e1d63, skin: 0xffe6d6, hair: 0xe3e8f5,
    body: 'robe', hairStyle: 'long', weapon: 'frost-scepter', attackStyle: 'cast', ranged: true, projColor: 0xc4b5fd,
    eye: 0x8a63e0, lashes: true, brow: 0.12, headgear: 'moonHat', motif: 'moon',
  },
  'curse-breaker': {
    armor: 0xb91c3c, trim: 0xffd166, cape: 0x4a0d1a, skin: 0xf6d3b6, hair: 0x3a1a14,
    body: 'agile', hairStyle: 'ponytail', weapon: 'bow', attackStyle: 'bow', ranged: true, projColor: 0xffd166,
    eye: 0xc0305a, lashes: true, brow: -0.2, headgear: 'crestHood', motif: 'diamond',
  },
  'void-walker': {
    armor: 0x3b1a6e, trim: 0xe040fb, cape: 0x180a33, skin: 0xe9cdb5, hair: 0x2a1040,
    body: 'agile', hairStyle: 'spiky', weapon: 'storm-blades', attackStyle: 'dual', ranged: false, projColor: 0xe040fb,
    eye: 0xd040f0, lashes: false, brow: -0.35, headgear: 'scarf', motif: 'diamond', masked: true,
  },
  'seraph-healer': {
    armor: 0xfaf4e4, trim: 0xf2c94c, cape: 0xe8d8a8, skin: 0xffe6d2, hair: 0xf6dc8a,
    body: 'robe', hairStyle: 'long', weapon: 'sun-staff', attackStyle: 'cast', ranged: true, projColor: 0xfff0a0,
    eye: 0x4a9cf0, lashes: true, brow: 0.2, headgear: 'halo', motif: 'heart', wings: true,
  },
  'tide-warden': {
    armor: 0x0f766e, trim: 0x67e8f9, cape: 0x134e4a, skin: 0xe8c6a4, hair: 0x1e3a5f,
    body: 'heavy', hairStyle: 'short', weapon: 'trident-shell', attackStyle: 'slash', ranged: false, projColor: 0x67e8f9,
    eye: 0x1fa8a0, lashes: false, brow: -0.12, headgear: 'finHelm', motif: 'drop',
  },
  'swamp-jaguar': {
    cape: 0x4f7a34, skin: 0xd9962b, hair: 0x1c1710,
    body: 'quadruped', attackStyle: 'dual', ranged: false, projColor: 0x9bff7a,
  },
};
