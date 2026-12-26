// 音效積木:每個函式回傳一個音色層。at 是開始時間(秒),gain 是音量。
// 先想「這是什麼東西發出的聲音」(鋼、火、冰、弓弦),再用積木拼起來。

export const tone = (wave, from, to, at, dur, gain, extra = {}) => ({ kind: 'tone', wave, freq: [from, to], at, dur, gain, ...extra });
export const noise = (filter, from, to, at, dur, gain, extra = {}) => ({ kind: 'noise', filter, cutoff: [from, to], at, dur, gain, ...extra });

// 每一層都送一些到殘響(層自己有寫 send 的話保留);level 是整個聲音的音量微調,用來讓各招聽起來差不多大聲
export const wet = (layers, send, level = 1) => ({ layers: layers.map((l) => ({ send, ...l, gain: l.gain * level })) });
export const big = (layers, send, level = 1) => ({ duck: true, ...wet(layers, send, level) });

// 低音重擊:一下往下掉的鼓皮,加一點飽和才有份量
export const thud = (at, hz, gain, dur = 0.4) => tone('sine', hz * 2.4, hz, at, dur, gain, { drive: 3 });
// 炸開的那一下:悶悶的寬頻噪音,很快變暗
export const blast = (at, from, dur, gain) => noise('lowpass', from, 180, at, dur, gain, { drive: 2 });
// 劃過空氣:先變大再消失
export const whoosh = (at, dur, from, to, gain) => noise('bandpass', from, to, at, dur, gain, { q: 1.3, attack: dur * 0.45 });
// 刀鋒:很短的高頻
export const swish = (at, gain, hz = 5200) => noise('bandpass', hz * 0.5, hz, at, 0.13, gain, { q: 1.1, attack: 0.05 });
// 金屬相擊:不成整數比的調變
export const clang = (at, hz, dur, gain) => tone('sine', hz, hz * 0.995, at, dur, gain, { fm: { ratio: 1.41, index: [6, 0.2] } });
// 鐘 / 水晶
export const chime = (at, hz, dur, gain, extra = {}) => tone('sine', hz, hz, at, dur, gain, { fm: { ratio: 3.5, index: [1.6, 0.02] }, echo: 0.25, ...extra });
// 冰:更高、更脆,尾巴短
export const ice = (at, hz, gain) => tone('sine', hz, hz * 0.98, at, 0.28, gain, { fm: { ratio: 2.76, index: [3, 0.05] }, echo: 0.2 });
// 電弧:很深的調變快速掃下來
export const zap = (at, dur, gain, hz = 900) => tone('sawtooth', hz, hz * 0.12, at, dur, gain, { fm: { ratio: 0.37, index: [9, 1] }, filter: 'highpass', cutoff: [500, 250] });
// 劈啪、碎裂
export const crackle = (at, dur, hz, gain) => noise('bandpass', hz, hz * 0.8, at, dur, gain, { q: 0.6, grain: 'crackle' });
// 撥弦(豎琴、魯特琴、弓弦)
export const string = (at, hz, gain, bright = 0.4, dur = 0.8) => ({
  kind: 'pluck', freq: [hz, hz], at, dur, gain, bright, attack: 0.002, release: dur * 0.4, echo: 0.2,
});
// 弓弦放開:很短、音往下掉
export const bow = (at, gain, hz = 190) => ({ kind: 'pluck', freq: [hz * 1.25, hz], at, dur: 0.16, gain, bright: 0.9, attack: 0.002 });
// 合唱長音
export const voices = (at, hz, dur, gain, vowel = 800) => tone('sawtooth', hz, hz, at, dur, gain, {
  unison: 3, detune: 16, filter: 'bandpass', cutoff: [vowel, vowel * 1.3], q: 3, attack: dur * 0.35, release: dur * 0.45, vibrato: { hz: 5, cents: 14 },
});
// 銅管號角
export const horn = (at, hz, dur, gain) => tone('sawtooth', hz, hz, at, dur, gain, {
  unison: 2, detune: 9, filter: 'lowpass', cutoff: [420, 2800], sweep: Math.min(0.14, dur), attack: 0.03, release: dur * 0.4,
});
// 水泡 / 水流
export const bubble = (at, hz, gain) => tone('sine', hz, hz * 2.1, at, 0.11, gain, { attack: 0.02 });
// 野獸的喉音
export const growl = (at, hz, dur, gain) => tone('sawtooth', hz * 1.3, hz, at, dur, gain, {
  fm: { ratio: 0.26, index: [2.5, 1.2] }, filter: 'lowpass', cutoff: [1900, 500], q: 2, attack: dur * 0.2,
});
