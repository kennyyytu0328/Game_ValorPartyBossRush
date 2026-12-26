// 預排式音序器:每 25 ms 醒來一次,把未來 0.25 秒內要響的音用音訊時鐘排好。
// 主執行緒忙的時候音樂不會卡;時鐘跳太遠(分頁回來)就從「現在」重新對齊,不補播。

const TICK_MS = 25;
// 手機上主執行緒偶爾卡 100–200 ms(載入特效、GC),預排 0.25 秒才不會掉音
const LOOKAHEAD_SEC = 0.25;
const START_DELAY_SEC = 0.05;
const STEPS_PER_BAR = 16;
const SECONDS_PER_MINUTE = 60;
const STEPS_PER_BEAT = 4;
const SEMITONES = 12;

function indexBars(track) {
  return track.bars.map((bar) => {
    const steps = Array.from({ length: STEPS_PER_BAR }, () => []);
    for (const [name, events] of Object.entries(bar)) {
      const layer = track.layers[name];
      for (const ev of events) steps[ev.step].push({ layer, ev });
    }
    return steps;
  });
}

export function createSequencer({ audio, instruments, timers = globalThis, random = Math.random }) {
  let state = null;
  let timer = null;
  let wantIntense = false;

  function clearTimer() {
    if (timer !== null) timers.clearInterval(timer);
    timer = null;
  }

  // 像真人演奏:短音晚幾毫秒、力度每次不一樣(track.humanize = { time: 秒, vel: 比例 },沒寫就完全照譜)
  function humanized(at, vel, sustained) {
    const { time = 0, vel: spread = 0 } = state.track.humanize ?? {};
    return { at: sustained ? at : at + random() * time, vel: vel * (1 - random() * spread) };
  }

  function scheduleNote({ layer, ev }, stepAt) {
    const instrument = instruments[layer.instrument];
    const dur = ev.len * state.stepSec;
    const { at, vel } = humanized(stepAt, (ev.vel ?? 1) * layer.gain, instrument.sustained);
    for (const semi of [].concat(ev.semi)) {
      const freq = state.track.rootHz * 2 ** (semi / SEMITONES);
      audio.schedule(instrument.voice(freq, dur, vel), { at, channel: state.channel, sustained: instrument.sustained });
    }
    state.lastEnd = Math.max(state.lastEnd, at + dur);
  }

  function scheduleStep() {
    if (state.step === 0) {
      state.barIntense = wantIntense;
      state.barStart = state.nextTime;
    }
    for (const note of state.bars[state.bar][state.step]) {
      if (note.layer.tier === 'intense' && !state.barIntense) continue;
      scheduleNote(note, state.nextTime);
    }
    state.nextTime += state.stepSec;
    state.step += 1;
    if (state.step < STEPS_PER_BAR) return;
    state.step = 0;
    state.bar += 1;
    if (state.bar < state.bars.length) return;
    if (state.track.loop) state.bar = 0;
    else state.ending = true;
  }

  function finish() {
    const { onEnd } = state;
    stop();
    onEnd?.();
  }

  // 恢復播放時:上一個小節的持續音(鋪底、合唱、低鳴)都響完了,才從小節開頭重來;
  // 還在響(暫停只淡出 channel)就接著播,免得同一個和弦疊兩次
  function rewindIfBarDone(now) {
    state.rewind = false;
    if (now >= state.barStart + STEPS_PER_BAR * state.stepSec) state.step = 0;
  }

  function tick() {
    if (!state) return;
    const now = audio.clock();
    if (now === null) {
      state.realign = true;
      return;
    }
    if (state.ending) {
      if (now >= state.lastEnd) finish();
      return;
    }
    if (state.rewind) rewindIfBarDone(now);
    if (state.realign || state.nextTime < now) {
      state.nextTime = now + START_DELAY_SEC;
      state.realign = false;
    }
    while (state && !state.ending && state.nextTime < now + LOOKAHEAD_SEC) scheduleStep();
  }

  function startTimer() {
    clearTimer();
    timer = timers.setInterval(tick, TICK_MS);
    tick();
  }

  function play(track, channel, { onEnd } = {}) {
    clearTimer();
    state = {
      track, channel, onEnd,
      bars: indexBars(track),
      stepSec: SECONDS_PER_MINUTE / track.bpm / STEPS_PER_BEAT,
      bar: 0, step: 0, nextTime: 0, lastEnd: 0,
      realign: true, ending: false, barIntense: false, paused: false, rewind: false, barStart: 0,
    };
    startTimer();
  }

  function stop() {
    clearTimer();
    state = null;
  }

  return {
    play,
    stop,
    setIntense(next) { wantIntense = Boolean(next); },
    pause() {
      if (!state || state.paused) return;
      state.paused = true;
      clearTimer();
    },
    resume() {
      if (!state || !state.paused) return;
      state.paused = false;
      state.rewind = true;
      state.realign = true;
      startTimer();
    },
    isPlaying: () => state !== null,
  };
}
