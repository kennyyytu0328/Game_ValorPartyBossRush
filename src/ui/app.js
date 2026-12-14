import { createNewSave } from '../save/schema.js';
import { saveLangPref, setLang, t } from '../i18n/index.js';
import { applyDocumentLang } from './document-lang.js';
import { createCoopSession } from '../net/coop.js';
import { SLOT_COUNT } from '../save/storage.js';
import { clear, h } from './dom.js';
import { SILENT_AUDIO } from './audio/engine.js';
import { SILENT_MUSIC } from './audio/music/director.js';
import * as menu from './screens/menu.js';
import * as settings from './screens/settings.js';
import * as map from './screens/map.js';
import * as bossInfo from './screens/boss-info.js';
import * as party from './screens/party.js';
import * as heroes from './screens/heroes.js';
import * as battle from './screens/battle.js';
import * as result from './screens/result.js';
import * as coopScreen from './screens/coop.js';

const TOAST_MS = 3000;

export const SCREENS = {
  menu,
  map,
  bossInfo,
  party,
  battle,
  result,
  heroes,
  settings,
  coop: coopScreen,
};

// 戰鬥與結果畫面自己決定音樂(戰鬥曲 / 勝負短曲),其他畫面都播主選單音樂
const OWN_MUSIC_SCREENS = ['battle', 'result'];
export const wantsMenuMusic = (screen) => !OWN_MUSIC_SCREENS.includes(screen);

const countStars = (stars = []) => stars.filter(Boolean).length;

export function slotSummary(loadResult) {
  if (loadResult.status === 'empty') return { kind: 'empty' };
  if (loadResult.status !== 'ok') return { kind: 'corrupt' };
  const records = Object.values(loadResult.save.bosses);
  return {
    kind: 'save',
    level: loadResult.save.teamLevel,
    clearedCount: records.filter((r) => r.cleared).length,
    starCount: records.reduce((sum, r) => sum + countStars(r.stars) + countStars(r.hard?.stars), 0),
  };
}

// 最近玩過的存檔(主選單的「繼續冒險」也用它)
export function findLatestSave(storage) {
  let latest = null;
  for (let n = 1; n <= SLOT_COUNT; n += 1) {
    const loaded = storage.loadSlot(n);
    const summary = slotSummary(loaded);
    if (summary.kind !== 'save') continue;
    const updatedAt = loaded.save?.updatedAt ?? 0;
    if (!latest || updatedAt >= latest.updatedAt) latest = { slot: n, summary, loaded, updatedAt };
  }
  return latest;
}

export function createApp(root, { storage, now = Date.now, audio = SILENT_AUDIO, music = SILENT_MUSIC, coop = createCoopSession() }) {
  const host = h('div', { class: 'screen-host' });
  const overlays = h('div', { class: 'overlay-host' });
  root.append(host, overlays);

  const state = { screen: null, params: {}, slot: null, save: null };

  // 標題畫面還沒開檔:先套用最近存檔的音量,把聲音關掉的玩家在標題畫面也保持安靜
  const latestSettings = findLatestSave(storage)?.loaded.save.settings;
  if (latestSettings) {
    audio.setVolume(latestSettings.sound);
    music.setLevel(latestSettings.music);
  }
  let dispose = null;

  function canOpenWithoutSave(screen, params) {
    if (screen === 'menu' || screen === 'coop') return true;
    if ((screen === 'battle' || screen === 'result') && params?.coopMode) return true;
    return false;
  }

  function navigate(screen, params = {}) {
    const target = SCREENS[screen] && (canOpenWithoutSave(screen, params) || state.save) ? screen : 'menu';
    if (dispose) dispose();
    dispose = null;
    clear(host);
    state.screen = target;
    state.params = params;
    if (wantsMenuMusic(target)) music.enterMenu();
    const view = SCREENS[target].render(app, params);
    dispose = view.dispose ?? null;
    host.append(view.el);
  }

  function enter(n, save, screen) {
    state.slot = n;
    state.save = save;
    audio.setVolume(save.settings.sound);
    music.setLevel(save.settings.music);
    navigate(screen);
  }

  function openSlot(n, screen = 'map') {
    const loaded = storage.loadSlot(n);
    if (loaded.status !== 'ok') return false;
    enter(n, loaded.save, screen);
    return true;
  }

  function newGame(n) {
    const save = createNewSave(now());
    if (!storage.saveSlot(n, save).ok) toast(t('app.saveFail'));
    enter(n, save, 'map');
  }

  function closeSlot() {
    state.slot = null;
    state.save = null;
    navigate('menu');
  }

  function updateSave(updater) {
    if (state.slot === null) return false;
    state.save = { ...updater(state.save), updatedAt: now() };
    audio.setVolume(state.save.settings.sound);
    music.setLevel(state.save.settings.music);
    if (storage.saveSlot(state.slot, state.save).ok) return true;
    toast(t('app.saveFail'));
    return false;
  }

  let currentToast = null;
  let toastTimer = null;

  function toast(text) {
    if (currentToast) currentToast.remove();
    clearTimeout(toastTimer);
    const cls = state.screen === 'battle' ? 'toast toast-top' : 'toast';
    const el = h('div', { class: cls, text, attrs: { role: 'status' } });
    currentToast = el;
    overlays.append(el);
    toastTimer = setTimeout(() => {
      el.remove();
      if (currentToast === el) currentToast = null;
    }, TOAST_MS);
  }

  let openDialog = null;

  // 同時只開一個確認視窗;開啟時焦點移到「取消」,背後的按鈕再按 Enter / 空白鍵不會又疊一個,
  // 誤按 Enter 也只是取消。關閉後焦點回到原本的按鈕(還在畫面上的話)
  function confirm(text, onYes) {
    if (openDialog) return;
    const opener = document.activeElement;
    const close = () => {
      backdrop.remove();
      openDialog = null;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
    const cancel = h('button', { class: 'btn', text: t('app.cancel'), onClick: close });
    const dialog = h('div', { class: 'dialog', attrs: { role: 'dialog', 'aria-modal': 'true' } },
      h('p', { class: 'dialog-text', text }),
      h('div', { class: 'dialog-actions' },
        cancel,
        h('button', { class: 'btn btn-danger', text: t('app.confirmYes'), onClick: () => { close(); onYes(); } })));
    const backdrop = h('div', { class: 'backdrop' }, dialog);
    openDialog = backdrop;
    overlays.append(backdrop);
    cancel.focus();
  }

  // Switching is off during a fight; elsewhere the screen re-renders in the new language.
  function setLanguage(lang) {
    if (state.screen === 'battle') return;
    if (!setLang(lang)) return;
    saveLangPref(lang);
    applyDocumentLang();
    if (state.screen) navigate(state.screen, state.params);
  }

  const app = { state, storage, now, audio, music, coop, navigate, openSlot, newGame, closeSlot, updateSave, toast, confirm, setLanguage };
  return app;
}
