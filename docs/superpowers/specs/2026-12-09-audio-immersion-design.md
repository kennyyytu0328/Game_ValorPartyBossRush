# Audio immersion — design

Date: 2026-12-09
Status: draft, awaiting approval

## Intent

Playing the game "feels like browsing a webpage". Today only the battle screen makes sound; every other
screen is silent, and the battle audio is dry, raw oscillator tones on a 2-second loop. The goal is that
the game sounds like a game the whole time you play it, in the spirit of World of Warcraft: orchestral,
high-fantasy, warm — strings, horns, timpani, choir under bosses, calm harp in menus.

The music is original. Nothing copies WoW melodies, themes, or sounds; WoW is only the stylistic target.

## Goals

1. **Sound never drops out.** A calm menu theme plays on every non-battle screen. Battle music
   cross-fades in from it. The result screen plays a victory or defeat stinger, then the menu theme
   fades back in.
2. **Battle feels like a place.** Each chapter has a quiet ambience bed under its music, and music and
   big skills sit in a shared reverb space.
3. **Fantasy-orchestral sound from synthesis.** New synth voices that read as strings, brass, timpani,
   choir, harp/pluck, and bells.
4. **Longer, chapter-specific battle music** with intensity built by adding layers (not only by speeding
   up) when the boss is low or casting.
5. **Steady music timing.** Notes are scheduled on the audio clock, not on `setTimeout`, so music does
   not stutter when the main thread is busy (3D scenes, big ultimates).
6. **Separate music and effects volumes**, and music ducks briefly under ultimates, combos and big boss
   moments so they cut through.

## Non-goals

- **No UI tap sounds on every screen.** The user explicitly dropped this. Existing in-battle `uiTap`
  sounds stay as they are.
- No chapter 6 track (chapter 6 is not designed yet). Adding one must be a data entry only.
- No reworking of combat SFX trigger logic (`plan.js`, `stage.js`, `impact-table.js`); sounds may be
  re-voiced and routed through reverb, but when they fire does not change.

## Anti-goals (failure even if it technically works)

- **Downloading audio files.** Zero audio files. Everything stays synthesized in code (user's choice:
  don't put more downloads on the user's device).
- Music that is loud, harsh, or fatiguing over a long session. Players include kids; the default
  levels must be comfortable.
- Frame drops on the A52s caused by audio (too many live nodes).
- Sound before the first user gesture, or errors when audio is unavailable (`SILENT_AUDIO` path must
  keep working).

## Constraints

- Plain ES modules, Web Audio API, no new dependencies. Tests are Vitest with the fake context in
  `tests/ui/fake-audio.js`; it must be extended for any new node types (convolver, delay,
  stereo panner, etc.).
- Browsers require a user gesture before audio. `main.js` already calls `audio.unlock()` on the first
  click/touch; the menu theme starts then, not on page load.
- Save format: `settings.sound` (0–3) exists in saves today and is sanitized in `src/save/schema.js`.
- Target device for feel and performance checks: Samsung A52s (Chrome, PWA).
- Project file and function size rules (files 200–400 lines, max 800; functions < 50 lines).

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Better synthesis, zero files: filtered/detuned string pads and brass, sine+noise timpani, formant choir, reverb | Smallest download (none). Will sound like a good synth orchestra, not a real one |
| B | CC0 orchestral one-shot samples (~1–2 MB) played by the in-code sequencer | Closest to WoW while staying dynamic, but adds downloads |
| C | Pre-rendered full music tracks (mp3/m4a) | Highest fidelity; 1–3 MB per track × 7+, intensity only by stem cross-fades |

The user picked **A** because they don't want the game downloading many files onto players' devices.

## Decided by the user

- Approach A (pure synthesis, no audio files).
- WoW-like fantasy-orchestral direction.
- No tap sounds across screens.
- Plan first; implementation only after the plan is approved.

## Design

### 1. Engine (`src/ui/audio/engine.js`, split into focused modules as needed)

- **Bus graph:**
  `sfx bus → (dry) → limiter → master`, `music bus → (dry) → limiter → master`, both with a send to one
  shared **reverb** (ConvolverNode with a generated noise-decay impulse response, ~2 s, built once in
  code) and an optional **feedback delay** used by plucks/bells. Ambience goes on the music bus.
- **Volumes:** `setVolume` becomes per-bus (music, sfx); each keeps the existing 4 levels
  (`VOLUME_GAIN = [0, 0.25, 0.55, 1]`).
- **Ducking:** sound definitions can be marked `duck: true` (ultimates, combos, boss roar/horn/boom).
  When one plays, the music bus dips (e.g. about −6 dB, fast attack, ~0.6 s release) via gain
  automation on the audio clock.
- **Richer voices:** extend the layer description with optional fields, all backward compatible with
  the existing `SOUNDS` table:
  - `attack` / `release` (pads need slow attack; today attack is a fixed 5 ms),
  - `lowpass` cutoff (with optional envelope, for brass "opening"),
  - `detune` / `unison` count (thick strings and saws),
  - `send` (reverb amount, 0–1),
  - `pan` (−1..1, StereoPannerNode).
- **Scheduled playback:** `play(name, { at })` accepts an absolute audio-clock time so the music
  sequencer can queue notes ahead.
- **Voice cap:** a ceiling on simultaneously live sources (oldest music voices dropped first, SFX
  protected) to protect the A52s.

### 2. Music system (`src/ui/audio/bgm.js` → music director + track data)

- **Look-ahead scheduler:** a ~25 ms timer queues every note falling in the next ~100–150 ms against
  `ctx.currentTime`. Tempo and pattern changes take effect at the next bar line.
- **Track format (data, per theme):** tempo, a chord progression, and named layers (e.g. `pad`,
  `bass`, `harp`, `brass`, `timpani`, `choir`, `perc`), each a step pattern over the progression,
  with A/B sections and at least 32 bars of material before an exact repeat (target: a loop that
  doesn't feel repetitive within a typical 2–4 minute fight).
- **Intensity by layers:** `setIntense(true)` (boss < 35 % HP or casting — the existing trigger in
  `battle.js`) brings in extra layers (e.g. brass and choir, driving timpani) at the next bar, rather
  than only shortening the step time.
- **Themes:**
  - **Menu theme** — calm, harp/lute arpeggio over a string pad, warm and "tavern / home town".
  - **Battle theme per chapter (1–5)**, each with its own instrumentation:
    - Ch1 迷霧森林 — woodland: plucks, soft strings, light hand drums.
    - Ch2 熔岩地穴 — heavy: low brass, pounding timpani.
    - Ch3 寒霜雪原 — crystalline: bells with long delay, high strings.
    - Ch4 虛空深淵 — eerie: detuned low drone, dissonant pad, sparse percussion.
    - Ch5 天空神殿 — radiant: choir pad, bright brass fanfare figures.
- **Ambience per chapter:** a quiet, continuous filtered-noise bed with slow movement (forest air,
  rumbling lava, frost wind, void hum, high temple wind/bells), playing under the battle music.
- **Transitions:** one long-lived music director owned by the app (not by a screen) so music
  continues across `navigate()`. Menu → battle: cross-fade (~1 s). Battle end: battle music fades out,
  the result screen plays a **victory** or **defeat stinger** (short orchestral phrase, ~2–4 s), then
  the menu theme fades back in.
- **Pause:** battle pause pauses battle music as `bgm.setPaused` does today. A hidden tab is new
  behaviour (nothing handles `visibilitychange` app-wide today): the engine suspends the
  AudioContext on `hidden` and resumes it on `visible` (falling back to the next gesture if the
  browser refuses). On resume the scheduler restarts from the current audio time without a burst of
  missed notes.

### 3. Effects re-voicing

- Route all SFX through the sfx bus with sensible reverb sends (hits mostly dry; ultimates, heals,
  shields, bells wet).
- Re-voice the big moments with the new voices so they match the orchestral music: boss roar/horn
  (brass), ultimates and combos (timpani hit + swell), heal/bless (bells/choir).
- Add `jitter` to `hit`, `hitCrit`, `hurt` so rapid hits don't sound machine-gunned.
- Pan hit/hurt/heal by the unit's screen side where that position is already available at the call
  site; otherwise centred.

### 4. Settings and save

- Settings screen: two rows, **音樂** and **音效**, each 關/小/中/大 (same buttons as today). Choosing a
  music level just changes the menu theme already playing (turning it on from 關 fades the theme in —
  that is the preview); choosing an effects level plays the existing `preview`.
- Save: keep `settings.sound` as the **effects** level; add `settings.music` (0–3). A save without
  `music` gets `music = sound`, so players who turned sound off stay silent.
  No `SAVE_VERSION` bump needed because sanitizing fills the default.

## Success criteria

- Measurable: music notes are scheduled from the audio clock (unit-tested with the fake context);
  music continues across `navigate()` between non-battle screens without restarting; volume and save
  migration covered by tests; all existing tests stay green; zero audio files added to the repo or the
  service-worker cache.
- Feel (user judges on the A52s): a full loop menu → battle → result → map sounds continuous and
  "like a game"; no harshness at 中; no visible frame drops in a chapter 4–5 fight.

## Left to the builder

- Exact notes, progressions, tempos, and voice parameters for each theme, within the per-chapter
  character above. A quick in-browser audition page (scratch, not committed) is fine for tuning.
- Module split inside `src/ui/audio/` and the exact director API.
- Reverb impulse length, duck depth/timing, voice-cap number — tune on the A52s.
- Whether ambience is one generic generator with per-chapter parameters or separate recipes.

## My calls (not discussed — check these)

- Ambience is controlled by the **music** slider.
- Existing saves get `music = sound` (not a fixed default).
- Missing chapter track (e.g. chapter 6 before its track exists) falls back to the chapter 1 track
  instead of throwing; a data test checks every chapter in `chapters.js` has a track.
- Stinger plays on the result screen; no stinger on co-op guest disconnect screens.
- **`stopAll()` stops SFX only.** `stage.js` `halt()` keeps working as today; music voices are tagged
  `music` and are controlled only by the director.
- **The director lives on `app` (`app.music`)**, created in `main.js` next to `audio` and passed into
  `createApp`, with a silent no-op version alongside `SILENT_AUDIO`. The battle screen stops creating
  its own `createBattleBgm` and calls `app.music.enterBattle(chapter)`, `setIntense`, `setPaused`;
  `navigate()` to any other screen asks for the menu theme (a no-op if it is already playing).
  Existing bgm tests are rewritten against the director.
- **Result screen:** battle.js already passes `result.outcome` in the `navigate('result', …)` params;
  the stinger is chosen from it. Co-op host and guest both hear the stinger on a normal win/loss;
  co-op lobby/join screens play the menu theme.
- **Music at 關 stops the scheduler and ambience** (frees CPU and nodes), not just a muted bus. Raising
  it from 關 starts the current screen's theme at once.
- **API:** `setVolume(n)` keeps meaning the effects level (existing call sites and tests unchanged);
  a new `setMusicVolume(n)` sets the music level.
- **Voice cap counts oscillator/buffer sources** (a 4-voice unison chord = 4). Sustained layers (pads,
  drones) and ambience are exempt; when over the cap, short music notes are skipped first, SFX last.
- Work is delivered in two milestones on one branch: **M1 engine** (buses, reverb, ducking, scheduler,
  new voice fields, settings/save) then **M2 content** (menu theme, five battle themes, ambience,
  stingers, SFX re-voicing).
