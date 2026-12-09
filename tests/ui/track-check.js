// 曲目資料檢查:供 music-tracks.test.js 與 appearance.test.js 共用。
import { INSTRUMENTS } from '../../src/ui/audio/instruments.js';

const inRange = (v, lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

function eventErrors(ev, where) {
  const errors = [];
  if (!Number.isInteger(ev.step) || ev.step < 0 || ev.step > 15) errors.push(`${where} step ${ev.step}`);
  if (!inRange(ev.len, 1e-6, Infinity)) errors.push(`${where} len ${ev.len}`);
  const semis = [].concat(ev.semi);
  if (semis.length === 0 || !semis.every((s) => inRange(s, -36, 36))) errors.push(`${where} semi ${ev.semi}`);
  if (ev.vel !== undefined && !inRange(ev.vel, 0, 1)) errors.push(`${where} vel ${ev.vel}`);
  return errors;
}

export function trackErrors(track) {
  const errors = [];
  if (!inRange(track.bpm, 60, 160)) errors.push(`bpm ${track.bpm}`);
  if (!inRange(track.rootHz, 20, 2000)) errors.push(`rootHz ${track.rootHz}`);
  for (const [name, layer] of Object.entries(track.layers)) {
    if (!INSTRUMENTS[layer.instrument]) errors.push(`layer ${name} instrument ${layer.instrument}`);
    if (!inRange(layer.gain, 0, 1)) errors.push(`layer ${name} gain ${layer.gain}`);
    if (!['base', 'intense'].includes(layer.tier)) errors.push(`layer ${name} tier ${layer.tier}`);
  }
  track.bars.forEach((bar, i) => {
    for (const [name, events] of Object.entries(bar)) {
      if (!track.layers[name]) errors.push(`bar ${i} unknown layer ${name}`);
      for (const ev of events) errors.push(...eventErrors(ev, `bar ${i} ${name}`));
    }
  });
  return errors;
}

export const stepSec = (track) => 60 / track.bpm / 4;

// 回傳每個音符實際送進樂器的 (樂器, 頻率, 長度, 力度)
export function renderedNotes(track) {
  const out = [];
  track.bars.forEach((bar, barIndex) => {
    for (const [name, events] of Object.entries(bar)) {
      const layer = track.layers[name];
      for (const ev of events) {
        for (const semi of [].concat(ev.semi)) {
          out.push({
            instrument: layer.instrument,
            freq: track.rootHz * 2 ** (semi / 12),
            dur: ev.len * stepSec(track),
            vel: (ev.vel ?? 1) * layer.gain,
            end: (barIndex * 16 + ev.step + ev.len) * stepSec(track),
            tier: layer.tier,
          });
        }
      }
    }
  });
  return out;
}
