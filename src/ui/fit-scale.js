// Shrinks the whole interface when the screen is shorter than the phone layout was designed for: a phone with a large
// display size or browser zoom can leave a landscape page under 300px high. styles/base.css applies --fit as `zoom`.
export const FIT_HEIGHT = 375; // the shortest screen the phone layout fits at full size
export const FIT_MIN = 0.7; // below this the 14px text gets too small to read
const PRECISION = 1000;

export function fitScale(height) {
  if (!(height > 0)) return 1;
  const ratio = Math.min(1, Math.max(FIT_MIN, height / FIT_HEIGHT));
  return Math.round(ratio * PRECISION) / PRECISION;
}

let currentFit = 1;

// Where a tap landed on a canvas, as 0..1 of its width and height. Safari before 26.4 reports rects as if the page
// were not shrunk while taps stay in screen px, so the tap is scaled up to match.
export function canvasPoint(canvas, clientX, clientY, fit = currentFit) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const shrunk = rect.width / (canvas.clientWidth || rect.width);
  const unscaledRect = fit < 1 && Math.abs(shrunk - 1) < Math.abs(shrunk - fit);
  const k = unscaledRect ? fit : 1;
  return { x: (clientX / k - rect.left) / rect.width, y: (clientY / k - rect.top) / rect.height };
}

export function installFitScale({ win = globalThis, root = globalThis.document.documentElement } = {}) {
  const canZoom = win.CSS?.supports?.('zoom', '0.5') ?? false;
  let currentHeight = null;
  const apply = () => {
    const height = win.innerHeight;
    if (height === currentHeight) return;
    currentHeight = height;
    currentFit = canZoom ? fitScale(height) : 1;
    root.style.setProperty('--fit', String(currentFit));
    // The layout height in px: browsers disagree on whether vh/dvh shrink with zoom, but px always do.
    if (height > 0) root.style.setProperty('--view-h', `${height / currentFit}px`);
  };
  apply();
  win.addEventListener('resize', apply);
}
