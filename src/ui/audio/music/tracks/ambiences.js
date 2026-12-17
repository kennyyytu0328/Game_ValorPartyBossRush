// 各章環境音:濾過的噪音加上很慢的起伏,安靜地墊在戰鬥音樂底下(跟著音樂音量走)。
// filter / cutoff(Hz) / q / gain / lfoHz(起伏速度)/ lfoDepth(起伏幅度,cutoff 的比例)

const layer = (filter, cutoff, q, gain, lfoHz, lfoDepth) => ({ filter, cutoff, q, gain, lfoHz, lfoDepth });

export const AMBIENCES = {
  // 迷霧森林:柔和的林間空氣與樹葉沙沙
  1: { layers: [layer('bandpass', 900, 0.8, 0.1, 0.07, 0.4), layer('highpass', 4000, 0.5, 0.03, 0.13, 0.2)] },
  // 熔岩地穴:低沉的轟鳴與冒泡
  2: { layers: [layer('lowpass', 140, 1, 0.2, 0.05, 0.3), layer('bandpass', 400, 2, 0.05, 0.3, 0.5)] },
  // 寒霜雪原:呼嘯的寒風
  3: { layers: [layer('highpass', 1800, 0.7, 0.06, 0.25, 0.5), layer('bandpass', 2600, 8, 0.08, 0.18, 0.35)] },
  // 虛空深淵:極低的嗡鳴
  4: { layers: [layer('lowpass', 90, 3, 0.2, 0.04, 0.2), layer('bandpass', 220, 12, 0.06, 0.09, 0.1)] },
  // 天空神殿:高處的風
  5: { layers: [layer('bandpass', 1400, 1.2, 0.08, 0.08, 0.45), layer('bandpass', 3200, 10, 0.05, 0.12, 0.15)] },
  // 深海遺跡:水下的低沉洋流與遠處的氣泡
  6: { layers: [layer('lowpass', 220, 1.5, 0.16, 0.06, 0.4), layer('bandpass', 1800, 6, 0.04, 0.15, 0.3)] },
  // Poison mire: a low swampy drone, gurgling bubbles (a narrow band swept quickly) and sparse thin frog-like chirps
  7: { layers: [layer('lowpass', 110, 2, 0.14, 0.05, 0.3), layer('bandpass', 650, 14, 0.05, 1.4, 0.5), layer('bandpass', 2600, 18, 0.03, 0.9, 0.6)] },
};
