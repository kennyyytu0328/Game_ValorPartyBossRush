# Audio Immersion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the game sound like a game the whole time: continuous synthesized fantasy-orchestral music (menu theme, five chapter battle themes, victory/defeat stingers, chapter ambience), a reverb space, separate music/effects volumes and ducking — with zero audio files.

**Architecture:** The Web Audio engine grows a bus graph (sfx bus, music bus → duck → limiter → master, shared reverb and echo sends) and richer layer fields. A look-ahead sequencer plays data-defined tracks on the audio clock through instrument recipes. One app-owned music director (`app.music`) survives `navigate()` and decides which theme plays; the battle and result screens only tell it what happened.

**Tech Stack:** Plain ES modules, Web Audio API, Vitest (node env, fake AudioContext in `tests/ui/fake-audio.js`). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-09-audio-immersion-design.md`

## Global Constraints

- Zero audio files. Everything is synthesized in code; nothing new in `assets/` or the service-worker cache except `.js` modules.
- Music is original — no WoW melodies, themes or sounds. WoW is only the stylistic target.
- No tap sounds on non-battle screens. Existing in-battle `uiTap` stays.
- Volume levels stay `VOLUME_GAIN = [0, 0.25, 0.55, 1]`, labels 關/小/中/大, default level 2, for both music and effects.
- `audio.setVolume(n)` keeps meaning the **effects** level; music uses `setMusicVolume(n)` (through the director's `setLevel`).
- `audio.stopAll()` stops SFX only.
- No sound before the first user gesture; `SILENT_AUDIO` / unsupported-browser path never throws.
- Files ≤ 800 lines (`tests/tools/source-size.test.js`), aim 200–400; functions < 50 lines; no `console.log`; named constants instead of magic numbers.
- Any task that adds, renames or deletes a file under `src/` must `git add` it, run `npm run sw`, and commit the regenerated `sw.js` in the same commit (`tests/tools/sw.test.js` checks the precache list against git-tracked files).
- Test names follow the repo convention (Traditional Chinese descriptions). Run single files with `npx vitest run <file>`; full suite `npm test`.
- Coverage: the project's coverage tool only measures `src/engine`, `src/game`, `src/save`, `src/data/validate.js`. Report audio coverage as "not measured"; report the save-schema number from `npm run test:coverage`.

## Review Focus

1. **Rapid navigation** (menu → battle → quit to map within 1 s, or `enterBattle` twice): exactly one theme keeps playing; faded-out channels are disposed, no orphaned sequencer timers. → Task 7 test `快速切換只留下一首在播`.
2. **Tab hidden for minutes, then shown:** no burst of back-dated notes; music resumes from "now". → Task 5 test `時鐘跳很遠時不補播漏掉的音`, Task 4 test `分頁隱藏時暫停音訊裝置,回來時恢復`.
3. **Leaving the result screen mid-stinger** (tap 回地圖 or 再試一次 immediately): map → stinger finishes then menu theme; party → battle cancels the stinger and starts battle music. → Task 7 tests `勝利短曲中回地圖,短曲播完才接主選單音樂`, `短曲中進戰鬥,直接換戰鬥音樂`.
4. **Old save with sound 關:** gets music 關, creates no AudioContext and no music timer; turning music on in settings starts the menu theme at once. → Task 8 test `舊存檔沒有 music 時跟著 sound`, Task 7 test `音樂從關打開時立刻播目前該播的`.
5. **Co-op guest via `?join=` (no save slot):** music plays at default level 2 and the stinger plays on a guest result. → Task 12 test `沒有存檔時用預設音量播主選單音樂` and `合作客人結果畫面也有短曲`.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/ui/audio/graph.js` (new) | Build the node graph: master, limiter, sfx bus, music bus, duck gain, reverb (generated impulse), echo (feedback delay) |
| `src/ui/audio/voices.js` (new) | Turn a sound definition's layers into started source nodes; layer validation `soundErrors()` |
| `src/ui/audio/engine.js` (modify) | Lifecycle, volumes, `play` / `schedule` / channels / loops, ducking, voice cap, visibility |
| `src/ui/audio/sounds.js` (modify) | SFX table; drop `bgmKick/bgmBass/bgmArp`; re-voice big moments (Task 13) |
| `src/ui/audio/instruments.js` (new) | Instrument recipes: pitch + duration + velocity → sound definition |
| `src/ui/audio/music/sequencer.js` (new) | Look-ahead scheduler that plays one track on one channel |
| `src/ui/audio/music/director.js` (new) | App-level state machine: menu / battle / stinger, cross-fades, pause, level |
| `src/ui/audio/music/tracks/*.js` (new) | Track data: `menu.js`, `stingers.js`, `chapter-1.js` … `chapter-5.js`, `ambiences.js`, `index.js` |
| `src/ui/audio/bgm.js` (delete) | Replaced by sequencer + director + tracks |
| `src/save/schema.js`, `src/ui/fx-settings.js`, `src/ui/screens/settings.js` | `settings.music`, 音樂 row |
| `src/main.js`, `src/ui/app.js`, `src/ui/screens/battle.js`, `src/ui/screens/result.js` | Wiring |

### Shared data shapes (used across tasks)

```js
// Layer (tone):  { kind:'tone', wave, freq:[fromHz,toHz], at, dur, gain,
//                  attack?, release?, filter?, cutoff?:[from,to], q?, detune?, unison?, send?, echo?, pan? }
// Layer (noise): { kind:'noise', filter, cutoff:[from,to], at, dur, gain,
//                  attack?, release?, q?, send?, echo?, pan? }
//   attack: seconds (default 0.005). release: seconds — when set, hold `gain` until dur-release then ramp
//   to silence at dur; when absent keep today's shape (decay across the whole dur).
//   detune: total cents spread across unison voices; unison: oscillator count (default 1).
//   send / echo: 0..1 amount into reverb / echo. pan: -1..1.
// SoundDef: { layers: Layer[], minGapMs?, duck? }

// Track: { id, bpm, rootHz, loop, layers: { [name]: { instrument, gain, tier: 'base'|'intense' } },
//          bars: Array<{ [layerName]: NoteEvent[] }> }
// NoteEvent: { step: 0..15, semi: number | number[], len: steps (>0), vel?: 0..1 (default 1) }
//   16 steps per bar; stepSec = 60 / bpm / 4; freq = rootHz * 2 ** (semi / 12).
// Ambience: { layers: Array<{ filter, cutoff, q, gain, lfoHz, lfoDepth /* fraction of cutoff */ }> }
// Instrument: { sustained: boolean, voice(freqHz, durSec, vel) => SoundDef }
```

---

## Milestone 1 — Engine

### Task 1: Bus graph and fake-context support

**Files:**
- Create: `src/ui/audio/graph.js`
- Modify: `tests/ui/fake-audio.js`
- Test: `tests/ui/audio-graph.test.js`

**Interfaces:**
- Produces: `buildGraph(ctx) -> { master, limiter, sfxBus, musicBus, duck, reverbIn, echoIn }` (all GainNodes except `limiter`; `reverbIn`/`echoIn` are the send inputs). `makeImpulse(ctx, seconds, decayPower) -> AudioBuffer` (2 channels).
- Produces (fake): `createConvolver()` `{ buffer, normalize }`, `createDelay()` `{ delayTime: param }`, `createStereoPanner()` `{ pan: param }`, oscillator `detune: param`, `param.setTargetAtTime`, `param.cancelScheduledValues`, `ctx.suspend()` (sets state `'suspended'`), `createBuffer(channels, length)` with `numberOfChannels` and per-channel `getChannelData`. Recorded in `created.convolvers/delays/panners`.

- [ ] **Step 1: Write failing tests** in `tests/ui/audio-graph.test.js`:
  - `音效匯流排與音樂匯流排都接到限幅器,限幅器接總音量再到輸出`: `sfxBus.connectedTo` contains `limiter`; `musicBus → duck → limiter`; `limiter → master → ctx.destination`.
  - `殘響與回音的輸出接到限幅器`: the convolver output and the delay's wet gain reach `limiter`; `reverbIn` connects to the convolver.
  - `回音有回授但小於 1`: the feedback gain's `gain.value` is > 0 and < 1 and connects back into the delay.
  - `殘響 impulse 是兩聲道、長度 = sampleRate × 秒數`: `makeImpulse(ctx, 2, 3)` → `numberOfChannels === 2`, length `88200`, `|sample| <= 1`.
- [ ] **Step 2: Run** `npx vitest run tests/ui/audio-graph.test.js` → FAIL (module missing).
- [ ] **Step 3: Extend the fake, then implement `graph.js`.** Constants: `REVERB_SEC = 2`, `REVERB_DECAY = 3`, `ECHO_SEC = 0.32`, `ECHO_FEEDBACK = 0.35`, `ECHO_WET = 0.5`; limiter values move here from `engine.js` unchanged. Impulse = white noise × `(1 - i/length) ** decayPower`.
- [ ] **Step 4: Run** the new test plus `npx vitest run tests/ui/audio-engine.test.js` → PASS (engine untouched yet).
- [ ] **Step 5: Commit** `feat: add audio bus graph with reverb and echo sends` (add new file, `npm run sw`, include `sw.js`).

### Task 2: Richer voices

**Files:**
- Create: `src/ui/audio/voices.js`
- Modify: `src/ui/audio/engine.js` (move `buildTone`/`buildNoise`/`layerEnvelope`/`makeNoiseBuffer` out), `tests/ui/sounds.test.js`
- Test: `tests/ui/audio-voices.test.js`

**Interfaces:**
- Consumes: Task 1 graph (`reverbIn`, `echoIn`).
- Produces: `startLayers(ctx, def, { start, rate, out, reverbIn, echoIn, noiseBuffer }) -> AudioScheduledSourceNode[]` (already `start()`ed and `stop()`-scheduled at `start + at + dur + 0.02`). `makeNoiseBuffer(ctx)`. `soundErrors(def) -> string[]` (empty when valid).

- [ ] **Step 1: Write failing tests** in `tests/ui/audio-voices.test.js`:
  - `沒有新欄位時和原本一樣`: a plain tone layer creates 1 oscillator, 1 gain, envelope `setValueAtTime(0.0001)` → `exponentialRampToValueAtTime(gain, at+0.005)` → `(0.0001, at+dur)`.
  - `unison 3、detune 20 建三個振盪器,detune 是 -10/0/10`; each voice's gain is `gain / 3`.
  - `tone 有 filter 時中間串一個濾波器,cutoff 會從頭滑到尾`.
  - `attack 與 release 改變包絡`: attack 0.2 ramps up at `start+0.2`; release 0.3 holds `gain` at `start+dur-0.3` then ramps to floor at `start+dur`.
  - `send 0.5 接一個 0.5 的 gain 到 reverbIn;echo 同理到 echoIn;沒有就不接`.
  - `pan 建 StereoPanner,值照設定`.
  - `soundErrors 抓出不合法的欄位`: unknown wave, `freq` ≤ 0, `gain` > 1, `unison` < 1 or > 4, `send`/`echo` outside 0..1, `pan` outside -1..1, `release` > `dur` each produce an error; a valid def gives `[]`.
- [ ] **Step 2: Extend `tests/ui/sounds.test.js`:** `每個音色都通過 soundErrors` over every `SOUNDS` entry.
- [ ] **Step 3: Run both** → FAIL.
- [ ] **Step 4: Implement `voices.js`;** make `engine.js` call `startLayers` (behaviour unchanged, still one output). `MAX_UNISON = 4`.
- [ ] **Step 5: Run** `npx vitest run tests/ui/audio-voices.test.js tests/ui/sounds.test.js tests/ui/audio-engine.test.js` → PASS.
- [ ] **Step 6: Commit** `feat: add envelope, filter, unison, send and pan to synth voices` (+ `npm run sw`).

### Task 3: Engine buses, volumes, channels, scheduled playback

**Files:**
- Modify: `src/ui/audio/engine.js`
- Test: `tests/ui/audio-engine.test.js`

**Interfaces:**
- Consumes: `buildGraph`, `startLayers`.
- Produces on the `createAudio({ createContext, now, doc })` object, in addition to today's methods:
  - `setVolume(level)` — sfx bus gain = `VOLUME_GAIN[level]` (master stays 1).
  - `setMusicVolume(level)` — music bus gain; same validation as `setVolume`.
  - `clock() -> number | null` — `ctx.currentTime` when the context exists and is `running` (or resuming), else `null`.
  - `createChannel() -> { fadeTo(value, sec, at?), dispose() } | null` — a GainNode (initial gain 0) into the music bus; `null` only when there is no usable context. `fadeTo` uses `cancelScheduledValues` + `setValueAtTime(current)` + `linearRampToValueAtTime`.
  - `schedule(def, { at, rate = 1, channel, sustained = false }) -> boolean` — plays a SoundDef on a channel at absolute audio time `at`; returns false when no running context, music level 0, or no channel.
  - `stopAll()` — stops SFX sources only; sources started via `schedule` are tracked separately.
  - Context is created lazily when either level > 0; when both are 0 nothing is created.
  - `SILENT_AUDIO` gains `setMusicVolume() {}`, `clock: () => null`, `createChannel: () => null`, `schedule: () => false`, `startLoop: () => null`.

- [ ] **Step 1: Update and add tests:**
  - Replace `總音量照等級設定,不合理的等級被忽略` with `音效音量照等級設定在音效匯流排,不合理的等級被忽略` (assert on the sfx bus gain instead of `gains[0]`; the old test pinned the single-bus design the spec replaces).
  - `音樂音量獨立`: `setMusicVolume(3)` changes only the music bus.
  - `兩個音量都是 0 時不建立音訊裝置;只有音樂大於 0 時 unlock 會建立`.
  - `schedule 在指定的音訊時間開始`: `schedule(def, { at: 1.5, channel })` → oscillator `start` called with `1.5`.
  - `schedule 在音樂關掉或沒有 channel 時回 false`.
  - `stopAll 只停音效,不停音樂`.
  - `channel 的 fadeTo 從目前值線性滑到目標`; `dispose 斷開 channel`.
  - `clock 在暫停狀態回 null`.
  - Update the output-chain test to the new graph.
- [ ] **Step 2: Run** `npx vitest run tests/ui/audio-engine.test.js` → FAIL.
- [ ] **Step 3: Implement** in `engine.js`. Keep `play(name, opts)` = SFX on `sfxBus` with `minGapMs` and `jitter` as today.
- [ ] **Step 4: Run** the engine, voices, graph and `tests/ui/fx-settings.test.js` → PASS.
- [ ] **Step 5: Commit** `feat: split audio into music and effects buses with channels`.

### Task 4: Ducking, voice cap, ambience loops, hidden-tab suspend

**Files:**
- Modify: `src/ui/audio/engine.js` (split a helper module such as `src/ui/audio/loops.js` if the file passes ~300 lines)
- Test: `tests/ui/audio-engine.test.js` (or a new `tests/ui/audio-engine-extras.test.js`)

**Interfaces:**
- Produces: `startLoop(ambience, channel) -> { stop(fadeSec) } | null` — one looping noise source per layer through its filter, with an LFO oscillator (`lfoHz`) → gain (`cutoff × lfoDepth`) → filter `frequency`; not counted by the voice cap.
- Produces: SoundDefs with `duck: true` dip the `duck` gain.
- Constants: `DUCK_GAIN = 0.5`, `DUCK_ATTACK_SEC = 0.04`, `DUCK_RELEASE_SEC = 0.6`, `MUSIC_VOICE_LIMIT = 48`, `TOTAL_VOICE_LIMIT = 80`.

- [ ] **Step 1: Write failing tests:**
  - `duck 的音效讓音樂壓低,播完後回來`: `play` of a `duck: true` sound → `duck.gain.setTargetAtTime(0.5, t, …)` then a return to `1` scheduled at `t + soundLength`.
  - `一般音效不壓音樂`.
  - `短音樂音超過上限時被跳過,持續音不受影響`: fill 48 live music sources → next non-sustained `schedule` returns false, a `sustained: true` one returns true.
  - `音效只在總數超過 80 時才被擋`.
  - `startLoop 每層一個循環噪音源加 LFO,stop 會淡出後停止`.
  - `分頁隱藏時暫停音訊裝置,回來時恢復`: fake `doc` dispatches `visibilitychange` with `hidden = true` → `ctx.suspend` called; `hidden = false` → `ctx.resume` called; a rejected resume does not throw.
  - `dispose 移除 visibilitychange 監聽`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** `doc` defaults to `globalThis.document` (absent in node → no listener).
- [ ] **Step 4: Run** all audio tests → PASS.
- [ ] **Step 5: Commit** `feat: duck music under big moments, cap voices, suspend audio when hidden` (+ `npm run sw` if a file was added).

### Task 5: Look-ahead sequencer

**Files:**
- Create: `src/ui/audio/music/sequencer.js`
- Test: `tests/ui/music-sequencer.test.js`

**Interfaces:**
- Consumes: `audio.clock()`, `audio.schedule(def, { at, channel, sustained })`; `INSTRUMENTS` shape (inject in tests as a fake map).
- Produces: `createSequencer({ audio, instruments, timers = { setInterval, clearInterval } }) -> { play(track, channel, { onEnd }), setIntense(bool), pause(), resume(), stop(), isPlaying() }`.
- Constants: `TICK_MS = 25`, `LOOKAHEAD_SEC = 0.12`, `START_DELAY_SEC = 0.05`, `STEPS_PER_BAR = 16`.
- Behaviour: each tick schedules every step whose time falls in `[now, now + LOOKAHEAD]`. Layers with `tier: 'intense'` sound only in bars that began after `setIntense(true)` (the switch takes effect at the next bar line, both ways). `loop: true` wraps to bar 0; `loop: false` calls `onEnd` once after the last note's end time and stops. When `clock()` is `null`, or the next step time is already behind `now`, realign the next step to `now + START_DELAY` without scheduling the missed steps. `pause()` stops the timer and keeps the bar/step position; `resume()` realigns and continues.

- [ ] **Step 1: Write failing tests** (fake audio with a controllable `clock`, fake timers):
  - `音符照音訊時鐘排程,每個音只排一次`: bpm 120 → step 0.125 s; after ticks covering 0–0.5 s the scheduled `at` values are `[0.05, 0.175, 0.3, 0.425]` for a one-note-per-2-steps pattern, no duplicates.
  - `音高 = rootHz × 2^(semi/12),和弦陣列排多個音`.
  - `intense 層在下一個小節線才進來,也在小節線才離開`.
  - `loop 播完回到第一小節;不 loop 的播完呼叫 onEnd 一次並停止`.
  - `時鐘是 null 時不排程,恢復後從現在開始`.
  - `時鐘跳很遠時不補播漏掉的音`: jump clock from 1 s to 300 s → next scheduled `at` ≥ 300, count of scheduled notes in that tick ≤ notes in one lookahead window.
  - `pause 停止排程並保留位置,resume 接著播`.
  - `stop 清掉計時器`.
  - `持續型樂器用 sustained: true 排程`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: add look-ahead music sequencer on the audio clock` (+ `npm run sw`).

## Milestone 2 — Music system and content

### Task 6: Instrument recipes

**Files:**
- Create: `src/ui/audio/instruments.js`
- Test: `tests/ui/instruments.test.js`

**Interfaces:**
- Produces: `INSTRUMENTS` with exactly these names: `strings`, `brass`, `timpani`, `choir`, `harp`, `lute`, `bell`, `drum`, `drone`, `bass`. `sustained: true` for `strings`, `choir`, `drone`.
- Voice character (tune by ear, values are starting points): strings = 3-voice saw unison, detune ~14 cents, lowpass ~1800 Hz, attack ~0.25 s, release ~0.4 s, send ~0.5. brass = 2-voice saw, lowpass sweeping ~400→2400 Hz, attack ~0.06 s, send ~0.35. timpani = sine pitch drop + lowpass noise thump, send ~0.4. choir = saw through two bandpass layers (~700 Hz and ~1150 Hz, "ah"), slow attack, send ~0.6. harp = triangle pluck, fast decay, echo ~0.3. lute = filtered square pluck, short. bell = sine + partial at ×2.76, long decay, send + echo. drum = sine 180→90 Hz + short noise. drone = detuned low saw, lowpass ~300 Hz. bass = triangle + sine sub.

- [ ] **Step 1: Write failing tests:**
  - `樂器清單齊全,持續型標記正確`.
  - `每個樂器在 55–1760 Hz、0.1–4 秒、力度 0.2–1 的組合都通過 soundErrors`.
  - `音高跟著輸入走`: doubling `freqHz` doubles the first tone layer's `freq[0]`.
  - `力度縮放音量,每層 gain ≤ 1`.
  - `聲音長度不超過 dur + 0.6 秒的尾音` (keeps voices from piling up).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: add orchestral synth instruments` (+ `npm run sw`).

### Task 7: Music director

**Files:**
- Create: `src/ui/audio/music/director.js`
- Test: `tests/ui/music-director.test.js`

**Interfaces:**
- Consumes: `audio` (Task 3–4 API), `createSequencer` (Task 5), track data shapes.
- Produces: `createMusicDirector({ audio, tracks, createSequencer, timers }) -> { enterMenu(), enterBattle(chapter), setIntense(bool), setPaused(bool), playStinger(outcome /* 'win' | 'lose' */), setLevel(level), dispose() }` and `SILENT_MUSIC` (same methods, no-ops).
  - `tracks = { menu: Track, battle: { [chapter]: Track }, stingers: { win: Track, lose: Track }, ambiences: { [chapter]: Ambience } }`.
- Constants: `CROSSFADE_SEC = 1`, `STINGER_FADE_OUT_SEC = 0.4`, `MENU_RETURN_FADE_SEC = 2`, `PAUSE_FADE_SEC = 0.15`, `RESUME_FADE_SEC = 0.3`, `DEFAULT_LEVEL = 2`.
- Behaviour:
  - `enterMenu()` — no-op when the menu theme is already playing; while a stinger plays, remember "menu next" and start it when the stinger ends; otherwise cross-fade to the menu theme.
  - `enterBattle(chapter)` — cross-fade to `battle[chapter] ?? battle[1]` and start `ambiences[chapter] ?? ambiences[1]` on the same channel; cancels a playing stinger.
  - `playStinger(outcome)` — fade the current theme out, play the non-looping stinger, then the menu theme with `MENU_RETURN_FADE_SEC`.
  - `setPaused(bool)` — affects only battle: pause the sequencer and fade the channel (including ambience) out; resume fades back in.
  - `setIntense(bool)` — forwarded to the battle sequencer only.
  - `setLevel(n)` — calls `audio.setMusicVolume(n)`; `0` stops every sequencer, loop and channel (no timers left running); from `0` to `>0` immediately starts whatever should be playing (menu if a stinger was interrupted by muting).
  - A faded-out channel is disposed after its fade; its sequencer is stopped.

- [ ] **Step 1: Write failing tests** (fake audio + fake tracks with 1–2 bars):
  - `主選單音樂重複進入不會重播`.
  - `進戰鬥時淡入戰鬥音樂與該章環境音,舊的淡出後釋放`.
  - `沒有音軌的章節用第一章`.
  - `快速切換只留下一首在播`: `enterMenu → enterBattle(2) → enterMenu` within 0.5 s of fake time → exactly one sequencer `isPlaying()`, all other channels disposed after the fade.
  - `勝利短曲中回地圖,短曲播完才接主選單音樂`.
  - `短曲中進戰鬥,直接換戰鬥音樂`.
  - `暫停只影響戰鬥音樂,恢復後接著播`.
  - `音量 0 時停掉所有計時器與環境音`.
  - `音樂從關打開時立刻播目前該播的`.
  - `沒有 setLevel 時用預設等級 2`.
  - `SILENT_MUSIC 什麼都不做也不丟例外`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: add app-level music director with cross-fades and stingers` (+ `npm run sw`).

### Task 8: Music setting and save field

**Files:**
- Modify: `src/save/schema.js`, `src/ui/fx-settings.js`, `src/ui/screens/settings.js`, `src/ui/app.js`
- Test: `tests/save/schema.test.js`, `tests/ui/fx-settings.test.js`, new `tests/ui/app-music.test.js` (no test builds `createApp` today; use `tests/ui/fake-dom.js` and a fake storage)

**Interfaces:**
- Consumes: `SILENT_MUSIC`, director `setLevel`.
- Produces: `settings.music` (0–3) in saves; `createApp(root, { …, music = SILENT_MUSIC })` and `app.music`; `applyMusicChoice(music, audio, value)` in `fx-settings.js` (calls `audio.unlock()` then `music.setLevel(value)`); `musicOptions(current)` (same shape as `soundOptions`).
- Behaviour: new save `music: 2`; a save whose `music` is missing or invalid gets `music = sound` (after sound is sanitized). `enter()` and `updateSave()` call `music.setLevel(save.settings.music)` next to the existing `audio.setVolume(save.settings.sound)`. Settings screen shows **音樂** above **音效**, same 關/小/中/大 buttons.

- [ ] **Step 1: Update and add tests:**
  - schema: existing `toEqual({ speed, autoCast, sound, strongFx })` expectations gain `music: 2` (the spec adds the field); new `舊存檔沒有 music 時跟著 sound` (`sound: 0` → `music: 0`; `sound: 3` → `music: 3`); `music 不合法時跟著 sound`; `合法的 music 保留`.
  - fx-settings: `applyMusicChoice 先 unlock 再 setLevel`; `musicOptions 標出目前等級`.
  - app-music: `開檔時套用音樂等級`, `改設定存檔時套用音樂等級` (fake `music` recording `setLevel` calls).
- [ ] **Step 2: Run** `npx vitest run tests/save/schema.test.js tests/ui/fx-settings.test.js tests/ui/app-music.test.js` → FAIL.
- [ ] **Step 3: Implement.** No `SAVE_VERSION` bump.
- [ ] **Step 4: Run** → PASS; run `npm run test:coverage` and record the `src/save` numbers.
- [ ] **Step 5: Commit** `feat: add separate music volume setting`.

### Task 9: Menu theme and stingers

**Files:**
- Create: `src/ui/audio/music/tracks/menu.js`, `src/ui/audio/music/tracks/stingers.js`, `src/ui/audio/music/tracks/index.js` (exports `MUSIC_TRACKS = { menu, battle: {}, stingers, ambiences: {} }`, filled in by Tasks 10–11), and optionally `tracks/compose.js` helpers (chord → note events, arpeggio builders) — the builder's call.
- Test: `tests/ui/music-tracks.test.js`

**Interfaces:**
- Consumes: `INSTRUMENTS` names, Track shape.
- Produces: `MUSIC_TRACKS.menu`, `MUSIC_TRACKS.stingers.win`, `MUSIC_TRACKS.stingers.lose`; `trackErrors(track) -> string[]` (exported from the test helper or from `tracks/index.js` — builder's call) used by Tasks 10–11.
- Character: menu = calm, warm "home town / tavern": harp or lute arpeggios over a strings pad, soft bass, no percussion, bpm 70–90, `loop: true`, ≥ 32 bars before repeating. Victory = bright brass fanfare + timpani roll + strings, major. Defeat = slow, low strings and choir, minor, falling line. Stingers `loop: false`, 2–4 s long. All original melodies.

- [ ] **Step 1: Write failing tests** in `music-tracks.test.js` (written to iterate over every track in `MUSIC_TRACKS`, so Tasks 10–11 extend coverage by data only):
  - `每首曲子的資料合法`: bpm 60–160; every layer's `instrument` exists in `INSTRUMENTS`; every bar only uses declared layers; `step` 0–15; `len` > 0; `semi` within −36..36; `vel` 0..1; layer `gain` 0..1.
  - `循環曲至少 32 小節`.
  - `短曲不循環,長度 2–4 秒` (last note end in seconds).
  - `每個音符的實際音色都通過 soundErrors` (render each NoteEvent through its instrument).
- [ ] **Step 2: Run** → FAIL. **Step 3: Compose** the three tracks. **Step 4: Run** → PASS.
- [ ] **Step 5: Audition** with a scratch page in the scratchpad (not committed) that imports the engine, instruments and sequencer and plays a track; tune until the menu theme is calm and the stingers are clearly win/lose.
- [ ] **Step 6: Commit** `feat: add menu theme and victory and defeat stingers` (+ `npm run sw`).

### Task 10: Chapter 1–2 battle themes and the ambience set

**Files:**
- Create: `src/ui/audio/music/tracks/chapter-1.js`, `chapter-2.js`, `ambiences.js`; modify `tracks/index.js`
- Test: `tests/ui/music-tracks.test.js`

**Interfaces:**
- Produces: `MUSIC_TRACKS.battle[1]`, `[2]`; `MUSIC_TRACKS.ambiences[1..5]` (all five ambiences here, so the ambience set is tuned together).
- Character: Ch1 迷霧森林 = woodland: lute/harp plucks, soft strings, light `drum`; intense tier adds brass + timpani. Ch2 熔岩地穴 = heavy: low `brass`, pounding `timpani`, `bass`; intense adds choir + faster timpani figure. Battle bpm 100–140. Ambiences: Ch1 forest air (soft bandpass, slow LFO), Ch2 rumbling lava (low lowpass), Ch3 frost wind (highpass whistle, faster LFO), Ch4 void hum (very low lowpass + narrow bandpass), Ch5 high temple wind. Each ambience total gain quiet enough to sit under the music (sum of layer gains ≤ 0.3).

- [ ] **Step 1: Add tests:** `戰鬥曲至少有一層 intense`; `每章都有環境音,總音量 ≤ 0.3`; existing per-track tests now cover chapters 1–2.
- [ ] **Step 2: Run** → FAIL. **Step 3: Compose.** **Step 4: Run** → PASS. **Step 5: Audition** (scratch page), including toggling intensity.
- [ ] **Step 6: Commit** `feat: add chapter 1-2 battle themes and chapter ambiences` (+ `npm run sw`).

### Task 11: Chapter 3–5 battle themes

**Files:**
- Create: `src/ui/audio/music/tracks/chapter-3.js`, `chapter-4.js`, `chapter-5.js`; modify `tracks/index.js`
- Modify: `tests/ui/appearance.test.js` (replace the `CHAPTER_TRACKS` import with `MUSIC_TRACKS` and assert `MUSIC_TRACKS.battle[id].bars.length >= 32` and `MUSIC_TRACKS.ambiences[id]` defined; drop `TRACK_STEPS`)
- Test: `tests/ui/music-tracks.test.js`, `tests/ui/appearance.test.js`

**Interfaces:**
- Produces: `MUSIC_TRACKS.battle[3..5]`.
- Character: Ch3 寒霜雪原 = crystalline: `bell` with echo, high `strings`; intense adds brass + timpani. Ch4 虛空深淵 = eerie: `drone`, dissonant strings pad, sparse `drum`; intense adds low brass stabs + choir. Ch5 天空神殿 = radiant: `choir` pad, bright `brass` fanfare figures, harp; intense adds timpani + full brass.

- [ ] **Step 1: Update `appearance.test.js`** and run it → FAIL (chapters 3–5 missing).
- [ ] **Step 2: Compose** the three tracks. **Step 3: Run** `npx vitest run tests/ui/music-tracks.test.js tests/ui/appearance.test.js` → PASS. **Step 4: Audition.**
- [ ] **Step 5: Commit** `feat: add chapter 3-5 battle themes` (+ `npm run sw`).

### Task 12: Wire the director into the app

**Files:**
- Modify: `src/main.js`, `src/ui/app.js`, `src/ui/screens/battle.js`, `src/ui/screens/result.js`
- Delete: `src/ui/audio/bgm.js`; remove `bgmKick`, `bgmBass`, `bgmArp` from `sounds.js` and from `NAMES` in `tests/ui/sounds.test.js`
- Test: `tests/ui/app-music.test.js` (created in Task 8)

**Interfaces:**
- Consumes: `createMusicDirector`, `MUSIC_TRACKS`, `createSequencer`, `app.music`.
- Changes:
  - `main.js`: `const music = createMusicDirector({ audio, tracks: MUSIC_TRACKS, createSequencer })`; pass `music` to `createApp`.
  - `app.navigate(screen)`: after rendering, call `music.enterMenu()` when the target is neither `battle` nor `result`.
  - `battle.js`: remove `createBattleBgm`; where `ctx.bgm.start()` is called today call `app.music.enterBattle(boss.chapter)`; `ctx.bgm?.setPaused(...)` / `setIntense(...)` become `app.music.setPaused(...)` / `app.music.setIntense(...)` with the same conditions; `dispose()` no longer stops music.
  - `result.js`: on a valid result (both solo and co-op), call `app.music.playStinger(params.result.outcome)`; on the early-return invalid path call `app.music.enterMenu()`.

- [ ] **Step 1: Write failing tests** in `app-music.test.js` (fake `music` recording calls; same setup as Task 8):
  - `非戰鬥畫面都進主選單音樂` (menu, map, party, heroes, settings, bossInfo, coop).
  - `戰鬥畫面開始時進該章戰鬥音樂`.
  - `結果畫面依勝負播短曲`; `合作客人結果畫面也有短曲`.
  - `結果參數不完整時回主選單音樂`.
  - `沒有存檔時用預設音量播主選單音樂` (no `setLevel` call before a slot is opened; director default level applies).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** the wiring and deletions; `npm run sw`.
- [ ] **Step 4: Run** `npm test` → all green.
- [ ] **Step 5: Commit** `feat: play continuous music across screens` (includes `sw.js`).

### Task 13: Re-voice the big effects

**Files:**
- Modify: `src/ui/audio/sounds.js`
- Test: `tests/ui/sounds.test.js`

**Interfaces:**
- Consumes: new layer fields (Task 2), `duck` (Task 4).
- Changes (sound names and when they fire stay the same):
  - `duck: true` on every `ult*`, `comboBoom`, `comboSlash`, `bossBoom`, `bossRoar`, `bossHorn`.
  - Re-voice to match the orchestra: `bossRoar` / `bossHorn` → brass-like (unison saw, filter sweep); `ult*` and `combo*` gain a timpani-style low hit or swell; `ultBless`, `heal`, `shield` → bell/choir colour.
  - Reverb sends: hits (`hit`, `hitCrit`, `hurt`, `uiTap`, `windup`) `send` ≤ 0.15; ultimates, combos, boss moments, `heal`, `shield`, `ultBless` `send` 0.3–0.6.
  - `hit` / `hitCrit` / `hurt` already get `jitter: 0.09` in `src/ui/battle/stage.js` — no change needed there. SFX stay centred (no position is available at the call sites).

- [ ] **Step 1: Add tests:** `大招、連攜、魔王大動作會壓低音樂`; `普攻類殘響很少,大招類有殘響`; keep `普攻的聲音很短、很輕` and `ultMeteor 的聲音在畫面消失(0.85 秒)前結束` passing.
- [ ] **Step 2: Run** → FAIL. **Step 3: Re-voice.** **Step 4: Run** `npx vitest run tests/ui/sounds.test.js` → PASS. **Step 5: Audition** in a real battle (`npm run dev`).
- [ ] **Step 6: Commit** `feat: re-voice big battle effects to match the orchestral music`.

### Task 14: Full verification

- [ ] **Step 1:** `npm test` → all green (paste the summary line).
- [ ] **Step 2:** `npm run test:coverage` → report the `src/save` coverage; audio coverage "not measured".
- [ ] **Step 3:** `npm run bundle` and `npm run sw` succeed; `git status` shows no unexpected changes.
- [ ] **Step 4:** Browser check with the Playwright harness in `.superpowers/verify` (or `npm run dev` + Chrome): menu → map → battle (chapters 1, 4, 5) → win → result → map; confirm no console errors, music continues across screens, stinger plays, pause silences battle music, settings 音樂 關 stops music and 開 restarts it.
- [ ] **Step 5:** `npm run phone-check` passes.
- [ ] **Step 6:** Hand to the user for the A52s feel check: continuous sound, no harshness at 中, no visible frame drops in a chapter 4–5 fight.
