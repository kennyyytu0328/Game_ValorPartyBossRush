// 音樂 channel 與匯流排的送出效果。
// channel = 一組 GainNode(乾聲、殘響送出、回音送出),一起淡入淡出,所以淡出時殘響也跟著收。
// send pair = 某條匯流排送往共用殘響/回音的量,跟著那條匯流排的音量走。

const FLOOR_SEC = 0.001;

export function createSendPair(ctx, graph) {
  const reverbIn = ctx.createGain();
  const echoIn = ctx.createGain();
  reverbIn.connect(graph.reverbIn);
  echoIn.connect(graph.echoIn);
  return {
    inputs: { reverbIn, echoIn },
    setLevel(value) {
      reverbIn.gain.value = value;
      echoIn.gain.value = value;
    },
  };
}

export function createChannel(ctx, musicBus, sendInputs) {
  const out = ctx.createGain();
  const reverbIn = ctx.createGain();
  const echoIn = ctx.createGain();
  const nodes = [out, reverbIn, echoIn];
  for (const node of nodes) node.gain.value = 0;
  out.connect(musicBus);
  reverbIn.connect(sendInputs.reverbIn);
  echoIn.connect(sendInputs.echoIn);
  let disposed = false;
  return {
    outputs: { out, reverbIn, echoIn },
    fadeTo(value, sec, at = ctx.currentTime) {
      if (disposed) return;
      for (const node of nodes) {
        node.gain.cancelScheduledValues(at);
        node.gain.setValueAtTime(node.gain.value, at);
        node.gain.linearRampToValueAtTime(value, at + Math.max(sec, FLOOR_SEC));
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const node of nodes) node.disconnect();
    },
  };
}
