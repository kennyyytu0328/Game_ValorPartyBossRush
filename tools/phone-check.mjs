// Phone layout checker: opens every screen at phone sizes and reports layout violations.
// Usage: npm run phone-check -- [--lang en|zh-Hant|all] [--views phone|desktop] [--screens home,map,...] [--view a52s-large] [--base URL] [--dump file.json] [--compare before.json] [--shots dir]
// Needs the dev server (npm run dev) and a local Chrome.
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { BOSSES } from '../src/data/bosses.js';
import { HEROES } from '../src/data/heroes.js';
import { playableChapters } from '../src/data/chapters.js';
import { t, setLang, LANGS } from '../src/i18n/index.js';
import {
  PHONE_VIEWS, DESKTOP_VIEWS, SCREENS, SMALL_TEXT_SELECTORS, NAME_SELECTORS,
  TOUCH_SELECTORS, UNCOVERED_SELECTORS, OVERLAP_PAIRS, FIT_RULES, findViolations, longestNameParty, diffRects,
} from './phone-check-rules.mjs';

const SLOT = 3;
const SLOT_KEY = `vpbr.save.${SLOT}`;
const SETTLE_MS = 1500;
const PLAGUE_BOSS_ID = 'plague-matron';
const BATTLE_SETTLE_MS = 3000;
const BATTLE_LATE_MS = 9000;
const COMBO_PARTY = ['glacier-paladin', 'thunder-valkyrie', 'star-mage', 'frost-queen', 'starlight-bard'];
const THREE_COMBO_PARTY = ['shield-knight', 'shadow-blade', 'dawn-priest', 'storm-duelist', 'moon-mystic']; // the longest English combo names
const FOUR_COMBO_PARTY = ['shield-knight', 'dawn-priest', 'moon-mystic', 'seraph-healer', 'tide-warden']; // the most a party can have
const PHONE_DPR = 2.625;
const PARALLEL_VIEWS = 3;
// Worst-case floating battle text, written into the HUD right before measuring (the render loop owns it otherwise).
// Built from the active language's catalog: the longest boss cast hint, the longest ability name, and the coach
// prompt for the longest hero + skill pair. English is the default and the widest, so it is the main run.
const longest = (items) => [...items].sort((a, b) => [...b].length - [...a].length)[0];
function forcedPrompts() {
  const abilities = BOSSES.flatMap((b) => b.abilities);
  const pairs = HEROES.flatMap((h) => h.skills.map((s) => ({ hero: h.name, skill: s.name })));
  return {
    castName: longest(abilities.map((a) => a.name)),
    castBadge: longest([t('battle.canInterrupt'), t('battle.cannotInterrupt')]),
    castHint: longest(abilities.map((a) => a.hint)),
    castSecs: t('battle.secs', { n: '2.8' }),
    castPills: [['skb-interrupt', t('battle.badge.interrupt')], ['skb-aoe', t('battle.badge.aoe')]],
    coach: longest(pairs.map((p) => t('coach.press', p))),
    valorLabel: longest([t('battle.valor.confirm'), t('battle.valor.waiting'), t('battle.valor.strike')]),
  };
}
// A fight that switched formation at the transform: what each segment did.
const FORMATION_SEGMENTS = [
  { formationId: 'iron-wall', from: 0, to: 60, damageBlocked: 4200, attacksLost: 12 },
  { formationId: 'assault', from: 60, to: 120, damageBonus: 5300, healingLost: 900 },
];
// Moving parts that change between runs; left out of desktop rect snapshots.
const DESKTOP_IGNORE = ['.unit', '.fx-layer', '.bar-fill', '.bar-text', '.cast-box', '.coach-text', '.banner-box', '.overlay-host', 'canvas'];

function parseArgs(argv) {
  const opts = { lang: 'all', views: 'phone', base: 'http://127.0.0.1:5173/', dump: null, compare: null, shots: null, screens: null, view: null };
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
    // The lobby with the shield knight (first slot, has a variant) opened: its tip and the two-button picker, host side.
    { screen: 'coop', label: 'coop-variant', mount: { screen: 'coop', fakeLobby: true, variantHero: 'shield-knight' }, click: '.coop-hero-slot' },
  ];
  for (const c of playableChapters()) states.push({ screen: 'map', label: `map-ch${c.id}`, mount: { screen: 'map', params: { chapter: c.id } } });
  for (const b of BOSSES) states.push({ screen: 'info', label: `info-${b.id}`, mount: { screen: 'bossInfo', params: { bossId: b.id } } });
  for (const b of BOSSES) states.push({ screen: 'info', label: `info-hard-${b.id}`, mount: { screen: 'bossInfo', params: { bossId: b.id, difficulty: 'hard' } } });
  states.push({ screen: 'party', mount: { screen: 'party', params: { bossId: lastBoss.id } } });
  states.push({ screen: 'party', label: 'party-hard', mount: { screen: 'party', params: { bossId: lastBoss.id, difficulty: 'hard' } } });
  // The variant picker: the first roster card is the shield knight, which has a variant, so its tip shows the two buttons.
  states.push({ screen: 'party', label: 'party-variant', mount: { screen: 'party', params: { bossId: lastBoss.id } }, click: '.roster-card' });
  states.push({ screen: 'battle', mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: party } }, settle: BATTLE_SETTLE_MS });
  // Later in the fight the combo button is up: star-mage + frost-queen are a combo pair.
  states.push({ screen: 'battle', label: 'battle-combo', mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: COMBO_PARTY } }, settle: BATTLE_LATE_MS });
  // Phone only: three combo buttons (only 2 of the 20,349 parties have more) with the cast bar and the Skill Hints prompt up.
  states.push({ screen: 'battle', label: 'battle-three-combos', phoneOnly: true, forcePrompts: true, forceTags: true, mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: THREE_COMBO_PARTY } }, settle: BATTLE_SETTLE_MS });
  // Phone only: four combo buttons beside the co-op pings. Without a cast: the third and fourth sit under the cast bar's box.
  states.push({ screen: 'battle', label: 'battle-coop-four', phoneOnly: true, forceCoop: true, forceTags: true, mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: FOUR_COMBO_PARTY } }, settle: BATTLE_SETTLE_MS });
  // Phone only: the co-op extras forced on, the owner tag over each skill pair and the quick-ping row.
  states.push({ screen: 'battle', label: 'battle-coop', phoneOnly: true, forceCoop: true, forcePrompts: true, forceTags: true, mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: COMBO_PARTY } }, settle: BATTLE_SETTLE_MS });
  // Phone only: the boss cast bar and the Skill Hints prompt, both forced on with their longest texts.
  states.push({ screen: 'battle', label: 'battle-prompts', phoneOnly: true, forcePrompts: true, mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: party, formationId: 'iron-wall' } }, settle: BATTLE_SETTLE_MS });
  // Phone only: a Hard battle with Valor Strike unlocked; the button is forced to its longest label (the partner's confirm call).
  states.push({ screen: 'battle', label: 'battle-valor', phoneOnly: true, forcePrompts: true, mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: party, difficulty: 'hard' } }, settle: BATTLE_SETTLE_MS });
  // Phone only: the minion mark on a hero card (forced on), and the Valor HUD empty, ready and used.
  states.push({ screen: 'battle', label: 'battle-minion-mark', phoneOnly: true, forceMinionMark: true, mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: party, difficulty: 'hard' } }, settle: BATTLE_SETTLE_MS });
  // Phone only: the 7-3 plague on two hero cards (ring forced on) and the next-to-catch-it tag on a third.
  states.push({ screen: 'battle', label: 'battle-plague', phoneOnly: true, forcePlague: true, mount: { screen: 'battle', params: { bossId: PLAGUE_BOSS_ID, partyIds: party } }, settle: BATTLE_SETTLE_MS });
  for (const valorHud of ['empty', 'ready', 'used']) {
    states.push({ screen: 'battle', label: `battle-valor-${valorHud}`, phoneOnly: true, valorHud, mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: party, difficulty: 'hard' } }, settle: BATTLE_SETTLE_MS });
  }
  // Phone only: the phase-2 formation prompt opened over a running battle with all four formations on offer.
  states.push({ screen: 'battle', label: 'battle-formation-prompt', phoneOnly: true, formationPrompt: true, mount: { screen: 'battle', params: { bossId: lastBoss.id, partyIds: party } }, settle: BATTLE_SETTLE_MS });
  states.push({ screen: 'result', mount: { screen: 'result', losingBattle: { bossId: lastBoss.id, partyIds: party } } });
  // Result with the formation report: a two-segment loss (title and advice must stay clear of the buttons) and a first clear with a new formation.
  states.push({ screen: 'result', label: 'result-formation-loss', mount: { screen: 'result', losingBattle: { bossId: lastBoss.id, partyIds: party, formation: FORMATION_SEGMENTS } } });
  states.push({ screen: 'result', label: 'result-formation-win', mount: { screen: 'result', losingBattle: { bossId: lastBoss.id, partyIds: party, formation: FORMATION_SEGMENTS, win: true } } });
  // The first 7-1 clear: the Valor Strike unlock line and the valor damage line under the rewards.
  states.push({ screen: 'result', label: 'result-valor-win', mount: { screen: 'result', losingBattle: { bossId: lastBoss.id, partyIds: party, win: true, valorUnlock: true } } });
  return states.map((s) => ({ label: s.screen, settle: SETTLE_MS, ...s }));
}

async function seedSlot(page, party) {
  await page.evaluate(async ({ key, party }) => {
    const { createNewSave } = await import('./src/save/schema.js');
    const save = createNewSave(Date.now());
    for (const id of Object.keys(save.heroes)) save.heroes[id].unlocked = true;
    for (const id of Object.keys(save.bosses)) save.bosses[id] = { cleared: true, stars: [true, true, false], lossStreak: 0, attempts: 1, hard: { cleared: true, stars: [true, false, false], attempts: 1 } };
    save.features = { ...save.features, valorStrike: true, skillVariants: true };
    save.unlockedFormations = ['iron-wall', 'assault', 'renewal'];
    save.teamLevel = 20;
    save.lastParty = party;
    localStorage.setItem(key, JSON.stringify(save));
  }, { key: SLOT_KEY, party });
}

// Runs in the page: replaces #app with a fresh app bound to slot 3, optionally with a fake 5-player co-op lobby.
async function mountInPage({ slot, screen, params, fakeLobby, variantHero, losingBattle }) {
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
    const names = ['HostHeroMing', 'Sir Longname III', 'MoonlitArcher', '勇者小明', 'WWWWWWWWWWWW'];
    const colors = ['#ffb23e', '#5fd48a', '#6fb7ff', '#ff6b6b', '#c084fc'];
    const players = names.map((name, i) => ({ id: `p${i}`, name, color: colors[i], isHost: i === 0 }));
    const partyIds = variantHero ? [variantHero, ...save.lastParty.filter((id) => id !== variantHero)].slice(0, save.lastParty.length) : save.lastParty;
    const assignments = Object.fromEntries(partyIds.map((id, i) => [id, `p${i}`]));
    const room = { code: 'VP7K3', hostId: 'p0', players, bossId: bosses[bosses.length - 1].id, partyIds, assignments, status: 'lobby', hostTeamLevel: save.teamLevel, difficulty: 'hard' };
    const state = { role: 'host', status: 'connected', errorText: '', myId: 'p0', myName: names[0], isHost: true, isGuest: false, active: true, room };
    coop = new Proxy({ getState: () => state, subscribe: () => noop }, { get: (t, k) => (k in t ? t[k] : noop) });
  }
  const app = createApp(root, coop ? { storage: createStorage(), coop } : { storage: createStorage() });
  if (screen === 'menu') { app.navigate('menu'); return; }
  app.openSlot(slot, 'menu');
  if (!losingBattle) { app.navigate(screen, params ?? {}); return; }
  const [{ createBattle }, { step }, { TICK }, { summarize }, { buildBattleConfig }, { evaluateStars }, { applyBattleResult }, { getFailureAdvice, battleDefsFor }, { BOSS_BY_ID }] = await Promise.all([
    import('./src/engine/state.js'), import('./src/engine/step.js'), import('./src/engine/constants.js'),
    import('./src/engine/result.js'), import('./src/game/party.js'), import('./src/game/stars.js'),
    import('./src/game/progression.js'), import('./src/game/advice.js'), import('./src/data/bosses.js'), import('./src/data/heroes.js'),
  ]);
  const boss = BOSS_BY_ID[losingBattle.bossId];
  const save = { ...app.state.save, teamLevel: 1 };
  let st = createBattle(buildBattleConfig({ save, bossId: boss.id, partyIds: losingBattle.partyIds, inspireStacks: 0, seed: 7 }));
  while (st.outcome === null && st.time < 600) st = step(st, TICK, []).state;
  const won = Boolean(losingBattle.win);
  const valorUnlock = Boolean(losingBattle.valorUnlock);
  const valorLog = { valorStrike: { time: 60, damage: 15360, shieldAbsorbed: 0 } };
  const result = { ...summarize(st), outcome: won ? 'win' : 'lose', ...(valorUnlock ? { log: { ...st.log, ...valorLog } } : {}), ...(losingBattle.formation ? { formation: losingBattle.formation } : {}) };
  const stars = evaluateStars(result, boss);
  const applied = applyBattleResult(app.state.save, boss, result, stars, Date.now()).summary;
  const summary = won ? { ...applied, firstClear: true, levelsGained: 1, skillPointsGained: 1, unlocks: { formations: ['renewal'] }, firstFormationUnlock: true, ...(valorUnlock ? { unlockedFeatures: ['valorStrike'] } : {}) } : applied;
  const advice = getFailureAdvice(result, boss, battleDefsFor(st, result.partyIds));
  app.navigate('result', { bossId: boss.id, result, stars, summary, advice, coopMode: null });
}

// Runs in the page: the same card battle.js opens when the boss transforms, with every formation on offer.
async function openFormationPrompt() {
  const { showFormationPrompt } = await import('./src/ui/battle/formation-prompt.js');
  const { FORMATIONS } = await import('./src/data/formations.js');
  showFormationPrompt(document.querySelector('.battle-screen'), { options: FORMATIONS, currentId: FORMATIONS[0].id, onPick: () => {} });
}

// Runs in the page: layout measurements for findViolations.
function measureInPage({ smallSel, nameSel, primarySel, touchSel, uncoveredSel, overlapPairs, fitRules, forced, screen }) {
  const d = document.scrollingElement;
  if (forced) {
    const box = document.querySelector('.cast-box');
    box.classList.remove('is-off');
    box.querySelector('.cast-name').textContent = forced.castName;
    box.querySelector('.cast-badge').textContent = forced.castBadge;
    box.querySelector('.cast-hint').textContent = forced.castHint;
    box.querySelector('.cast-secs').textContent = forced.castSecs;
    const acts = box.querySelector('.cast-actions');
    acts.replaceChildren(Object.assign(document.createElement('span'), { className: 'cast-act-label', textContent: '快按' }),
      ...forced.castPills.map(([cls, text]) => Object.assign(document.createElement('span'), { className: `cast-act-pill ${cls}`, textContent: text })));
    const coach = document.querySelector('.coach-text');
    coach.classList.remove('is-off');
    coach.textContent = forced.coach;
    const valorBtn = document.querySelector('.valor-btn');
    if (valorBtn) {
      valorBtn.disabled = false;
      valorBtn.textContent = forced.valorLabel;
    }
  }
  // #app hides overflow on phones, so clipped content shows up as #app scroll size, not page scroll size.
  const app = document.getElementById('app');
  // On-screen px per layout px: below 1 when the interface is shrunk to fit a very short screen.
  const fit = Number(getComputedStyle(document.documentElement).getPropertyValue('--fit')) || 1;
  const tenth = (px) => Math.round(px * 10) / 10; // dividing by --fit leaves 43.99 for 44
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
  const touch = [...document.querySelectorAll(touchSel)].filter(visible).map((el) => {
    const r = el.getBoundingClientRect();
    return { selector: `${sel(el)} "${el.textContent.replace(/\s+/g, ' ').trim().slice(0, 8)}"`, w: tenth(r.width / fit), h: tenth(r.height / fit) };
  });
  const cross = (a, b) => ({
    w: Math.min(a.right, b.right) - Math.max(a.left, b.left),
    h: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
  });
  // Blocks that are painted solid over the arena; floating text must stay clear of them.
  const blockers = [...document.querySelectorAll('.b-top, .b-skills, .hero-card, .combo-btn')].filter(visible);
  const covered = [...document.querySelectorAll(uncoveredSel)].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none';
  }).flatMap((el) => {
    const r = el.getBoundingClientRect();
    const hit = blockers.find((b) => !b.contains(el) && !el.contains(b) && Math.min(cross(r, b.getBoundingClientRect()).w, cross(r, b.getBoundingClientRect()).h) > 1);
    return hit ? [{ selector: sel(el), by: sel(hit) }] : [];
  });
  // Visible box of the container: its rect cut to the viewport, and above a sticky bar that would cover the content.
  const fits = fitRules.flatMap((rule) => {
    const el = [...document.querySelectorAll(rule.inner)].find(visible);
    const outer = el && el.closest(rule.outer);
    if (!el || !outer) return !rule.required ? [] : [{ inner: rule.inner, outer: rule.outer, rect: { top: -1e4, bottom: -1e4 }, box: { top: 0, bottom: 0 } }];
    const o = outer.getBoundingClientRect();
    const bar = rule.avoid ? outer.querySelector(rule.avoid) : null;
    const rect = el.getBoundingClientRect();
    const barTop = bar ? bar.getBoundingClientRect().top : Infinity;
    return [{ inner: rule.inner, outer: rule.outer, rect: { top: rect.top, bottom: rect.bottom }, box: { top: Math.max(o.top, 0), bottom: Math.min(o.bottom, innerHeight, barTop) } }];
  });
  const overlaps = overlapPairs.flatMap(([a, b]) => {
    const ea = [...document.querySelectorAll(a)].find((el) => visible(el));
    const eb = ea && (ea.closest('.cast-box, .banner-box')?.querySelector(b) ?? document.querySelector(b));
    if (!ea || !eb || !visible(eb)) return [];
    // Text can spill out of its own box (nowrap), so measure the text itself, not the element.
    const inkRect = (el) => {
      if (!el.firstElementChild && el.textContent.trim()) {
        const range = document.createRange();
        range.selectNodeContents(el);
        return range.getBoundingClientRect();
      }
      return el.getBoundingClientRect();
    };
    const c = cross(inkRect(ea), inkRect(eb));
    return c.w > 0 && c.h > 0 ? [{ a, b, px: Math.min(c.w, c.h) }] : [];
  });
  return { screen, fits, page: { scrollWidth: Math.floor(Math.max(d.scrollWidth, app.scrollWidth * fit)), scrollHeight: Math.floor(Math.max(d.scrollHeight, app.scrollHeight * fit)), vw: innerWidth, vh: innerHeight }, wideElements, texts, names, primaries, touch, covered, overlaps };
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
  if (state.formationPrompt) await page.evaluate(openFormationPrompt);
  if (state.forceMinionMark) await page.evaluate(() => document.querySelectorAll('.minion-mark').forEach((el) => el.classList.remove('is-off')));
  if (state.forcePlague) {
    await page.evaluate(() => {
      document.querySelectorAll('.plague-ring').forEach((el, i) => i < 2 && el.classList.remove('is-off'));
      document.querySelectorAll('.plague-next').forEach((el, i) => i === 2 && el.classList.remove('is-off'));
    });
  }
  if (state.forceCoop) await page.evaluate(forceCoopHud);
  if (state.forceTags) await page.evaluate(forceCardTags);
  if (state.valorHud) await page.evaluate(forceValorHud, state.valorHud);
}

// Runs in the page: what a guest sees in a co-op battle (the render loop only rewrites these when the co-op state changes).
async function forceCoopHud() {
  const { makePingButton } = await import('./src/ui/battle/render.js');
  const { t } = await import('./src/i18n/index.js');
  document.querySelectorAll('.skill-owner-tag').forEach((el, i) => { el.textContent = i ? t('battle.ownerPlayer', { name: 'WWWWWWWWWWWW' }) : t('battle.ownerYou'); });
  const bar = document.querySelector('.coop-ping-bar');
  bar.classList.remove('is-off');
  const pings = ['interrupt', 'shield', 'heal', 'focus', 'nice'];
  bar.replaceChildren(...pings.map((id) => makePingButton(id)));
}

// Runs in the page: a status tag on every hero card (which makes the row taller) and the "Targeted" mark on the outer two.
async function forceCardTags() {
  const cards = [...document.querySelectorAll('.hero-card')];
  for (const card of cards) {
    const row = card.querySelector('.status-row');
    if (!row.children.length) row.append(Object.assign(document.createElement('span'), { className: 'status-chip st-haste', textContent: 'Haste' }));
  }
  for (const card of [document.querySelector('.row-front .hero-card'), document.querySelector('.row-back .hero-card:last-child')]) {
    const mark = card.querySelector('.target-mark');
    mark.classList.remove('is-off');
    mark.style.visibility = 'visible'; // the render loop may put is-off back
  }
  await new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
}

// Runs in the page: puts the Valor HUD into one of its three looks (the render loop only rewrites it when the real state changes).
async function forceValorHud(mode) {
  const { t } = await import('./src/i18n/index.js');
  const hud = document.querySelector('.valor-hud');
  const btn = hud.querySelector('.valor-btn');
  const looks = {
    empty: { hud: 'valor-hud', fill: '0%', btn: 'btn valor-btn', text: t('battle.valor.strike'), disabled: true },
    ready: { hud: 'valor-hud', fill: '100%', btn: 'btn valor-btn is-ready', text: t('battle.valor.strike'), disabled: false },
    used: { hud: 'valor-hud is-used', fill: '100%', btn: 'btn valor-btn', text: t('battle.valor.used'), disabled: true },
  };
  const look = looks[mode];
  hud.className = look.hud;
  hud.querySelector('.valor-fill').style.width = look.fill;
  btn.className = look.btn;
  btn.textContent = look.text;
  btn.disabled = look.disabled;
}

async function runView(browser, view, opts, mobile, lang) {
  setLang(lang); // fixtures (longest names, forced prompts) come from this language's catalog
  const context = await browser.newContext({
    locale: lang === 'en' ? 'en-US' : 'zh-TW',
    viewport: { width: view.width, height: view.height },
    ...(mobile ? { isMobile: true, hasTouch: true, deviceScaleFactor: PHONE_DPR } : {}),
  });
  await context.addInitScript((l) => { localStorage.setItem('vpbr.lang', l); }, lang);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(opts.base);
  await seedSlot(page, longestNameParty(HEROES));
  const violations = [];
  const rects = {};
  const only = opts.screens ? opts.screens.split(',') : null;
  for (const state of screenStates().filter((s) => (!only || only.includes(s.screen) || only.includes(s.label)) && (mobile || !s.phoneOnly))) {
    await openState(page, opts.base, state);
    if (opts.shots) await page.screenshot({ path: join(opts.shots, `${view.name}-${state.label}.png`) });
    if (mobile) {
      const spec = SCREENS.find((s) => s.id === state.screen);
      const m = await page.evaluate(measureInPage, {
        smallSel: SMALL_TEXT_SELECTORS.join(','), nameSel: NAME_SELECTORS.join(','), primarySel: spec.primary, screen: state.label,
        touchSel: TOUCH_SELECTORS.join(','), uncoveredSel: UNCOVERED_SELECTORS.join(','), overlapPairs: OVERLAP_PAIRS, fitRules: FIT_RULES.filter((r) => r.screen === state.screen),
        forced: state.forcePrompts ? forcedPrompts() : null,
      });
      violations.push(...findViolations(m, view));
      // The forced prompts are only in the DOM after measuring; shoot again so the picture shows them.
      if (opts.shots && state.forcePrompts) await page.screenshot({ path: join(opts.shots, `${view.name}-${state.label}.png`) });
    } else {
      rects[state.label] = await page.evaluate(rectsInPage, DESKTOP_IGNORE);
    }
  }
  await page.evaluate((key) => localStorage.removeItem(key), SLOT_KEY);
  await context.close();
  return { violations, rects, errors };
}

// The phone run covers every language by default; the desktop rect snapshots stay in Chinese unless asked otherwise.
const langsToRun = (opts) => (opts.lang === 'all' ? LANGS : [opts.lang]);
const desktopLang = (opts) => (opts.lang === 'all' ? 'zh-Hant' : opts.lang);

function printViolations(view, violations) {
  const tag = view.required ? 'FAIL' : 'WARN';
  const hScroll = violations.filter((v) => v.kind === 'h-scroll');
  const rest = violations.filter((v) => v.kind !== 'h-scroll');
  for (const v of [...hScroll, ...rest]) process.stdout.write(`${tag} ${view.name} ${v.screen} ${v.kind}: ${v.detail}\n`);
  process.stdout.write(`${view.name}: ${violations.length} violation(s)\n`);
}

// Runs fn over the items, at most `limit` at a time; results keep the items' order.
async function mapLimited(items, limit, fn) {
  const results = [];
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next;
      next += 1;
      results[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: limit }, worker));
  return results;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.view && !PHONE_VIEWS.some((v) => v.name === opts.view)) throw new Error(`unknown --view: ${opts.view}`);
  if (opts.shots) await mkdir(opts.shots, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  let failed = false;
  try {
    if (opts.views === 'desktop') {
      const snapshot = {};
      for (const view of DESKTOP_VIEWS) {
        const { rects, errors } = await runView(browser, view, opts, false, desktopLang(opts));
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
      for (const lang of langsToRun(opts)) {
        const views = PHONE_VIEWS.filter((v) => !opts.view || v.name === opts.view).map((v) => ({ ...v, name: `${v.name}-${lang}` }));
        const results = await mapLimited(views, PARALLEL_VIEWS, (view) => runView(browser, view, opts, true, lang));
        for (const [i, view] of views.entries()) {
          const { violations, errors } = results[i];
          printViolations(view, violations);
          if (errors.length) process.stdout.write(`ERRORS ${view.name}: ${errors.join(' | ')}\n`);
          if (view.required && (violations.length || errors.length)) failed = true;
        }
      }
    }
  } finally {
    await browser.close();
  }
  process.exitCode = failed ? 1 : 0;
}

await main();
