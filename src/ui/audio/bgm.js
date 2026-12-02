// Lightweight procedural Web Audio battle BGM pulse (syncs with pause, volume, and boss urgency).
// Uses existing audio.play() synthesizer voices so zero external audio files are needed.

const CH1_BASS = [1, 1, 1.189, 1.189, 1.335, 1.335, 1.122, 1.189];
const CH1_ARP = [1, 1.189, 1.498, 1.782, 1.498, 1.189, 1.335, 1.498];

const CH2_BASS = [1, 1, 1.059, 1.189, 1.335, 1.498, 1.335, 1.059];
const CH2_ARP = [1, 1.059, 1.498, 1.587, 1.498, 1.189, 1.059, 1.498];

export function createBattleBgm({ audio, chapter = 1 }) {
  const bassSeq = chapter >= 2 ? CH2_BASS : CH1_BASS;
  const arpSeq = chapter >= 2 ? CH2_ARP : CH1_ARP;
  let timer = null;
  let step = 0;
  let intense = false;
  let paused = false;
  let disposed = false;

  function scheduleNext() {
    if (disposed || paused) return;
    const ms = intense ? 210 : 255;
    timer = setTimeout(() => {
      timer = null;
      if (disposed || paused) return;
      const i = step % 8;
      if (i % 2 === 0) audio.play('bgmKick', { rate: intense ? 1.08 : 1 });
      if (i % 2 === 0 || intense) audio.play('bgmBass', { rate: bassSeq[i] });
      audio.play('bgmArp', { rate: arpSeq[i] * (step % 16 >= 8 ? 1.122 : 1) });
      step += 1;
      scheduleNext();
    }, ms);
  }

  return {
    start() {
      if (disposed || timer !== null) return;
      paused = false;
      scheduleNext();
    },
    setPaused(next) {
      const p = Boolean(next);
      if (p === paused) return;
      paused = p;
      if (paused && timer !== null) {
        clearTimeout(timer);
        timer = null;
      } else if (!paused && !disposed) {
        scheduleNext();
      }
    },
    setIntense(next) {
      intense = Boolean(next);
    },
    dispose() {
      disposed = true;
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
  };
}
