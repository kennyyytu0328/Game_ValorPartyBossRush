// 環境音:每層一個循環噪音源 → 濾波器 → 音量 → channel;一個很慢的 LFO 推動濾波器頻率,讓聲音有起伏。

const STOP_PAD_SEC = 0.01;

function startLayer(ctx, layer, out, buffer, at) {
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = layer.filter;
  filter.frequency.value = layer.cutoff;
  filter.Q.value = layer.q;
  const gain = ctx.createGain();
  gain.gain.value = layer.gain;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = layer.lfoHz;
  const depth = ctx.createGain();
  depth.gain.value = layer.cutoff * layer.lfoDepth;
  lfo.connect(depth);
  depth.connect(filter.frequency);
  src.start(at);
  lfo.start(at);
  return { gain, sources: [src, lfo] };
}

export function startAmbienceLoop(ctx, ambience, out, buffer) {
  const at = ctx.currentTime;
  const parts = ambience.layers.map((layer) => startLayer(ctx, layer, out, buffer, at));
  let stopped = false;
  return {
    stop(fadeSec = 0) {
      if (stopped) return;
      stopped = true;
      const now = ctx.currentTime;
      const end = now + Math.max(fadeSec, STOP_PAD_SEC);
      for (const { gain, sources } of parts) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, end);
        for (const source of sources) {
          try {
            source.stop(end);
          } catch {
            // 已停止的來源忽略
          }
        }
      }
    },
  };
}
