// 作曲小工具:把和弦、琶音型、旋律寫成音序器要的 NoteEvent。
// semi 是相對曲子 rootHz 的半音數;一小節 16 步。

export const STEPS = 16;

// 三和弦(相對調主音的半音)
export const MAJOR = {
  I: [0, 4, 7], ii: [2, 5, 9], iii: [4, 7, 11], IV: [5, 9, 12], V: [7, 11, 14], vi: [9, 12, 16],
  bVI: [8, 12, 15], bVII: [10, 14, 17],
};
export const MINOR = {
  i: [0, 3, 7], iv: [5, 8, 12], v: [7, 10, 14], V: [7, 11, 14], bIII: [3, 7, 10], bVI: [8, 12, 15],
  bVII: [10, 14, 17], iiDim: [2, 5, 8], bII: [1, 5, 8],
};

export const note = (step, semi, len, vel) => (vel === undefined ? { step, semi, len } : { step, semi, len, vel });
export const up = (semis, n) => [].concat(semis).map((s) => s + n);
export const root = (chord) => chord[0];

// 和弦的第 idx 個音,超過三個音就往上一個八度
export const toneAt = (chord, idx) => chord[idx % chord.length] + 12 * Math.floor(idx / chord.length);

// pattern:[[step, 和弦音序號, 長度, 力度?], ...]
export const arp = (chord, pattern, octave = 0) => pattern.map(([step, idx, len, vel]) => note(step, toneAt(chord, idx) + octave, len, vel));

export const hold = (semis, len = STEPS, step = 0, vel) => [note(step, semis, len, vel)];

// list:[[step, semi, len, vel?], ...]
export const line = (list, octave = 0) => list.map(([step, semi, len, vel]) => note(step, semi + octave, len, vel));

// 用同一個 builder 把和弦進行變成小節;builder(chord, i) 回傳 { layerName: NoteEvent[] }
export const barsOf = (progression, builder) => progression.map((chord, i) => builder(chord, i));

// 依小節序號挑一段旋律(沒有就不放)
export const pick = (list, i) => (list[i] ? list[i] : []);
