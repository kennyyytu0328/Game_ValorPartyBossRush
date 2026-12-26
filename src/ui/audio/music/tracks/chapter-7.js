// Chapter 7, the poison mire: slow and sour. A low drone and heavy strings under a dragging lute melody, a bass that
// plods like a wader in mud, and sparse two-note frog calls high above. A big slack drum and gourd rattles keep a limping beat, and a low flute answers. Danger adds timpani and a low choir.
// A minor with a flattened second, 66 bpm, 32 bars. Original melody.

import { MINOR as C, barsOf, hold, line, pick, up } from './compose.js';
import { arrange, counterLine } from './arrange.js';

const A2 = 110;
const LOW = -12;

const A = [C.i, C.bII, C.i, C.iv, C.i, C.bVI, C.bII, C.v];
const B = [C.bVI, C.v, C.iv, C.i, C.bII, C.iv, C.v, C.i];

// Lute melody (semitones above A2): each phrase sags downwards and stops short, like a step that sinks.
const SAG = [
  [[0, 19, 6], [8, 17, 4], [12, 15, 4]],
  [[0, 13, 8], [8, 12, 8]],
  [[0, 15, 4], [4, 17, 4], [8, 19, 8]],
  [[0, 20, 6], [8, 19, 4], [12, 17, 4]],
  [[0, 19, 6], [8, 15, 4], [12, 12, 4]],
  [[0, 17, 8], [8, 20, 8]],
  [[0, 13, 8], [8, 10, 8]],
  [[0, 19, 8], [8, 22, 8]],
];
const DRAG = [
  [[0, 20, 8], [8, 17, 8]],
  [[0, 22, 6], [8, 19, 4], [12, 17, 4]],
  [[0, 17, 6], [8, 15, 4], [12, 13, 4]],
  [[0, 12, 16]],
  [[0, 13, 4], [4, 16, 4], [8, 20, 8]],
  [[0, 17, 8], [8, 15, 8]],
  [[0, 19, 6], [8, 22, 6]],
  [[0, 12, 16]],
];

// Frog calls: two quick notes a fifth apart, then silence. Only on some bars.
const CALLS = [[[10, 31, 1, 0.5], [11, 26, 1, 0.4]], [], [[5, 29, 1, 0.45], [6, 24, 1, 0.4]], [], [[13, 31, 1, 0.4], [14, 26, 1, 0.35]], [], [], []];
const RHYTHMS = {
  drum: {
    main: [[0, LOW, 2], [7, LOW, 1, 0.45], [10, LOW, 1, 0.65]],
    alt: [[0, LOW, 2], [5, LOW + 1, 1, 0.4], [10, LOW, 1, 0.7], [13, LOW + 5, 1, 0.45]],
    fill: [[0, LOW, 2], [6, LOW + 7, 1, 0.45], [8, LOW + 5, 1, 0.55], [10, LOW + 1, 1, 0.65], [12, LOW, 1, 0.75], [13, LOW, 1, 0.55], [14, LOW, 1, 0.85]],
  },
  rattle: {
    main: [[3, 0, 1, 0.5], [4, 0, 1], [11, 0, 1, 0.5], [12, 0, 1, 0.9]],
    alt: [[4, 0, 1], [9, 0, 1, 0.4], [11, 0, 1, 0.5], [12, 0, 1, 0.9], [14, 0, 1, 0.5], [15, 0, 1, 0.4]],
    sections: [1, 2, 3],
  },
  swell: { main: [], fill: [[8, 0, 8]] },
};
const TIMPANI = [[0, LOW, 2], [10, LOW, 1, 0.55]];
const lowRoot = (chord) => chord[0] - (chord[0] > 6 ? 12 : 0);

function section(progression, melody, calls, counter = []) {
  return barsOf(progression, (chord, i) => ({
    drone: hold([LOW, LOW + 7], 16, 0, 0.8),
    pad: hold(up(chord, 12), 16, 0, 0.6),
    lute: line(pick(melody, i)),
    flute: pick(counter, i),
    croak: line(pick(calls, i)),
    bass: line([[0, lowRoot(chord) + LOW, 5], [6, lowRoot(chord) + LOW, 2, 0.6], [8, lowRoot(chord) + LOW, 6, 0.8]]),
    timpani: line(TIMPANI.map(([s, semi, len, vel]) => [s, semi + lowRoot(chord), len, vel])),
    choir: hold(up(chord, 0), 16, 0, 0.65),
  }));
}

export const CHAPTER_7_TRACK = {
  id: 'chapter-7',
  bpm: 66,
  rootHz: A2,
  loop: true,
  humanize: { time: 0.02, vel: 0.25 },
  layers: {
    drone: { instrument: 'drone', gain: 0.55, tier: 'base' },
    pad: { instrument: 'strings', gain: 0.33, tier: 'base' },
    lute: { instrument: 'lute', gain: 0.5, tier: 'base' },
    croak: { instrument: 'bell', gain: 0.3, tier: 'base' },
    bass: { instrument: 'bass', gain: 0.55, tier: 'base' },
    flute: { instrument: 'flute', gain: 0.38, tier: 'base' },
    drum: { instrument: 'taiko', gain: 0.55, tier: 'base' },
    rattle: { instrument: 'shaker', gain: 0.5, tier: 'base' },
    swell: { instrument: 'swell', gain: 0.5, tier: 'base' },
    timpani: { instrument: 'timpani', gain: 0.6, tier: 'intense' },
    choir: { instrument: 'choir', gain: 0.4, tier: 'intense' },
  },
  bars: arrange([
    ...section(A, SAG, []),
    ...section(A, SAG, CALLS, counterLine(A, { range: [0, 14], start: 7 })),
    ...section(B, DRAG, []),
    ...section(B, DRAG, CALLS, counterLine(B, { range: [3, 16], start: 12 })),
  ], RHYTHMS),
};
