// Phone layout checker: opens every screen at phone sizes and reports layout violations.
// Usage: npm run phone-check -- [--views phone|desktop] [--screens home,map,...] [--base URL] [--dump file.json] [--compare before.json] [--shots dir]
// Needs the dev server (npm run dev) and a local Chrome.
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { BOSSES } from '../src/data/bosses.js';
import { HEROES } from '../src/data/heroes.js';
import { playableChapters } from '../src/data/chapters.js';
import {
  PHONE_VIEWS, DESKTOP_VIEWS, SCREENS, SMALL_TEXT_SELECTORS, NAME_SELECTORS,
  findViolations, longestNameParty, diffRects,
} from './phone-check-rules.mjs';

const SLOT = 3;
const SLOT_KEY = `vpbr.save.${SLOT}`;
const SETTLE_MS = 1500;
const BATTLE_SETTLE_MS = 3000;
const BATTLE_LATE_MS = 9000;
const COMBO_PARTY = ['glacier-paladin', 'thunder-valkyrie', 'star-mage', 'frost-queen', 'starlight-bard'];
const PHONE_DPR = 2.625;
// Moving parts that change between runs; left out of desktop rect snapshots.
const DESKTOP_IGNORE = ['.unit', '.fx-layer', '.bar-fill', '.bar-text', '.cast-box', '.coach-text', '.banner-box', '.overlay-host', 'canvas'];

function parseArgs(argv) {
  const opts = { views: 'phone', base: 'http://127.0.0.1:5173/', dump: null, compare: null, shots: null, screens: null };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i].replace(/^--/, '');
    if (key in opts) { opts[key] = argv[i + 1]; i += 1; }
  }
  return opts;
}

// One entry per measured state. `mount` runs in the page (see mountInPage).
function screenStates() {
  const party = longestNameParty(HEROES);
  const lastBoss = BOSSES[BOSSES.length - 1];
  const states = [
    { screen: 'home', mount: { screen: 'menu' } },
    { screen: 'saves', mount: { screen: 'menu' }, click: '.home-sub-btn' },
    { screen: 'heroes', mount: { screen: 'heroes' } },
    { screen: 'settings', mount: { screen: 'settings' } },
    { screen: 'coop', mount: { screen: 'coop', fakeLobby: true } },
  ];
  for (const c of playableChapters()) states.push({ screen: 'map', label: `map-ch${c.id}`, mount: { screen: 'map', params: { chapter: c.id } } });
  for (const b of BOSSES) states.push({ screen: 'info', label: `info-${b.id}`, mount: { screen: 'bossInfo', params: { bossId: b.id } } });
  states.push({ screen: 'party', mount: { screen: 'party', params: { bossId: lastBoss.id } } });
  states.push({ screen: 'battle', mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: party } }, settle: BATTLE_SETTLE_MS });
  // Later in the fight the combo button is up: star-mage + frost-queen are a combo pair.
  states.push({ screen: 'battle', label: 'battle-combo', mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: COMBO_PARTY } }, settle: BATTLE_LATE_MS });
  states.push({ screen: 'result', mount: { screen: 'result', losingBattle: { bossId: lastBoss.id, partyIds: party } } });
  return states.map((s) => ({ label: s.screen, settle: SETTLE_MS, ...s }));
}

async function seedSlot(page, party) {
  await page.evaluate(async ({ key, party }) => {
    const { createNewSave } = await import('./src/save/schema.js');
    const save = createNewSave(Date.now());
    for (const id of Object.keys(save.heroes)) save.heroes[id].unlocked = true;
    for (const id of Object.keys(save.bosses)) save.bosses[id] = { cleared: true, stars: [true, true, false], lossStreak: 0, attempts: 1 };
    save.teamLevel = 20;
    save.lastParty = party;
    localStorage.setItem(key, JSON.stringify(save));
  }, { key: SLOT_KEY, party });
}

// Runs in the page: replaces #app with a fresh app bound to slot 3, optionally with a fake 5-player co-op lobby.
async function mountInPage({ slot, screen, params, fakeLobby, losingBattle }) {
  const { createApp } = await import('./src/ui/app.js');
  const { createStorage } = await import('./src/save/storage.js');
  const old = document.getElementById('app');
  const root = old.cloneNode(false);
  old.replaceWith(root);
  const noop = () => {};
  let coop;
  if (fakeLobby) {
    const { BOSSES: bosses } = await import('./src/data/bosses.js');
    const save = JSON.parse(localStorage.getItem(`vpbr.save.${slot}`));
    const names = ['房主小明', '超級無敵冒險者', '月光下的弓箭手', '勇者', '第五位隊友名字'];
    const colors = ['#ffb23e', '#5fd48a', '#6fb7ff', '#ff6b6b', '#c084fc'];
    const players = names.map((name, i) => ({ id: `p${i}`, name, color: colors[i], isHost: i === 0 }));
    const assignments = Object.fromEntries(save.lastParty.map((id, i) => [id, `p${i}`]));
    const room = { code: 'VP7K3', hostId: 'p0', players, bossId: bosses[bosses.length - 1].id, partyIds: save.lastParty, assignments, status: 'lobby', hostTeamLevel: save.teamLevel };
    const state = { role: 'host', status: 'connected', errorText: '', myId: 'p0', myName: names[0], isHost: true, isGuest: false, active: true, room };
    coop = new Proxy({ getState: () => state, subscribe: () => noop }, { get: (t, k) => (k in t ? t[k] : noop) });
  }
  const app = createApp(root, coop ? { storage: createStorage(), coop } : { storage: createStorage() });
  if (screen === 'menu') { app.navigate('menu'); return; }
  app.openSlot(slot, 'menu');
  if (!losingBattle) { app.navigate(screen, params ?? {}); return; }
  const [{ createBattle }, { step }, { TICK }, { summarize }, { buildBattleConfig }, { evaluateStars }, { applyBattleResult }, { getFailureAdvice }, { BOSS_BY_ID }, { HERO_BY_ID }] = await Promise.all([
    import('./src/engine/state.js'), import('./src/engine/step.js'), import('./src/engine/constants.js'),
    import('./src/engine/result.js'), import('./src/game/party.js'), import('./src/game/stars.js'),
    import('./src/game/progression.js'), import('./src/game/advice.js'), import('./src/data/bosses.js'), import('./src/data/heroes.js'),
  ]);
  const boss = BOSS_BY_ID[losingBattle.bossId];
  const save = { ...app.state.save, teamLevel: 1 };
  let st = createBattle(buildBattleConfig({ save, bossId: boss.id, partyIds: losingBattle.partyIds, inspireStacks: 0, seed: 7 }));
  while (st.outcome === null && st.time < 600) st = step(st, TICK, []).state;
  const result = { ...summarize(st), outcome: 'lose' };
  const stars = evaluateStars(result, boss);
  const { summary } = applyBattleResult(app.state.save, boss, result, stars, Date.now());
  const advice = getFailureAdvice(result, boss, result.partyIds.map((id) => HERO_BY_ID[id]));
  app.navigate('result', { bossId: boss.id, result, stars, summary, advice, coopMode: null });
}

// Runs in the page: layout measurements for findViolations.
function measureInPage({ smallSel, nameSel, primarySel, screen }) {
  const d = document.scrollingElement;
  // #app hides overflow on phones, so clipped content shows up as #app scroll size, not page scroll size.
  const app = document.getElementById('app');
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('.is-off');
  };
  const sel = (el) => {
    const cls = [...el.classList].slice(0, 2).join('.');
    return `${el.tagName.toLowerCase()}${cls ? `.${cls}` : ''}`;
  };
  const all = [...document.querySelectorAll('#app *')].filter(visible);
  const wideElements = all
    .filter((el) => ['auto', 'scroll'].includes(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth + 1)
    .map((el) => ({ selector: sel(el), scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
  const texts = all
    .filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))
    .map((el) => ({ selector: `${sel(el)} "${el.textContent.replace(/\s+/g, " ").trim().slice(0, 12)}"`, fontSize: parseFloat(getComputedStyle(el).fontSize), small: el.matches(smallSel) }));
  const names = [...document.querySelectorAll(nameSel)].filter(visible)
    .map((el) => ({ selector: `${sel(el)} "${el.textContent.replace(/\s+/g, " ").trim()}"`, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }));
  const primaries = primarySel.flatMap((s) => {
    const els = [...document.querySelectorAll(s)].filter(visible);
    if (!els.length) return [{ selector: s, rect: null }];
    return els.map((el) => {
      const r = el.getBoundingClientRect();
      // Clipped when any ancestor that hides or scrolls overflow cuts off part of the button.
      let clipped = false;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
        const c = a.getBoundingClientRect();
        if (r.top < c.top - 1 || r.bottom > c.bottom + 1 || r.left < c.left - 1 || r.right > c.right + 1) { clipped = true; break; }
      }
      return { selector: `${s} "${el.textContent.replace(/\s+/g, " ").trim().slice(0, 8)}"`, rect: { top: r.top, left: r.left, bottom: r.bottom, right: r.right }, clipped };
    });
  });
  return { screen, page: { scrollWidth: Math.max(d.scrollWidth, app.scrollWidth), scrollHeight: Math.max(d.scrollHeight, app.scrollHeight), vw: innerWidth, vh: innerHeight }, wideElements, texts, names, primaries };
}

// Runs in the page: rect of every visible element, keyed by its DOM path.
function rectsInPage(ignore) {
  const out = {};
  const walk = (el, path) => {
    [...el.children].forEach((child, i) => {
      if (ignore.some((s) => child.matches(s))) return;
      const key = `${path}>${child.tagName.toLowerCase()}${child.classList.length ? `.${[...child.classList].join('.')}` : ''}:${i}`;
      const r = child.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out[key] = { x: r.x, y: r.y, w: r.width, h: r.height };
      walk(child, key);
    });
  };
  walk(document.getElementById('app'), 'app');
  return out;
}

async function openState(page, base, state) {
  await page.goto(base);
  await page.evaluate(mountInPage, { slot: SLOT, ...state.mount });
  if (state.click) await page.click(state.click);
  await page.waitForTimeout(state.settle);
}

async function runView(browser, view, opts, mobile) {
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: PHONE_DPR } : {}),
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(opts.base);
  await seedSlot(page, longestNameParty(HEROES));
  const violations = [];
  const rects = {};
  const only = opts.screens ? opts.screens.split(',') : null;
  for (const state of screenStates().filter((s) => !only || only.includes(s.screen))) {
    await openState(page, opts.base, state);
    if (opts.shots) await page.screenshot({ path: join(opts.shots, `${view.name}-${state.label}.png`) });
    if (mobile) {
      const spec = SCREENS.find((s) => s.id === state.screen);
      const m = await page.evaluate(measureInPage, {
        smallSel: SMALL_TEXT_SELECTORS.join(','), nameSel: NAME_SELECTORS.join(','), primarySel: spec.primary, screen: state.label,
      });
      violations.push(...findViolations(m, view));
    } else {
      rects[state.label] = await page.evaluate(rectsInPage, DESKTOP_IGNORE);
    }
  }
  await page.evaluate((key) => localStorage.removeItem(key), SLOT_KEY);
  await context.close();
  return { violations, rects, errors };
}

function printViolations(view, violations) {
  const tag = view.required ? 'FAIL' : 'WARN';
  const hScroll = violations.filter((v) => v.kind === 'h-scroll');
  const rest = violations.filter((v) => v.kind !== 'h-scroll');
  for (const v of [...hScroll, ...rest]) process.stdout.write(`${tag} ${view.name} ${v.screen} ${v.kind}: ${v.detail}\n`);
  process.stdout.write(`${view.name}: ${violations.length} violation(s)\n`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.shots) await mkdir(opts.shots, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  let failed = false;
  try {
    if (opts.views === 'desktop') {
      const snapshot = {};
      for (const view of DESKTOP_VIEWS) {
        const { rects, errors } = await runView(browser, view, opts, false);
        for (const [label, r] of Object.entries(rects)) snapshot[`${view.name}/${label}`] = r;
        if (errors.length) { failed = true; process.stdout.write(`ERRORS ${view.name}: ${errors.join(' | ')}\n`); }
      }
      if (opts.dump) {
        await mkdir(dirname(opts.dump), { recursive: true });
        await writeFile(opts.dump, JSON.stringify(snapshot));
      }
      if (opts.compare) {
        const before = JSON.parse(await readFile(opts.compare, 'utf8'));
        for (const key of [...new Set([...Object.keys(before), ...Object.keys(snapshot)])].sort()) {
          const changed = diffRects(before[key] ?? {}, snapshot[key] ?? {});
          if (changed.length) { failed = true; process.stdout.write(`CHANGED ${key}: ${changed.length} element(s), e.g. ${changed.slice(0, 3).join(' | ')}\n`); }
        }
        process.stdout.write(failed ? 'desktop compare: differences found\n' : 'desktop compare: no differences\n');
      }
    } else {
      for (const view of PHONE_VIEWS) {
        const { violations, errors } = await runView(browser, view, opts, true);
        printViolations(view, violations);
        if (errors.length) process.stdout.write(`ERRORS ${view.name}: ${errors.join(' | ')}\n`);
        if (view.required && (violations.length || errors.length)) failed = true;
      }
    }
  } finally {
    await browser.close();
  }
  process.exitCode = failed ? 1 : 0;
}

await main();
