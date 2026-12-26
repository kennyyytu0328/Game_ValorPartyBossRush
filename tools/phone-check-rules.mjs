// Rules for the phone layout checker (tools/phone-check.mjs). Pure data and functions, no browser.

export const PHONE_VIEWS = [
  { name: 'a52s', width: 915, height: 412, required: true },
  { name: 'a52s-zoom', width: 853, height: 384, required: true },
  { name: 'iphone-14', width: 844, height: 390, required: true },
  { name: 'iphone-se', width: 667, height: 375, required: true },
  // The A52s with its display size turned up: the page is only this big, and the interface shrinks to fit (src/ui/fit-scale.js).
  { name: 'a52s-large', width: 655, height: 295, required: true },
  { name: 'small-android', width: 740, height: 360, required: false },
];

export const DESKTOP_VIEWS = [
  { name: 'laptop', width: 1366, height: 768, required: true },
  { name: 'tablet', width: 1024, height: 768, required: true },
  { name: 'h685', width: 1366, height: 685, required: true },
  { name: 'h640', width: 1366, height: 640, required: true },
  { name: 'h595', width: 1366, height: 595, required: true },
  { name: 'h548', width: 1366, height: 548, required: true },
];

export const MIN_TEXT_PX = 14;
export const MIN_SMALL_TEXT_PX = 12;
const RECT_TOLERANCE_PX = 1;
export const TOUCH_MIN_PX = 44;

// Buttons a thumb must hit: both sides at least TOUCH_MIN_PX.
export const TOUCH_SELECTORS = [
  '.ctl-btn', '.help-dot', '.skill-btn', '.combo-btn', '.valor-btn', '.start-btn', '.home-play-btn', '.chapter-tab', '.result-actions .btn', '.formation-option', '.formation-prompt .btn', '.coop-ping-btn',
];

// Floating battle text that must not sit under another element.
export const UNCOVERED_SELECTORS = ['.coach-text:not(.is-off)', '.cast-box:not(.is-off) .cast-hint', '.cast-box:not(.is-off) .cast-secs'];

// Text pairs that must not overlap each other.
export const OVERLAP_PAIRS = [['.cast-hint', '.cast-secs'], ['.cast-name', '.cast-secs'], ['.b-top', '.cast-box'], ['.plague-next', '.unit-name'], ['.combo-btn', '.row-back .hero-card:last-child'], ['.combo-btn:nth-child(2)', '.row-front .hero-card'],
  ['.combo-btn:nth-child(2)', '.cast-box'], ['.combo-btn:nth-child(3)', '.coach-text'],
  ['.row-back .hero-card:last-child .target-mark', '.combo-btn'], ['.row-front .hero-card .target-mark', '.combo-btn:nth-child(2)'],
  ['.row-front .hero-card .target-mark', '.coop-ping-btn'], ['.combo-btn:nth-child(4)', '.combo-btn:nth-child(3)'], ['.combo-btn:nth-child(4)', '.combo-btn:nth-child(2)'], ['.coop-ping-btn:last-child', '.combo-btn'], ['.coop-ping-btn', '.row-front .hero-card'], ['.coop-ping-btn', '.cast-box']];

// Tags, badges and bar numbers may use the small floor.
export const SMALL_TEXT_SELECTORS = [
  '.sk-badges', '.sk-badges *', '.sk-note', '.bar-text', '.cast-badge', '.cast-secs',
  '.role-short', '.pick-mark', '.roster-combo-tag', '.roster-combo-tag *', '.showcase-badge',
  '.node-stars', '.node-stage', '.home-badge', '.rec-pill', '.lock-text', '.combo-note',
  '.role-tag', '.skill-tag', '.stat-label', '.award-badge', '.report-role', '.coop-owner-pill', '.coop-hero-role',
  '.dist-chip', '.party-slot', '.party-slot *', '.target-mark', '.status-chip', '.skill-owner-tag', '.minion-mark', '.plague-ring', '.plague-next',
];

// Names that must never be cut off.
export const NAME_SELECTORS = [
  '.sk-name', '.boss-name', '.node-name', '.hero-tab-name', '.combo-title', '.cast-name',
];

// Elements that must lie inside the visible part of their container (the container's box cut to the viewport,
// and above `avoid`, a sticky bar that would cover them). `required` ones fail when absent; others are skipped. `screen` is the SCREENS id of the state.
export const FIT_RULES = [
  { screen: 'party', inner: '.formation-picker', outer: '.party-side', required: true },
  { screen: 'result', inner: '.result-title', outer: '.result-card', avoid: '.result-actions', required: true },
  { screen: 'result', inner: '.result-card .advice', outer: '.result-card', avoid: '.result-actions' },
  { screen: 'result', inner: '.formation-report', outer: '.result-card', avoid: '.result-actions' },
];

// `primary`: buttons that must stay inside the viewport on that screen.
export const SCREENS = [
  { id: 'home', primary: ['.home-play-btn', '.home-coop-btn'] },
  { id: 'saves', primary: ['.home-slots-head .btn'] },
  { id: 'heroes', primary: ['.heroes .screen-head .btn'] },
  { id: 'settings', primary: ['.settings .screen-head .btn'] },
  { id: 'coop', primary: ['.coop-screen .screen-head .btn', '.coop-start-btn'] },
  { id: 'map', primary: ['.map-bar .btn', '.chapter-tab', '.node-card'] },
  { id: 'info', primary: ['.boss-info .screen-head .btn'] },
  { id: 'party', primary: ['.party .screen-head .btn', '.start-btn'] },
  { id: 'battle', primary: ['.ctl-btn', '.skill-btn'] },
  { id: 'result', primary: ['.result-actions .btn'] },
];

function violation(m, view, kind, detail) {
  return { screen: m.screen, view: view.name, kind, detail };
}

function inViewport(rect, page) {
  return rect.top >= 0 && rect.left >= 0 && rect.bottom <= page.vh && rect.right <= page.vw;
}

export function findViolations(m, view) {
  const { page } = m;
  const out = [];
  if (page.scrollWidth > page.vw || page.scrollHeight > page.vh) {
    out.push(violation(m, view, 'page-overflow',
      `page ${page.scrollWidth}×${page.scrollHeight} > viewport ${page.vw}×${page.vh}`));
  }
  for (const el of m.wideElements) {
    if (el.scrollWidth > el.clientWidth) {
      out.push(violation(m, view, 'h-scroll', `${el.selector} ${el.scrollWidth} > ${el.clientWidth}`));
    }
  }
  for (const t of m.texts) {
    const floor = t.small ? MIN_SMALL_TEXT_PX : MIN_TEXT_PX;
    if (t.fontSize < floor) out.push(violation(m, view, 'font', `${t.selector} ${t.fontSize}px < ${floor}px`));
  }
  for (const n of m.names) {
    if (n.scrollWidth > n.clientWidth) {
      out.push(violation(m, view, 'truncated', `${n.selector} ${n.scrollWidth} > ${n.clientWidth}`));
    }
  }
  for (const p of m.primaries) {
    if (!p.rect || p.clipped || !inViewport(p.rect, page)) {
      const where = p.clipped ? 'clipped by a scroll box' : `bottom ${Math.round(p.rect?.bottom)} right ${Math.round(p.rect?.right)}`;
      out.push(violation(m, view, 'primary-offscreen', p.rect ? `${p.selector} ${where}` : `${p.selector} missing`));
    }
  }
  for (const t of m.touch ?? []) {
    if (Math.min(t.w, t.h) < TOUCH_MIN_PX) {
      out.push(violation(m, view, 'touch', `${t.selector} ${Math.round(t.w)}×${Math.round(t.h)} < ${TOUCH_MIN_PX}px`));
    }
  }
  for (const f of m.fits ?? []) {
    const { rect, box } = f;
    if (rect.top < box.top - RECT_TOLERANCE_PX || rect.bottom > box.bottom + RECT_TOLERANCE_PX) {
      out.push(violation(m, view, 'not-visible',
        `${f.inner} y ${Math.round(rect.top)}–${Math.round(rect.bottom)} outside visible ${f.outer} ${Math.round(box.top)}–${Math.round(box.bottom)}`));
    }
  }
  for (const c of m.covered ?? []) out.push(violation(m, view, 'covered', `${c.selector} under ${c.by}`));
  for (const o of m.overlaps ?? []) {
    if (o.px > RECT_TOLERANCE_PX) out.push(violation(m, view, 'overlap', `${o.a} overlaps ${o.b} by ${Math.round(o.px)}px`));
  }
  return out;
}

export function longestNameParty(heroes) {
  return [...heroes]
    .sort((a, b) => [...b.name].length - [...a.name].length || a.id.localeCompare(b.id))
    .slice(0, 5)
    .map((h) => h.id);
}

const RECT_KEYS = ['x', 'y', 'w', 'h'];

export function diffRects(before, after) {
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].sort();
  return keys.filter((key) => {
    const a = before[key];
    const b = after[key];
    if (!a || !b) return true;
    return RECT_KEYS.some((k) => Math.abs(a[k] - b[k]) > RECT_TOLERANCE_PX);
  });
}
