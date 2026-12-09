// Lightweight procedural Web Audio battle BGM pulse (syncs with pause, volume, and boss urgency).
// Uses existing audio.play() synthesizer voices so zero external audio files are needed.

const CH1_BASS = [1, 1, 1.189, 1.189, 1.335, 1.335, 1.122, 1.189];
const CH1_ARP = [1, 1.189, 1.498, 1.782, 1.498, 1.189, 1.335, 1.498];

const CH2_BASS = [1, 1, 1.059, 1.189, 1.335, 1.498, 1.335, 1.059];
const CH2_ARP = [1, 1.059, 1.498, 1.587, 1.498, 1.189, 1.059, 1.498];

// Chapter 3 Frost Tundra: crystalline high-register minor arpeggio & driving winter bass
const CH3_BASS = [1, 1, 1.122, 1.189, 1.498, 1.335, 1.189, 1.122];
const CH3_ARP = [1.189, 1.498, 1.782, 2.0, 1.782, 1.498, 1.335, 1.498];

// Chapter 4 Void Abyss: tritone-tinged minor bass with a wide, eerie arpeggio
const CH4_BASS = [1, 1, 1.414, 1.335, 1.059, 1.059, 1.189, 1.414];
const CH4_ARP = [1, 1.414, 1.587, 2.0, 1.888, 1.587, 1.414, 1.189];

// Chapter 5 Sky Temple: a bright, rising major-pentatonic arpeggio over a steady, stately bass
const CH5_BASS = [1, 1, 1.335, 1.335, 1.498, 1.498, 1.335, 1.122];
const CH5_ARP = [1, 1.122, 1.335, 1.498, 1.682, 2.0, 1.682, 1.498];

export const CHAPTER_TRACKS = {
  1: { bass: CH1_BASS, arp: CH1_ARP },
  2: { bass: CH2_BASS, arp: CH2_ARP },
  3: { bass: CH3_BASS, arp: CH3_ARP },
  4: { bass: CH4_BASS, arp: CH4_ARP },
  5: { bass: CH5_BASS, arp: CH5_ARP },
};

export function createBattleBgm({ audio, chapter = 1 }) {
  const track = CHAPTER_TRACKS[chapter];
  if (!track) throw new Error(`missing bgm track: chapter ${chapter}`);
  const bassSeq = track.bass;
  const arpSeq = track.arp;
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
