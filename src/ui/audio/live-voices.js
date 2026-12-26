// 記錄正在響(或已排程)的音源,依結束時間計數,供同時發聲上限與停止使用。
// kind:'sfx' 音效、'big' 大招等大動作(自己的上限)、'music' 短音樂音、'sustained' 持續音(不計入上限)。

export function createVoiceTracker() {
  const live = new Map();

  function prune(now) {
    for (const [source, info] of live) if (info.end <= now) live.delete(source);
  }

  return {
    add(sources, end, kind) {
      for (const source of sources) {
        live.set(source, { end, kind });
        source.onended = () => live.delete(source);
      }
    },
    count(kind, now) {
      prune(now);
      let n = 0;
      for (const info of live.values()) if (info.kind === kind) n += 1;
      return n;
    },
    stop(kinds) {
      for (const [source, info] of live) {
        if (!kinds.includes(info.kind)) continue;
        try {
          source.stop();
        } catch {
          // 已經停下來的來源再 stop 會丟例外,忽略
        }
        live.delete(source);
      }
    },
  };
}
