// 音樂總監:整個 app 只有一個,換畫面時不會中斷。
// 它決定現在該播什麼(主選單 / 某章戰鬥 / 勝負短曲),負責交叉淡入淡出、暫停與音樂音量。

import { INSTRUMENTS } from '../instruments.js';

const CROSSFADE_SEC = 1;
const STINGER_FADE_OUT_SEC = 0.4;
const STINGER_FADE_IN_SEC = 0.05;
const MENU_RETURN_FADE_SEC = 2;
// 樂器在音符名義長度後還有 0.2–0.5 秒的尾音,短曲結束時讓它自然收掉
const STINGER_TAIL_SEC = 0.6;
const PAUSE_FADE_SEC = 0.15;
const RESUME_FADE_SEC = 0.3;
const DEFAULT_LEVEL = 2;
const DISPOSE_PAD_MS = 50;
const MS_PER_SEC = 1000;
const FALLBACK_CHAPTER = 1;

export const SILENT_MUSIC = {
  enterMenu() {},
  enterBattle() {},
  setIntense() {},
  setPaused() {},
  playStinger() {},
  setLevel() {},
  dispose() {},
};

const validLevel = (n) => Number.isInteger(n) && n >= 0 && n <= 3;

export function createMusicDirector({ audio, tracks, createSequencer, instruments = INSTRUMENTS, timers = globalThis }) {
  let level = DEFAULT_LEVEL;
  let want = null;
  let current = null;
  let paused = false;
  let intense = false;
  const fading = new Map();

  function release(slot) {
    slot.seq.stop();
    slot.loop?.stop(0);
    slot.channel.dispose();
  }

  function fadeOut(slot, sec) {
    if (!slot) return;
    slot.channel.fadeTo(0, sec);
    slot.loop?.stop(sec);
    const id = timers.setTimeout(() => {
      fading.delete(slot);
      release(slot);
    }, sec * MS_PER_SEC + DISPOSE_PAD_MS);
    fading.set(slot, id);
  }

  function killAll() {
    for (const [slot, id] of fading) {
      timers.clearTimeout(id);
      release(slot);
    }
    fading.clear();
    if (current) release(current);
    current = null;
  }

  function startSlot(key, track, fadeSec, { ambience, onEnd } = {}) {
    const channel = audio.createChannel();
    if (!channel) return null;
    const seq = createSequencer({ audio, instruments, timers });
    const slot = { key, channel, seq, loop: null };
    if (key.startsWith('battle')) seq.setIntense(intense);
    seq.play(track, channel, { onEnd: onEnd && (() => onEnd(slot)) });
    channel.fadeTo(1, fadeSec);
    if (ambience) slot.loop = audio.startLoop(ambience, channel);
    return slot;
  }

  function switchTo(next, outSec) {
    fadeOut(current, outSec);
    current = next;
  }

  function playMenu(fadeSec = CROSSFADE_SEC) {
    want = { kind: 'menu' };
    switchTo(startSlot('menu', tracks.menu, fadeSec), CROSSFADE_SEC);
  }

  function playBattle(chapter, fadeSec = CROSSFADE_SEC) {
    const track = tracks.battle[chapter] ?? tracks.battle[FALLBACK_CHAPTER];
    const ambience = tracks.ambiences[chapter] ?? tracks.ambiences[FALLBACK_CHAPTER];
    switchTo(startSlot(`battle:${chapter}`, track, fadeSec, { ambience }), CROSSFADE_SEC);
    if (paused && current) {
      current.seq.pause();
      current.channel.fadeTo(0, PAUSE_FADE_SEC);
    }
  }

  function onStingerEnd(slot) {
    if (current !== slot) return;
    fadeOut(slot, STINGER_TAIL_SEC);
    current = null;
    playMenu(MENU_RETURN_FADE_SEC);
  }

  function enterMenu() {
    if (want?.kind === 'stinger' && current) return;
    if (current?.key === 'menu') return;
    playMenu();
  }

  function enterBattle(chapter) {
    want = { kind: 'battle', chapter };
    if (current?.key === `battle:${chapter}`) {
      setPaused(false);
      setIntense(false);
      return;
    }
    paused = false;
    intense = false;
    playBattle(chapter);
  }

  function playStinger(outcome) {
    const track = tracks.stingers[outcome];
    if (!track) {
      enterMenu();
      return;
    }
    want = { kind: 'stinger' };
    const slot = startSlot(`stinger:${outcome}`, track, STINGER_FADE_IN_SEC, { onEnd: onStingerEnd });
    switchTo(slot, STINGER_FADE_OUT_SEC);
    if (!slot) playMenu();
  }

  function setPaused(next) {
    const p = Boolean(next);
    if (want?.kind !== 'battle' || p === paused) return;
    paused = p;
    if (!current) return;
    if (p) current.seq.pause();
    else current.seq.resume();
    current.channel.fadeTo(p ? 0 : 1, p ? PAUSE_FADE_SEC : RESUME_FADE_SEC);
  }

  function setIntense(next) {
    intense = Boolean(next);
    if (want?.kind === 'battle' && current) current.seq.setIntense(intense);
  }

  function restartWanted() {
    if (!want) return;
    if (want.kind === 'battle') playBattle(want.chapter);
    else playMenu();
  }

  function setLevel(next) {
    if (!validLevel(next)) return;
    const was = level;
    level = next;
    audio.setMusicVolume(next);
    if (next === 0) killAll();
    else if (was === 0 || !current) restartWanted();
  }

  function dispose() {
    killAll();
    want = null;
  }

  return { enterMenu, enterBattle, setIntense, setPaused, playStinger, setLevel, dispose };
}
