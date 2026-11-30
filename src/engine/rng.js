// mulberry32:純函式,回傳新的種子,不保存內部狀態。
const GOLDEN_GAMMA = 0x6d2b79f5;
const UINT32_RANGE = 4294967296;

export function nextRandom(seed) {
  const next = (seed + GOLDEN_GAMMA) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE, seed: next };
}
