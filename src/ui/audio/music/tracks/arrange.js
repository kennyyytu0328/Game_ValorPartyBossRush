// 編曲工具:讓 8 小節一句的音樂有起伏,不會每小節都一模一樣。
// 節奏分成主型、變化(第 4 小節)與過門(第 8 小節);副旋律由和弦自動找最近的音;力度隨句子與段落推進。

import { note } from './compose.js';

export const PHRASE = 8;
const HALF_PHRASE = 4;
const PHRASE_SWELL = [0.88, 0.9, 0.94, 0.97, 0.9, 0.94, 0.98, 1];
const SECTION_LEVEL = [0.86, 0.95, 0.9, 1];
const COUNTER_RHYTHMS = [
  [[0, 8], [8, 8]],
  [[0, 6], [6, 2], [8, 8]],
  [[4, 4], [8, 6], [14, 2]],
  [[0, 12]],
];

export const cycle = (list, i) => list[i % list.length];

const toNotes = (pattern) => pattern.map(([step, semi, len, vel]) => note(step, semi, len, vel));

// spec:{ main, alt?, fill?, sections? };sections 是會出現的段落(0 起算),沒寫就每段都有
function rhythmAt({ main, alt = main, fill = alt, sections }, i) {
  if (sections && !sections.includes(Math.floor(i / PHRASE))) return [];
  const pos = i % PHRASE;
  if (pos === PHRASE - 1) return toNotes(fill);
  return toNotes(pos % HALF_PHRASE === HALF_PHRASE - 1 ? alt : main);
}

function shaped(events, i) {
  const level = PHRASE_SWELL[i % PHRASE] * cycle(SECTION_LEVEL, Math.floor(i / PHRASE));
  return events.map((ev) => ({ ...ev, vel: (ev.vel ?? 1) * level }));
}

// bars 加上節奏層,再套上力度起伏;不改動傳進來的 bars
export function arrange(bars, rhythms) {
  return bars.map((bar, i) => {
    const added = Object.fromEntries(Object.entries(rhythms).map(([name, spec]) => [name, rhythmAt(spec, i)]));
    return Object.fromEntries(Object.entries({ ...bar, ...added }).map(([name, events]) => [name, shaped(events, i)]));
  });
}

const OCTAVES = [-12, 0, 12, 24];

function nearest(chord, from, [low, high], avoid) {
  const options = chord.flatMap((semi) => OCTAVES.map((o) => semi + o)).filter((s) => s >= low && s <= high && s !== avoid);
  return options.reduce((best, s) => (Math.abs(s - from) < Math.abs(best - from) ? s : best));
}

// 副旋律:每個音都是當下和弦的音,而且走最近的路,所以一定和諧又順
export function counterLine(progression, { range = [7, 24], start = 15 } = {}) {
  let last = start;
  return progression.map((chord, i) => cycle(COUNTER_RHYTHMS, i).map(([step, len]) => {
    last = nearest(chord, last, range, last);
    return note(step, last, len);
  }));
}
