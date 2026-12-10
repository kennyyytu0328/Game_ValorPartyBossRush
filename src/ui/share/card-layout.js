// Share card geometry and palette: the 236px mockup scaled to 1080px wide. Text y values are baselines.
export const CARD_W = 1080;
export const CARD_H = 1920;
export const PAD = 64;
export const FONT_STACK = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif';
// English leads with Latin fonts; the CJK fonts follow so player-typed names still draw.
const FONT_STACK_EN = 'system-ui, "Segoe UI", Roboto, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';

export function cardFont(lang) {
  return lang === 'en' ? FONT_STACK_EN : FONT_STACK;
}

export const COLOR = {
  brand: '#ffb23e',
  star: '#ffcf4a',
  text: '#eef1fb',
  dim: '#b3b7de',
  dare: '#c3caff',
  border: '#474b8c',
  baseTop: '#17173a',
  baseBottom: '#0a0a1f',
  chipFill: 'rgba(20, 20, 46, 0.8)',
  footFill: 'rgba(10, 10, 31, 0.9)',
  track: 'rgba(255, 255, 255, 0.08)',
  barFrom: '#ff8a3d',
  white: '#ffffff',
};

export const ROLE_COLOR = {
  tank: '#3b82f6',
  fighter: '#ef4444',
  assassin: '#a855f7',
  mage: '#06b6d4',
  marksman: '#22c55e',
  support: '#f59e0b',
  enemy: '#7c3aed',
};

// Top share of the card the title art covers before it fades into the base colour.
export const BG_HEIGHT = Math.round(CARD_H * 0.4);
export const BG_FOCUS_Y = 0.3;

export const BRAND = { y: PAD + 96, size: 100, sub: { y: PAD + 166, size: 56 } };
export const BOSS = { size: 320, y: 320, frame: 14, radius: 46 };
export const HEADLINE = { y: 760, size: 88, minSize: 48 };
export const STARS = { y: 860, size: 84 };
export const CHIPS = { top: 900, height: 76, size: 46, padX: 26, gap: 22, radius: 24 };
export const ROWS = {
  top: 1000, step: 92, img: 76, imgRadius: 16,
  nameX: PAD + 96, nameW: 330, nameSize: 48, nameMin: 34,
  barX: PAD + 446, barW: 300, barH: 30, barRadius: 14,
  pctRight: CARD_W - PAD, pctW: 190, pctSize: 44, pctMin: 32,
};
export const DARE = { y: 1532, size: 56, minSize: 36 };
export const FOOT = {
  top: 1580, textX: PAD, mainY: 1720, mainSize: 62, subY: 1800, subSize: 46,
  qr: 300, qrRight: CARD_W - PAD, qrQuiet: 4,
};
export const SHADOW = { color: 'rgba(0, 0, 0, 0.85)', blur: 32, offsetY: 8 };
