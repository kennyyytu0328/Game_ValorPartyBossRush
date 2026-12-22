// Paints the 1080x1920 share card on a 2D canvas. Every text goes through fitText so nothing overflows.
import { BOSS_AVATAR } from '../../data/art/boss-avatars.js';
import { HERO_ART } from '../../data/art/heroes.js';
import { getLang } from '../../i18n/index.js';
import { GAME_URL, cardStrings, shareFileName } from './card-model.js';
import {
  BG_FOCUS_Y, BG_HEIGHT, BOSS, BRAND, CARD_H, CARD_W, CHIPS, COLOR, DARE, FOOT, HEADLINE, PAD,
  ROLE_COLOR, ROWS, SHADOW, STARS, cardFont,
} from './card-layout.js';
import { qrMatrix } from './qr.js';

export { CARD_H, CARD_W } from './card-layout.js';

export const QR_INK = '#000000';
const BG_SRC = 'assets/title-bg.webp';
const SVG_PREFIX = 'data:image/svg+xml;charset=utf-8,';
// Firefox will not paint an SVG without a pixel size onto a canvas.
const SVG_PIXEL_SIZE = 'width="240" height="240"';
const SHRINK_STEP = 2;
const ELLIPSIS = '…';
const BOLD = 700;
const HEAVY = 900;

function setFont(ctx, size, weight = BOLD) {
  ctx.font = `${weight} ${size}px ${cardFont(getLang())}`;
}

export function fitText(ctx, text, maxWidth, size, minSize, weight = BOLD) {
  let current = size;
  setFont(ctx, current, weight);
  while (ctx.measureText(text).width > maxWidth && current - SHRINK_STEP >= minSize) {
    current -= SHRINK_STEP;
    setFont(ctx, current, weight);
  }
  if (current > minSize && ctx.measureText(text).width > maxWidth) {
    current = minSize;
    setFont(ctx, current, weight);
  }
  if (ctx.measureText(text).width <= maxWidth) return { text, size: current };
  const chars = [...text];
  while (chars.length > 0 && ctx.measureText(chars.join('') + ELLIPSIS).width > maxWidth) chars.pop();
  return { text: chars.join('') + ELLIPSIS, size: current };
}

function drawText(ctx, text, x, y, opts) {
  const { maxWidth, size, minSize = size, weight = BOLD, color = COLOR.text, align = 'left', shadow = false } = opts;
  const fit = fitText(ctx, text, maxWidth, size, minSize, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.shadowColor = shadow ? SHADOW.color : 'transparent';
  ctx.shadowBlur = shadow ? SHADOW.blur : 0;
  ctx.shadowOffsetY = shadow ? SHADOW.offsetY : 0;
  ctx.fillText(fit.text, x, y, maxWidth);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  return fit;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

// A portrait clipped to a rounded square; a role-coloured block when the image did not load.
function drawImageBox(ctx, img, box, fallbackColor) {
  const { x, y, size, radius } = box;
  ctx.save();
  roundRectPath(ctx, x, y, size, size, radius);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, x, y, size, size);
  } else {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();
}

function drawBackground(ctx, bg) {
  ctx.fillStyle = COLOR.baseTop;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  if (bg) {
    const iw = bg.naturalWidth || bg.width || CARD_W;
    const ih = bg.naturalHeight || bg.height || BG_HEIGHT;
    const scale = Math.max(CARD_W / iw, BG_HEIGHT / ih);
    const sw = CARD_W / scale;
    const sh = BG_HEIGHT / scale;
    ctx.drawImage(bg, (iw - sw) / 2, (ih - sh) * BG_FOCUS_Y, sw, sh, 0, 0, CARD_W, BG_HEIGHT);
  }
  const fade = ctx.createLinearGradient(0, 0, 0, CARD_H);
  fade.addColorStop(0, 'rgba(10, 10, 31, 0.35)');
  fade.addColorStop(0.18, 'rgba(10, 10, 31, 0.1)');
  fade.addColorStop(BG_HEIGHT / CARD_H * 0.75, 'rgba(23, 23, 58, 0.7)');
  fade.addColorStop(BG_HEIGHT / CARD_H, COLOR.baseTop);
  fade.addColorStop(1, COLOR.baseBottom);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
}

function drawBrand(ctx, text) {
  const maxWidth = CARD_W - PAD * 2;
  drawText(ctx, text.brand, PAD, BRAND.y, { maxWidth, size: BRAND.size, weight: HEAVY, color: COLOR.brand, shadow: true });
  drawText(ctx, text.brandSub, PAD, BRAND.sub.y, { maxWidth, size: BRAND.sub.size, color: COLOR.white, shadow: true });
}

function chipLabels(model, text) {
  return [model.stage, ...(model.hard ? [text.hardChip] : []), `⏱ ${model.clock}`, ...(model.coop ? [text.coopChip] : [])];
}

function drawChips(ctx, labels) {
  setFont(ctx, CHIPS.size);
  const widths = labels.map((t) => ctx.measureText(t).width + CHIPS.padX * 2);
  const total = widths.reduce((s, w) => s + w, 0) + CHIPS.gap * (labels.length - 1);
  let x = (CARD_W - total) / 2;
  labels.forEach((label, i) => {
    roundRectPath(ctx, x, CHIPS.top, widths[i], CHIPS.height, CHIPS.radius);
    ctx.fillStyle = COLOR.chipFill;
    ctx.fill();
    ctx.strokeStyle = COLOR.border;
    ctx.lineWidth = 3;
    ctx.stroke();
    const baseline = CHIPS.top + CHIPS.height / 2 + CHIPS.size * 0.35;
    drawText(ctx, label, x + CHIPS.padX, baseline, { maxWidth: widths[i] - CHIPS.padX * 2, size: CHIPS.size });
    x += widths[i] + CHIPS.gap;
  });
}

function drawBossBlock(ctx, model, bossImg, text) {
  const x = (CARD_W - BOSS.size) / 2;
  drawImageBox(ctx, bossImg, { x, y: BOSS.y, size: BOSS.size, radius: BOSS.radius }, ROLE_COLOR.enemy);
  roundRectPath(ctx, x, BOSS.y, BOSS.size, BOSS.size, BOSS.radius);
  ctx.strokeStyle = COLOR.brand;
  ctx.lineWidth = BOSS.frame;
  ctx.stroke();
  const maxWidth = CARD_W - PAD * 2;
  const center = CARD_W / 2;
  drawText(ctx, text.headline, center, HEADLINE.y,
    { maxWidth, size: HEADLINE.size, minSize: HEADLINE.minSize, weight: HEAVY, align: 'center', shadow: true });
  drawText(ctx, model.starText, center, STARS.y, { maxWidth, size: STARS.size, color: COLOR.star, align: 'center' });
  drawChips(ctx, chipLabels(model, text));
}

function drawHeroRow(ctx, hero, top, img, maxShare) {
  drawImageBox(ctx, img, { x: PAD, y: top, size: ROWS.img, radius: ROWS.imgRadius }, ROLE_COLOR[hero.role] ?? COLOR.border);
  const baseline = top + ROWS.img / 2 + ROWS.nameSize * 0.35;
  const name = hero.isMvp ? `🏆 ${hero.name}` : hero.name;
  drawText(ctx, name, ROWS.nameX, baseline,
    { maxWidth: ROWS.nameW, size: ROWS.nameSize, minSize: ROWS.nameMin, color: hero.isMvp ? COLOR.star : COLOR.text });
  const barY = top + (ROWS.img - ROWS.barH) / 2;
  roundRectPath(ctx, ROWS.barX, barY, ROWS.barW, ROWS.barH, ROWS.barRadius);
  ctx.fillStyle = COLOR.track;
  ctx.fill();
  const fillW = maxShare > 0 ? Math.round((hero.share / maxShare) * ROWS.barW) : 0;
  if (fillW > 0) {
    const grad = ctx.createLinearGradient(ROWS.barX, 0, ROWS.barX + ROWS.barW, 0);
    grad.addColorStop(0, COLOR.barFrom);
    grad.addColorStop(1, COLOR.brand);
    roundRectPath(ctx, ROWS.barX, barY, Math.max(fillW, ROWS.barH), ROWS.barH, ROWS.barRadius);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  drawText(ctx, `${Math.round(hero.share * 100)}%`, ROWS.pctRight, baseline,
    { maxWidth: ROWS.pctW, size: ROWS.pctSize, minSize: ROWS.pctMin, color: COLOR.dim, align: 'right' });
}

function drawHeroRows(ctx, model, heroImages) {
  const maxShare = Math.max(0, ...model.heroes.map((x) => x.share));
  model.heroes.forEach((hero, i) => {
    drawHeroRow(ctx, hero, ROWS.top + i * ROWS.step, heroImages[hero.heroId] ?? null, maxShare);
  });
}

function drawQr(ctx, left, top) {
  const m = qrMatrix(GAME_URL);
  const modules = m.size + FOOT.qrQuiet * 2;
  const cell = Math.floor(FOOT.qr / modules);
  const box = cell * modules;
  const offset = Math.floor((FOOT.qr - box) / 2);
  ctx.fillStyle = COLOR.white;
  ctx.fillRect(left, top, FOOT.qr, FOOT.qr);
  ctx.fillStyle = QR_INK;
  const origin = { x: left + offset + FOOT.qrQuiet * cell, y: top + offset + FOOT.qrQuiet * cell };
  for (let row = 0; row < m.size; row += 1) {
    for (let col = 0; col < m.size; col += 1) {
      if (m.isDark(row, col)) ctx.fillRect(origin.x + col * cell, origin.y + row * cell, cell, cell);
    }
  }
}

function drawFooter(ctx, text) {
  ctx.fillStyle = COLOR.footFill;
  ctx.fillRect(0, FOOT.top, CARD_W, CARD_H - FOOT.top);
  ctx.fillStyle = COLOR.border;
  ctx.fillRect(0, FOOT.top, CARD_W, 3);
  const qrLeft = FOOT.qrRight - FOOT.qr;
  const maxWidth = qrLeft - FOOT.textX - PAD / 2;
  drawText(ctx, text.footMain, FOOT.textX, FOOT.mainY, { maxWidth, size: FOOT.mainSize, weight: HEAVY, color: COLOR.brand });
  drawText(ctx, text.footSub, FOOT.textX, FOOT.subY, { maxWidth, size: FOOT.subSize, color: COLOR.dim });
  drawQr(ctx, qrLeft, FOOT.top + (CARD_H - FOOT.top - FOOT.qr) / 2);
}

export function drawShareCard(ctx, model, images) {
  drawBackground(ctx, images.background);
  const text = cardStrings(model);
  drawBrand(ctx, text);
  drawBossBlock(ctx, model, images.boss, text);
  drawHeroRows(ctx, model, images.heroes ?? {});
  drawText(ctx, text.dare, CARD_W / 2, DARE.y,
    { maxWidth: CARD_W - PAD * 2, size: DARE.size, minSize: DARE.minSize, color: COLOR.dare, align: 'center' });
  drawFooter(ctx, text);
}

function defaultLoadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image failed: ${src.slice(0, 40)}`));
    img.src = src;
  });
}

function svgSrc(svg) {
  return svg ? SVG_PREFIX + encodeURIComponent(svg.replace('width="100%" height="100%"', SVG_PIXEL_SIZE)) : null;
}

// Each image resolves to null on failure; the card is drawn either way.
export async function loadCardImages(model, loadImage = defaultLoadImage) {
  const settle = (src) => (src ? loadImage(src).catch(() => null) : Promise.resolve(null));
  const heroIds = model.heroes.map((x) => x.heroId);
  const [background, boss, ...heroImgs] = await Promise.all([
    settle(BG_SRC),
    settle(BOSS_AVATAR[model.bossId]),
    ...heroIds.map((id) => settle(svgSrc(HERO_ART[id]))),
  ]);
  return { background, boss, heroes: Object.fromEntries(heroIds.map((id, i) => [id, heroImgs[i]])) };
}

function throwIfAborted(signal) {
  if (signal?.aborted) throw new DOMException('share card cancelled', 'AbortError');
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('canvas.toBlob gave no image'))), 'image/png');
  });
}

export async function renderShareCard(model, { signal, loadImage } = {}) {
  throwIfAborted(signal);
  await document.fonts?.ready;
  throwIfAborted(signal);
  const images = await loadCardImages(model, loadImage);
  throwIfAborted(signal);
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  let blob;
  try {
    drawShareCard(canvas.getContext('2d'), model, images);
    blob = await canvasToBlob(canvas);
  } finally {
    // A 1080x1920 canvas holds ~8 MB of pixels; iOS Safari frees it late unless it is shrunk.
    canvas.width = 0;
    canvas.height = 0;
  }
  throwIfAborted(signal);
  return new File([blob], shareFileName(model), { type: 'image/png' });
}
