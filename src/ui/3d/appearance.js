// Data-driven look of every boss, minion and chapter map. Adding content means adding rows here.
// A missing record throws: there is deliberately no fallback to another chapter's or boss's look.
import { STREAM_ARC } from './stream-arc.js';
import {
  CRAB_SEABED, LEVIATHAN_SEABED, SIREN_SEABED, crabProps, leviathanProps, seaMapProps, sirenProps,
} from './appearance-ch6.js';
import {
  CROCODILE_POND, MATRON_POND, SLIME_POND, bogWater, crocodileProps, matronProps, mireMapProps, slimeProps,
} from './appearance-ch7.js';

const PROJ_DEFAULT = 0xff7043;
const PROJ_SPORE = 0x52ffc8;
const PROJ_FROST = 0x7dd3fc;
const PROJ_VOID = 0xd946ef;
const PROJ_SKY = 0xffe28a;
const PROJ_SEA = 0x7ee8fa;

// Placement rules every prop spot obeys: nothing closer to the arena centre than PROP_KEEP_OUT, and nothing
// in front of the party (z > FRONT_LINE) unless it stands at least FRONT_SIDE_MIN to the side. The camera
// looks from the hero side towards the boss, so a tall prop in that strip would hide a stand position.
export const PROP_KEEP_OUT = 6.0;

// The pool keeps the glow and drift of the star pool it replaced; its colours come from the scene recipe.
const POOL_EMISSIVE = 0.9;
const POOL_FLOW = 0.05;
const DIM_POOL_EMISSIVE = 0.5; // the two lesser voids glow less: a bright pool over a dark floor reads as a flat sheet
const STAR_STYLE = { style: 'starPool' };
const VOID_POOL = { shape: 'pond', ...STAR_STYLE, at: [9.0, -7.4], emissiveIntensity: POOL_EMISSIVE, flowSpeed: POOL_FLOW };
// Fresh arrays per call so no two bosses share a mutable spot list.
const voidLanternSpots = () => [[-6.0, -3.8], [6.0, -3.8], [-6.8, 3.0], [6.8, 3.0], [-4.2, -7.2], [4.2, -7.2]];

const LAVA_EMISSIVE = 1.1;
const LAVA_FLOW = 0.1;
const CALM_EMISSIVE = 0.35;
const CALM_FLOW = 0.18;
// A frozen pond hardly glows (a glowing sheet over a snow field reads as a flat colour) and hardly drifts.
const ICE_EMISSIVE = 0.12;
const ICE_FLOW = 0.02;

const LIQUID_FEEL = {
  lava: { emissiveIntensity: LAVA_EMISSIVE, flowSpeed: LAVA_FLOW },
  ice: { emissiveIntensity: ICE_EMISSIVE, flowSpeed: ICE_FLOW },
};
const CALM_FEEL = { emissiveIntensity: CALM_EMISSIVE, flowSpeed: CALM_FLOW };

// `shape` ('pond' | 'river') and its placement: a pond has `at` ([x, z], world units), a river has `arc` (canvas
// units, see stream-arc.js). The liquid's colours come from the recipe (liquidColor), never from this row. A
// placement may override the feel.
const liquid = (kind, placement = {}) => ({ kind, ...(LIQUID_FEEL[kind] ?? CALM_FEEL), ...placement });

const MEADOW_STREAM = { shape: 'river', arc: STREAM_ARC };

// Sunlit meadow of stage 1-1. Colours name a recipe role ('dominant' | 'secondaryA' | 'secondaryB' | 'accent').
// Spots are [x, z, scale]; the stream arcs round the back-right edge of the
// ground (radius about 12) so nothing is placed on it.
const meadowProps = () => [
  { kind: 'backdrop', shape: 'trees' },
  {
    kind: 'rocks',
    spots: [
      [-8.8, -5.2, 1.35], [-6.0, -9.0, 1.15], [-10.4, 0.4, 1.25], [-8.6, 4.8, 1.05], [9.9, 1.6, 1.2],
      [3.4, -9.4, 0.95], [7.2, -6.6, 1.1], [9.6, 6.0, 0.95], [-9.4, 7.0, 0.9],
    ],
    color: 'secondaryA',
    texture: 'moss-stone',
  },
  {
    kind: 'trees',
    spots: [[-10.6, -6.4, 0.9], [-4.2, -10.4, 1.0], [-12.4, -2.4, 0.85], [12.8, 4.6, 0.85]],
  },
  {
    kind: 'stumps',
    spots: [[-11.2, -4.0, 1.1, 0.4, 'stump'], [-6.8, -8.0, 1.2, 0.5, 'log'], [7.6, 7.4, 1.0, 0, 'stump'], [-7.6, 8.0, 0.9, 1.2, 'stump']],
  },
  {
    kind: 'grass',
    spots: [
      [-7.4, -3.6, 1.1], [-9.8, -3.0, 1.2], [-5.3, -7.4, 1.0], [-7.9, -7.4, 1.2], [-9.2, 2.8, 1.1], [-8.0, 1.6, 0.9],
      [-7.2, 5.6, 1.0], [-10.2, 6.0, 1.1], [2.2, -8.6, 1.1], [5.0, -8.4, 1.0], [6.2, -5.4, 1.1], [8.4, -4.2, 1.0],
      [8.2, 0.4, 1.0], [8.8, 3.2, 1.1], [7.3, 5.2, 1.0], [10.4, 5.2, 1.1], [6.6, 8.0, 0.9], [-3.6, -8.6, 1.0],
      [-1.0, -9.6, 1.1], [11.2, 1.0, 1.0],
    ],
  },
  {
    kind: 'flowers',
    spots: [
      [-8.4, -1.8, 1.0], [-6.6, -6.2, 1.1], [-9.0, 3.6, 1.0], [-6.9, 6.4, 1.0], [4.0, -8.1, 1.0],
      [7.4, -2.4, 1.1], [9.2, 2.0, 1.0], [8.4, 6.4, 1.0], [-4.6, -9.6, 1.0],
    ],
  },
  { kind: 'lanterns', spots: [[-6.6, -3.4], [6.6, -3.4], [-7.0, 3.4], [7.0, 3.4]], color: 'secondaryB' },
];

// Dark void of stage 4-3. Spots are [x, z, scale], with [rotation, kind] for ruins and [height] for shards.
const voidMageProps = () => [
  { kind: 'backdrop', shape: 'islands' },
  {
    kind: 'rocks',
    spots: [[-9.4, -1.0, 1.2], [-6.4, -8.6, 1.05], [3.6, -10.0, 1.1], [10.2, 0.2, 1.2], [-9.0, 6.2, 0.95], [9.6, 6.8, 1.05]],
    color: 'dominant',
    texture: 'stone',
  },
  {
    kind: 'ruins',
    spots: [
      [0, -11.2, 1.3, 0, 'arch'], [-8.0, -6.6, 1.2, 0, 'pillar'], [-10.8, -3.0, 1.1, 0.5, 'pillar'],
      [6.0, -10.6, 1.2, 0.3, 'pillar'], [-9.8, 2.8, 1.1, 0, 'pillar'], [10.8, 2.6, 1.0, 0.8, 'pillar'],
      [-8.4, 6.8, 1.0, 0.4, 'pillar'],
    ],
  },
  {
    kind: 'crystals',
    spots: [[-7.2, -9.4, 1.2], [4.4, -9.0, 1.1], [-10.6, -4.8, 1.2], [11.0, -1.2, 1.2], [-8.2, 4.4, 1.0], [8.6, 5.0, 1.0]],
  },
  {
    kind: 'shards',
    style: 'obsidian',
    spots: [
      [-6.8, -3.6, 0.9, 3.2], [7.2, -2.2, 0.8, 2.8], [-10.0, 0.8, 1.0, 3.6], [10.4, 2.4, 0.9, 3.0],
      [-3.6, -8.4, 0.8, 2.6], [3.8, -9.4, 0.9, 3.4], [-9.2, 5.6, 0.8, 2.4], [9.0, 6.0, 0.8, 2.6],
      [-12.0, -3.4, 1.0, 4.2], [12.0, -1.0, 1.0, 4.2],
    ],
  },
  { kind: 'lanterns', spots: voidLanternSpots(), color: 'secondaryB' },
];

// Spore cave of stage 1-2. Spots are [x, z, scale]; a pond sits back-left, so no solid prop stands within
// about 5 units of it, and the light shafts fall on the back corners.
const SPORE_POOL = { shape: 'pond', at: [-8.8, -6.6], emissiveIntensity: 0.6, flowSpeed: 0.1 };

const caveProps = () => [
  { kind: 'backdrop', shape: 'pillars' },
  {
    kind: 'mushrooms',
    color: 'accent',
    spots: [
      [-4.2, -10.0, 1.9], [3.8, -10.2, 1.7], [0.2, -11.8, 1.5], [8.6, -6.4, 1.6], [11.0, -0.6, 1.3],
      [-11.2, 0.2, 1.4], [9.4, 5.6, 1.0], [-9.6, 6.0, 1.05], [6.4, -9.6, 1.2],
    ],
  },
  {
    kind: 'rocks',
    spots: [
      [-7.0, -1.0, 1.2], [7.8, -1.4, 1.1], [0.2, -8.8, 1.4], [-11.4, 3.4, 1.2], [10.8, 3.6, 1.0],
      [5.4, -8.4, 1.0], [-9.2, 7.2, 0.9],
    ],
    color: 'secondaryA',
    texture: 'stone',
  },
  { kind: 'crystals', spots: [[4.8, -8.0, 1.2], [-10.8, -0.2, 1.1], [10.4, -3.4, 1.1], [-7.6, 5.6, 1.0], [8.0, 6.2, 0.9]] },
  { kind: 'lanterns', spots: [[-6.6, -1.6], [6.6, -3.4], [-6.8, 3.4], [6.8, 3.4]], color: 'secondaryB' },
  { kind: 'shafts', spots: [[-6.6, -8.0, 1.5], [7.8, -8.4, 1.3]] },
  {
    kind: 'grass',
    spots: [
      [-5.6, -8.6, 1.0], [-2.2, -9.6, 1.1], [2.0, -9.0, 1.0], [7.2, -7.4, 1.1], [9.6, -2.6, 1.0], [8.8, 1.4, 1.1],
      [-8.4, 2.0, 1.0], [-10.2, 4.8, 1.0], [-6.8, 6.8, 1.0], [7.4, 6.8, 1.0], [11.4, 3.0, 1.0], [-11.0, -3.4, 1.1],
    ],
  },
];

// Goblin camp of stage 1-3: a trodden yard with banners and braziers, a murky pond on the right. Spots are
// [x, z, scale]; banners are [x, z, rotation], braziers [x, z], stumps and bones [x, z, scale, rotation, kind].
const CAMP_POOL = { shape: 'pond', at: [10.8, -4.4] };

const goblinProps = () => [
  { kind: 'backdrop', shape: 'peaks' },
  {
    kind: 'rocks',
    spots: [[-9.6, -2.8, 1.4], [-5.4, -9.2, 1.3], [1.8, -10.0, 1.3], [-11.2, 3.0, 1.2], [10.8, 3.6, 1.1], [-9.4, 6.4, 1.0]],
    color: 'secondaryA',
    texture: 'stone',
  },
  {
    kind: 'trees',
    spots: [[-11.0, -6.6, 0.95], [-5.0, -11.0, 1.0], [-13.2, -1.2, 0.9], [3.0, -11.4, 1.0], [13.0, 5.4, 0.85], [-12.6, 5.8, 0.9]],
  },
  {
    kind: 'stumps',
    spots: [[-7.2, -7.4, 1.1, 0.4, 'stump'], [-9.8, 2.4, 1.2, 0.6, 'log'], [7.2, 7.0, 1.0, 0, 'stump'], [8.4, -9.6, 1.0, 0.8, 'log']],
  },
  { kind: 'banners', spots: [[-7.0, -5.6, 0.5], [-8.0, 0.4, 1.1], [-2.6, -9.6, 0.2], [6.2, -9.4, -0.5]] },
  { kind: 'braziers', spots: [[-5.8, -3.4], [4.4, -6.4], [-6.6, 3.2], [6.6, 4.0]] },
  {
    kind: 'bones',
    spots: [
      [-6.6, -1.8, 1.0, 0.3, 'skull'], [5.6, -8.0, 1.0, 1.2, 'ribs'], [-8.4, 2.2, 1.0, 2.0, 'long'],
      [7.0, 3.0, 1.1, 0.5, 'skull'], [-4.2, -8.0, 1.0, 0.8, 'long'],
    ],
  },
  {
    kind: 'grass',
    spots: [
      [-6.0, -6.2, 1.0], [-2.0, -9.0, 1.1], [3.6, -9.2, 1.0], [7.4, -7.0, 1.0], [-10.6, -0.6, 1.1], [-10.0, 4.4, 1.0],
      [-7.2, 7.0, 1.0], [8.2, 6.6, 1.0], [11.8, 2.2, 1.0], [-11.8, -4.0, 1.1],
    ],
  },
];

// Lava fields of chapter 2 (tone dark): basalt rocks with a hot crest, stalagmites and a lava pool. Spots are
// [x, z, scale]; ruins and bones add [rotation, kind], shards [height], banners [x, z, rotation], braziers and
// lanterns [x, z]. Solid props stand at least 5.2 clear of the pool and its shore.
const LAVA_STYLE = { style: 'lava' };
const COLOSSUS_POOL = { shape: 'pond', at: [-9.0, -7.0], ...LAVA_STYLE };
const SHAMAN_POOL = { shape: 'pond', at: [9.6, -6.8], ...LAVA_STYLE };
const DRAGON_POOL = { shape: 'pond', at: [-10.6, 0.8], ...LAVA_STYLE };

const colossusProps = () => [
  { kind: 'backdrop', shape: 'peaks' },
  {
    kind: 'rocks',
    spots: [[9.6, -5.4, 1.5], [5.6, -9.6, 1.4], [-2.0, -10.6, 1.5], [10.6, 1.8, 1.3], [-10.8, 4.2, 1.3], [9.8, 6.6, 1.0]],
    color: 'dominant',
    style: 'basalt',
    texture: 'stone',
  },
  {
    kind: 'stalagmites',
    spots: [[-3.6, -9.4, 1.2], [2.4, -10.0, 1.3], [8.2, -7.6, 1.2], [11.2, -2.6, 1.1], [-10.8, -0.4, 1.1], [9.0, 3.6, 1.1], [-9.4, 8.0, 1.0]],
    color: 'dominant',
  },
  { kind: 'braziers', spots: [[6.0, -3.8], [6.8, 3.0], [-6.8, 3.0], [-1.0, -8.6]] },
];

const shamanProps = () => [
  { kind: 'backdrop', shape: 'islands' },
  {
    kind: 'rocks',
    spots: [[-9.6, -4.6, 1.4], [-5.6, -9.4, 1.3], [-10.8, 2.0, 1.2], [10.8, 2.4, 1.2], [1.6, -10.6, 1.3], [-8.8, 7.0, 1.0]],
    color: 'dominant',
    style: 'basalt',
    texture: 'stone',
  },
  { kind: 'crystals', spots: [[-7.4, -8.0, 1.3], [-11.0, -1.2, 1.2], [4.0, -9.4, 1.1], [-9.0, 5.0, 1.0], [11.4, 3.8, 1.1]] },
  {
    kind: 'shards',
    spots: [[-6.6, -3.4, 0.9, 3.2], [-10.4, 2.4, 1.0, 3.4], [-3.4, -9.0, 0.8, 2.8], [6.8, -1.2, 0.8, 3.0], [10.6, 5.6, 0.9, 3.2]],
  },
  { kind: 'banners', spots: [[-7.0, -5.4, 0.5], [-2.2, -9.8, 0.2], [-8.2, 1.0, 1.1], [7.4, 1.4, -1.1]] },
  { kind: 'lanterns', spots: [[-6.6, -1.6], [6.4, 0.4], [-6.8, 3.4], [6.8, 3.6]], color: 'secondaryA' },
  { kind: 'stalagmites', spots: [[-4.6, -10.4, 1.1], [11.6, -1.2, 1.0]], color: 'dominant' },
];

const dragonProps = () => [
  { kind: 'backdrop', shape: 'pillars' },
  {
    kind: 'rocks',
    spots: [[8.6, -7.4, 1.5], [3.2, -10.2, 1.4], [-4.4, -10.4, 1.3], [11.2, 0.6, 1.3], [10.2, 6.6, 1.0], [-8.2, -8.6, 1.2]],
    color: 'dominant',
    style: 'basalt',
    texture: 'stone',
  },
  {
    kind: 'bones',
    spots: [
      [-4.8, -8.4, 1.6, 0.3, 'ribs'], [5.6, -8.0, 1.2, 1.2, 'long'], [8.0, 2.8, 1.4, 0.5, 'skull'], [-7.0, -6.0, 1.2, 2.0, 'long'],
    ],
  },
  {
    kind: 'ruins',
    spots: [[0, -11.6, 1.4, 0, 'arch'], [7.8, -7.2, 1.2, 0.2, 'pillar'], [-7.8, -7.6, 1.1, 0.4, 'pillar'], [10.8, -2.4, 1.1, 0.8, 'pillar']],
  },
  {
    kind: 'stalagmites',
    spots: [[-3.2, -8.8, 1.2], [5.4, -9.8, 1.2], [9.6, -4.4, 1.1], [10.6, 4.0, 1.0], [-9.2, 6.6, 1.0]],
    color: 'dominant',
  },
  { kind: 'braziers', spots: [[-5.6, -5.8], [6.0, -3.8], [6.8, 3.0], [-0.2, -7.6]] },
];

// Snow fields of chapter 3 (tone bright): warm rock with snow on top, dark pines, blue ice spires and a frozen pond.
// Spots are [x, z, scale]; ruins and bones add [rotation, kind], lanterns [x, z]. Solid props stand at least 5.2
// clear of the pond and its shore.
const ICE_STYLE = { style: 'ice' };
const YETI_POOL = { shape: 'pond', at: [-10.2, -4.6], ...ICE_STYLE };
const LICH_POOL = { shape: 'pond', at: [10.0, -5.8], ...ICE_STYLE };
const WYRM_POOL = { shape: 'pond', at: [10.6, 2.0], ...ICE_STYLE };
const frostRocks = (spots) => ({ kind: 'rocks', spots, color: 'secondaryB', style: 'frosted', texture: 'stone' });
const pines = (spots) => ({ kind: 'pines', spots, color: 'accent' });
const icicles = (spots) => ({ kind: 'icicles', spots, color: 'secondaryA' });

const yetiProps = () => [
  { kind: 'backdrop', shape: 'peaks' },
  frostRocks([[9.6, -5.0, 1.5], [5.8, -9.6, 1.4], [-3.0, -10.6, 1.4], [10.8, 1.8, 1.3], [-10.0, 5.6, 1.2], [9.6, 6.8, 1.0]]),
  pines([[-4.4, -9.6, 1.2], [1.8, -10.8, 1.3], [8.0, -8.2, 1.2], [11.6, -2.2, 1.1], [-8.4, 8.2, 1.0], [10.6, 5.8, 1.1], [-12.2, 1.0, 1.0]]),
  icicles([[-6.4, -8.6, 1.2], [4.2, -9.6, 1.2], [11.2, -0.6, 1.2], [-9.6, 4.4, 1.0]]),
  { kind: 'lanterns', spots: [[6.4, -3.6], [7.2, 3.4], [-7.0, 3.4], [3.0, -8.2]], color: 'secondaryA' },
];

const lichProps = () => [
  { kind: 'backdrop', shape: 'pillars' },
  frostRocks([[-9.4, -5.6, 1.4], [-5.6, -9.6, 1.3], [1.6, -10.6, 1.4], [-11.0, 1.2, 1.2], [9.8, 3.0, 1.2], [-9.0, 6.8, 1.0]]),
  icicles([[-7.2, -7.4, 1.2], [-2.6, -10.2, 1.3], [5.2, -10.4, 1.2], [-11.4, -2.6, 1.2], [10.8, 1.8, 1.1], [-10.4, 5.4, 1.0]]),
  {
    kind: 'ruins',
    spots: [[0, -11.8, 1.4, 0, 'arch'], [-8.2, -6.8, 1.1, 0.4, 'pillar'], [-11.6, -1.6, 1.1, 0.8, 'pillar'], [-5.6, -10.6, 1.1, 0.3, 'pillar']],
  },
  pines([[-8.8, -9.0, 1.1], [-12.4, 3.0, 1.0], [10.8, 5.6, 1.0], [4.0, -11.6, 1.0]]),
];

const wyrmProps = () => [
  { kind: 'backdrop', shape: 'islands' },
  frostRocks([[-9.6, -5.4, 1.5], [-5.2, -9.8, 1.4], [3.4, -10.6, 1.4], [-11.0, 1.6, 1.3], [9.0, -7.4, 1.2], [-9.2, 6.6, 1.0]]),
  {
    kind: 'bones',
    spots: [[-4.6, -8.8, 1.6, 0.3, 'ribs'], [5.4, -8.4, 1.3, 1.2, 'long'], [-8.0, -3.4, 1.2, 0.5, 'skull'], [7.4, -6.4, 1.1, 2.0, 'long']],
  },
  icicles([[-7.8, -7.6, 1.3], [0.6, -10.8, 1.2], [8.2, -8.4, 1.1], [-11.6, -2.2, 1.2], [-10.2, 4.6, 1.0]]),
  pines([[-6.4, -10.4, 1.2], [10.4, -4.8, 1.1], [2.8, -11.4, 1.0], [-12.6, -0.4, 1.1], [-8.6, 8.4, 1.0]]),
];

// Dark voids of stage 4-1 and 4-2 (the mage's is above). Spots are [x, z, scale]; ruins add [rotation, kind], shards
// [height], banners [x, z, rotation], braziers and lanterns [x, z]. Solid props stand at least 5.2 clear of the pool.
// The gargoyle's bastion is ruined stone and ember light; the assassin's alley is broken pillars, crystal and shards.
const GARGOYLE_POOL = { shape: 'pond', ...STAR_STYLE, at: [-10.2, -5.6], emissiveIntensity: DIM_POOL_EMISSIVE, flowSpeed: POOL_FLOW };
const ASSASSIN_POOL = { shape: 'pond', ...STAR_STYLE, at: [10.6, -3.4], emissiveIntensity: DIM_POOL_EMISSIVE, flowSpeed: POOL_FLOW };

const gargoyleProps = () => [
  { kind: 'backdrop', shape: 'pillars' },
  {
    kind: 'rocks',
    spots: [[9.6, -5.2, 1.4], [4.6, -9.8, 1.3], [-2.4, -10.8, 1.4], [10.8, 1.8, 1.3], [-10.4, 5.4, 1.2], [9.4, 7.0, 1.0]],
    color: 'dominant',
    texture: 'stone',
  },
  {
    kind: 'ruins',
    spots: [
      [0, -11.8, 1.4, 0, 'arch'], [-4.6, -10.6, 1.2, 0.3, 'pillar'], [7.6, -8.0, 1.2, 0.3, 'pillar'],
      [11.0, -1.6, 1.1, 0.8, 'pillar'], [-11.4, 2.8, 1.1, 0.4, 'pillar'], [8.8, 6.4, 1.0, 0.5, 'pillar'],
      [-7.6, 8.0, 1.0, 0.2, 'pillar'],
    ],
  },
  {
    kind: 'stalagmites',
    spots: [[-6.0, -9.8, 1.2], [2.6, -10.2, 1.2], [11.4, -3.8, 1.1], [-11.6, 0.8, 1.0], [10.0, 4.4, 1.0]],
    color: 'dominant',
  },
  {
    kind: 'shards',
    style: 'obsidian',
    spots: [
      [6.8, -3.0, 0.9, 3.2], [-3.2, -9.0, 0.8, 2.8], [10.6, 2.4, 1.0, 3.4], [-6.4, 2.2, 0.8, 3.0],
      [5.2, -9.4, 0.8, 2.8], [-12.2, 2.0, 1.0, 4.0],
    ],
  },
  { kind: 'braziers', spots: [[6.0, -4.0], [-6.4, -1.6], [6.6, 3.4], [-6.6, 3.4]] },
  { kind: 'banners', spots: [[-5.0, -8.2, 0.4], [4.0, -9.2, 0.2], [8.2, -6.6, -0.5], [-8.6, 2.8, 1.1]] },
];

const assassinProps = () => [
  { kind: 'backdrop', shape: 'peaks' },
  {
    kind: 'rocks',
    spots: [[-9.4, -4.8, 1.4], [-4.6, -9.8, 1.3], [3.0, -10.6, 1.3], [-10.8, 1.6, 1.2], [10.4, 5.6, 1.1], [-8.6, 7.2, 1.0]],
    color: 'dominant',
    texture: 'stone',
  },
  {
    kind: 'crystals',
    spots: [[-6.8, -8.6, 1.3], [-11.2, -0.4, 1.2], [1.0, -10.8, 1.1], [5.2, -9.6, 1.1], [-8.0, 4.6, 1.0], [9.6, 4.6, 1.0]],
  },
  {
    kind: 'shards',
    style: 'obsidian',
    spots: [
      [-6.4, -3.8, 0.9, 3.2], [-10.2, 3.0, 1.0, 3.6], [-2.8, -9.4, 0.8, 2.8], [4.8, -8.4, 0.8, 3.0],
      [7.0, 3.0, 0.8, 2.6], [-12.0, -1.6, 1.0, 4.0],
    ],
  },
  {
    kind: 'ruins',
    spots: [
      [-3.4, -11.0, 1.2, 0.3, 'pillar'], [5.8, -10.8, 1.2, 0.4, 'pillar'], [-11.2, -3.8, 1.1, 0.8, 'pillar'],
      [-9.4, 5.4, 1.0, 0.2, 'pillar'], [11.2, 3.8, 1.0, 0.5, 'pillar'],
    ],
  },
  {
    kind: 'stalagmites',
    spots: [[-7.4, -7.4, 1.2], [0.0, -10.2, 1.2], [7.4, -8.6, 1.1], [-11.6, 3.4, 1.0], [8.0, 6.4, 1.0]],
    color: 'dominant',
  },
  { kind: 'lanterns', spots: [[-6.0, -3.8], [6.4, 1.0], [-6.6, 3.4], [-3.0, -7.4]], color: 'secondaryB' },
];

// Sky temples of chapter 5 (tone bright): white marble, broken columns, floating fragments and shafts of light over a
// sea of cloud. Spots are [x, z, scale]; ruins add [rotation, kind], shards [height], banners [x, z, rotation],
// lanterns [x, z], shafts [x, z, radius]. Solid props stand at least 5.2 clear of the pond. The warden's court is
// banners and light shafts, the hawk's gallery crystal and lantern light, the angel's choir all of them.
const CLOUD_EMISSIVE = 0.15; // a low glow: a bright sea under a bright sky reads as a flat sheet
const CLOUD_FLOW = 0.03; // slow
const CLOUD_STYLE = { style: 'cloudSea' };
const cloudSea = (at) => liquid('cloudSea', { shape: 'pond', ...CLOUD_STYLE, at, emissiveIntensity: CLOUD_EMISSIVE, flowSpeed: CLOUD_FLOW });
const marbleRocks = (spots) => ({ kind: 'rocks', spots, color: 'dominant', texture: 'stone' });
const marbleShards = (spots) => ({ kind: 'shards', style: 'marble', spots });
const goldLanterns = (spots) => ({ kind: 'lanterns', spots, color: 'secondaryB' });

const wardenProps = () => [
  { kind: 'backdrop', shape: 'pillars' },
  marbleRocks([[9.4, -5.6, 1.5], [4.8, -9.8, 1.4], [-1.8, -11.0, 1.4], [10.8, 1.6, 1.3], [-10.6, 3.4, 1.2], [9.2, 7.0, 1.0]]),
  {
    kind: 'ruins',
    spots: [
      [0, -11.8, 1.4, 0, 'arch'], [-4.2, -10.6, 1.2, 0.3, 'pillar'], [7.8, -8.2, 1.2, 0.3, 'pillar'],
      [11.2, -1.4, 1.1, 0.8, 'pillar'], [-11.4, 1.0, 1.1, 0.4, 'pillar'], [8.8, 6.6, 1.0, 0.5, 'pillar'],
      [-7.8, 7.8, 1.0, 0.2, 'pillar'],
    ],
  },
  marbleShards([[6.8, -3.2, 0.9, 3.2], [-3.0, -9.0, 0.8, 2.8], [10.4, 2.6, 1.0, 3.4], [-10.8, -0.8, 1.0, 3.6], [3.4, -9.6, 0.8, 3.0], [-9.6, 6.2, 0.8, 2.6]]),
  { kind: 'shafts', spots: [[6.8, -8.4, 1.5], [-1.0, -10.0, 1.3]] },
  { kind: 'banners', spots: [[-3.6, -9.6, 0.2], [5.6, -9.4, -0.4], [-8.8, 2.2, 1.1], [8.4, 3.0, -1.1]] },
];

const hawkProps = () => [
  { kind: 'backdrop', shape: 'peaks' },
  marbleRocks([[-9.8, -4.6, 1.5], [-4.6, -9.8, 1.4], [2.4, -10.8, 1.3], [-11.0, 2.4, 1.3], [10.6, 4.6, 1.1], [-8.6, 7.0, 1.0]]),
  {
    kind: 'ruins',
    spots: [
      [0, -11.6, 1.4, 0, 'arch'], [-7.6, -8.0, 1.2, 0.3, 'pillar'], [-11.4, -0.4, 1.1, 0.8, 'pillar'],
      [6.4, -9.6, 1.2, 0.4, 'pillar'], [-3.0, -11.2, 1.1, 0.2, 'pillar'], [10.4, 5.8, 1.0, 0.5, 'pillar'],
    ],
  },
  marbleShards([[-6.8, -3.4, 0.9, 3.0], [-2.8, -9.0, 0.8, 2.8], [4.2, -8.8, 0.9, 3.4], [-10.4, 3.8, 1.0, 3.2], [7.2, 3.6, 0.8, 2.6], [-11.8, -3.0, 1.0, 3.8]]),
  { kind: 'crystals', spots: [[-8.2, -8.6, 1.2], [-11.2, -2.4, 1.2], [0.4, -10.6, 1.1], [6.0, -10.4, 1.1], [-9.2, 5.4, 1.0], [9.4, 6.4, 1.0]] },
  goldLanterns([[-6.4, -3.8], [6.2, 2.6], [-6.6, 3.4], [-2.4, -8.0]]),
];

const angelProps = () => [
  { kind: 'backdrop', shape: 'islands' },
  marbleRocks([[-9.6, -5.6, 1.4], [-5.0, -9.8, 1.3], [2.0, -11.0, 1.3], [-11.0, 1.8, 1.3], [10.8, 0.0, 1.2], [9.6, 6.4, 1.0]]),
  {
    kind: 'ruins',
    spots: [
      [-1.2, -11.6, 1.4, 0, 'arch'], [-8.0, -8.0, 1.2, 0.4, 'pillar'], [-11.4, -2.8, 1.1, 0.8, 'pillar'],
      [-6.4, -10.6, 1.1, 0.3, 'pillar'], [10.6, 3.2, 1.0, 0.5, 'pillar'], [-9.4, 6.4, 1.0, 0.2, 'pillar'],
    ],
  },
  marbleShards([[-6.6, -3.6, 0.9, 3.4], [-2.6, -8.8, 0.8, 3.0], [2.4, -9.0, 0.9, 3.8], [-10.2, 2.8, 1.0, 3.2], [7.4, 2.8, 0.8, 2.8], [10.6, -2.4, 1.0, 3.6], [-12.0, -3.8, 1.0, 4.0]]),
  { kind: 'crystals', spots: [[-7.4, -9.0, 1.2], [-11.0, -4.6, 1.2], [0.2, -10.8, 1.1], [-8.6, 5.0, 1.0], [9.4, 5.6, 1.0]] },
  goldLanterns([[-6.4, -3.8], [6.6, 2.6], [-6.6, 3.4], [-3.0, -7.8]]),
  { kind: 'shafts', spots: [[-5.0, -8.8, 1.5], [2.0, -10.2, 1.3]] },
  { kind: 'banners', spots: [[-8.6, -1.2, 1.1], [8.0, 2.6, -1.1], [-4.0, -9.6, 0.2]] },
];

// A boss has either a liquid (a pond or river on the shared round floor) or a terrain (terrain/), never both.
const bossRecord = (model, ranged, projColor, liquidRow, props, terrain = null) => ({ model, ranged, projColor, liquid: liquidRow, props, terrain });

export const BOSS_LOOK = {
  'stone-golem': bossRecord('stone-golem', false, PROJ_DEFAULT, liquid('water', MEADOW_STREAM), meadowProps()),
  'spore-king': bossRecord('spore-king', true, PROJ_SPORE, liquid('spore', SPORE_POOL), caveProps()),
  'goblin-chief': bossRecord('goblin-chief', false, PROJ_DEFAULT, liquid('water', CAMP_POOL), goblinProps()),
  'lava-colossus': bossRecord('lava-colossus', false, PROJ_DEFAULT, liquid('lava', COLOSSUS_POOL), colossusProps()),
  'flame-shaman': bossRecord('flame-shaman', true, PROJ_DEFAULT, liquid('lava', SHAMAN_POOL), shamanProps()),
  'magma-dragon': bossRecord('magma-dragon', true, PROJ_DEFAULT, liquid('lava', DRAGON_POOL), dragonProps()),
  'frost-yeti': bossRecord('frost-yeti', false, PROJ_FROST, liquid('ice', YETI_POOL), yetiProps()),
  'ice-lich': bossRecord('ice-lich', true, PROJ_FROST, liquid('ice', LICH_POOL), lichProps()),
  'frost-wyrm': bossRecord('frost-wyrm', true, PROJ_FROST, liquid('ice', WYRM_POOL), wyrmProps()),
  'abyss-gargoyle': bossRecord('abyss-gargoyle', false, PROJ_VOID, liquid('starPool', GARGOYLE_POOL), gargoyleProps()),
  'abyss-assassin': bossRecord('abyss-assassin', false, PROJ_VOID, liquid('starPool', ASSASSIN_POOL), assassinProps()),
  'void-mage': bossRecord('void-mage', true, PROJ_VOID, liquid('starPool', VOID_POOL), voidMageProps()),
  'temple-warden': bossRecord('temple-warden', false, PROJ_DEFAULT, cloudSea([-9.6, -6.6]), wardenProps()),
  'storm-hawk-knight': bossRecord('storm-hawk-knight', false, PROJ_DEFAULT, cloudSea([10.4, -4.2]), hawkProps()),
  'fallen-angel': bossRecord('fallen-angel', true, PROJ_SKY, cloudSea([8.8, -8.0]), angelProps()),
  'coral-crab': bossRecord('coral-crab', false, PROJ_DEFAULT, null, crabProps(), CRAB_SEABED),
  'abyss-siren': bossRecord('abyss-siren', true, PROJ_SEA, null, sirenProps(), SIREN_SEABED),
  'abyss-leviathan': bossRecord('abyss-leviathan', false, PROJ_DEFAULT, null, leviathanProps(), LEVIATHAN_SEABED),
  'bog-crocodile': bossRecord('bog-crocodile', false, PROJ_DEFAULT, bogWater(CROCODILE_POND), crocodileProps()),
  'sticky-slime': bossRecord('sticky-slime', false, PROJ_DEFAULT, bogWater(SLIME_POND), slimeProps()),
  'plague-matron': bossRecord('plague-matron', false, PROJ_DEFAULT, bogWater(MATRON_POND), matronProps()),
};

export const MINION_LOOK = {
  goblin: { model: 'goblin', ranged: false, projColor: PROJ_DEFAULT },
  'ember-imp': { model: 'ember-imp', ranged: true, projColor: PROJ_DEFAULT },
  'frost-wisp': { model: 'frost-wisp', ranged: true, projColor: PROJ_FROST },
  'storm-hawk': { model: 'storm-hawk', ranged: false, projColor: PROJ_DEFAULT },
  'piranha-swarm': { model: 'piranha-swarm', ranged: false, projColor: PROJ_DEFAULT },
  'leech-swarm': { model: 'leech-swarm', ranged: false, projColor: PROJ_DEFAULT },
};

// Chapter maps: three pedestals at x -6.2, 0 and 6.2 on the ground of one scene (`recipe` names it: its recipe, painted
// ground, liquid and lights), with scenery behind and beside them. `props` has the BOSS_LOOK format; spots stay at least
// 3.6 from every pedestal and out of the front strip, and each scene's pond stays clear of the pedestals. Each map names
// the motif of its painted sky; battles paint no sky.
const pathLanterns = (color) => ({ kind: 'lanterns', spots: [[-3.1, -3.6], [3.1, -3.6]], color });

const meadowMapProps = () => [
  {
    kind: 'rocks',
    spots: [[-9.8, -3.4, 1.2], [-3.2, -6.6, 1.0], [3.4, -7.4, 0.95], [10.4, -1.6, 1.15], [-10.6, 3.4, 1.0]],
    color: 'secondaryA',
    texture: 'moss-stone',
  },
  { kind: 'trees', spots: [[-10.6, -6.4, 0.9], [-5.4, -9.4, 1.0], [-12.2, 0.2, 0.9], [11.8, 2.8, 0.85]] },
  { kind: 'flowers', spots: [[-8.4, -4.8, 1.0], [-4.8, -5.2, 1.0], [4.6, -5.6, 1.0], [8.8, -4.0, 1.0], [9.4, 3.4, 1.0]] },
  { kind: 'grass', spots: [[-10.4, 0.6, 1.0], [-2.6, -8.8, 1.1], [7.0, -8.0, 1.0], [10.6, 5.0, 1.0], [-10.0, 6.4, 1.0]] },
  pathLanterns('secondaryB'),
];

const lavaMapProps = () => [
  {
    kind: 'rocks',
    spots: [[9.6, -4.2, 1.4], [3.8, -8.0, 1.2], [10.8, 2.4, 1.2], [-10.6, 4.4, 1.2]],
    color: 'dominant',
    style: 'basalt',
    texture: 'stone',
  },
  { kind: 'stalagmites', spots: [[-1.6, -9.4, 1.2], [7.4, -7.2, 1.2], [11.4, -1.8, 1.1], [-11.0, 0.6, 1.1]], color: 'dominant' },
  { kind: 'braziers', spots: [[-3.1, -3.6], [3.1, -3.6], [-9.4, 2.4], [9.4, 2.4]] },
];

const iceMapProps = () => [
  frostRocks([[-9.4, -4.6, 1.4], [-3.8, -8.4, 1.3], [-11.0, 2.0, 1.2], [10.6, 2.6, 1.1]]),
  icicles([[-6.8, -7.6, 1.2], [-1.2, -9.6, 1.2], [-10.2, -1.0, 1.1], [6.4, -9.0, 1.1]]),
  pines([[-8.8, -9.0, 1.1], [-12.4, 4.0, 1.0], [11.4, 5.4, 1.0], [3.6, -11.0, 1.0]]),
  { kind: 'ruins', spots: [[0, -11.4, 1.4, 0, 'arch'], [-8.0, -6.6, 1.1, 0.4, 'pillar']] },
  pathLanterns('secondaryA'),
];

const voidMapProps = () => [
  { kind: 'rocks', spots: [[-9.4, -3.0, 1.2], [-4.6, -8.4, 1.1], [-10.8, 3.4, 1.0], [10.4, 3.0, 1.1]], color: 'dominant', texture: 'stone' },
  { kind: 'ruins', spots: [[0, -11.2, 1.3, 0, 'arch'], [-8.0, -6.6, 1.2, 0, 'pillar'], [6.4, -9.6, 1.1, 0.3, 'pillar']] },
  { kind: 'crystals', spots: [[-7.2, -9.4, 1.2], [-10.6, -5.0, 1.2], [11.0, 0.4, 1.1]] },
  { kind: 'shards', spots: [[-3.6, -8.2, 0.8, 2.6], [3.8, -8.8, 0.9, 3.0], [-9.8, 0.8, 1.0, 3.4], [10.2, 4.6, 0.9, 3.0]] },
  pathLanterns('secondaryB'),
];

const templeMapProps = () => [
  marbleRocks([[-9.6, -3.4, 1.2], [-3.4, -7.2, 1.0], [3.6, -7.6, 0.95], [10.4, -1.8, 1.15], [-10.6, 3.6, 1.0]]),
  { kind: 'ruins', spots: [[0, -11.4, 1.4, 0, 'arch'], [-8.0, -6.8, 1.1, 0.4, 'pillar'], [7.8, -7.0, 1.1, 0.2, 'pillar']] },
  marbleShards([[-6.6, -5.0, 0.9, 3.2], [6.2, -5.6, 0.9, 3.0], [-10.4, 0.6, 1.0, 3.4], [10.6, 3.6, 0.9, 3.0]]),
  pathLanterns('secondaryB'),
];

export const CHAPTER_LOOK = {
  1: {
    map: {
      recipe: 'stone-golem',
      skyMotif: 'canopy',
      particleColor: 0xb8ff94,
      props: meadowMapProps(),
    },
  },
  2: {
    map: {
      recipe: 'lava-colossus',
      skyMotif: 'ash',
      particleColor: 0xffa63d,
      props: lavaMapProps(),
    },
  },
  3: {
    map: {
      recipe: 'ice-lich',
      skyMotif: 'aurora',
      particleColor: 0xb8ff94,
      props: iceMapProps(),
    },
  },
  4: {
    map: {
      recipe: 'void-mage',
      skyMotif: 'nebula',
      particleColor: 0xe879f9,
      props: voidMapProps(),
    },
  },
  5: {
    map: {
      recipe: 'fallen-angel',
      skyMotif: 'cloud-sea',
      particleColor: 0xfff2c0,
      props: templeMapProps(),
    },
  },
  6: {
    map: {
      recipe: 'abyss-leviathan',
      skyMotif: 'deep-water',
      particleColor: 0xbff6ff,
      props: seaMapProps(),
    },
  },
  7: {
    map: {
      recipe: 'bog-crocodile',
      skyMotif: 'miasma',
      particleColor: 0xc8ff6a,
      props: mireMapProps(),
    },
  },
};

function lookup(table, kind, id) {
  const record = table[id];
  if (!record) throw new Error(`missing appearance: ${kind} ${id}`);
  return record;
}

export const bossLook = (bossId) => lookup(BOSS_LOOK, 'boss', bossId);
export const minionLook = (minionId) => lookup(MINION_LOOK, 'minion', minionId);
export const chapterLook = (chapterId) => lookup(CHAPTER_LOOK, 'chapter', chapterId);
