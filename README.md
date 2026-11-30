# Valor Party: Boss Rush (勇氣小隊:魔王討伐)

An original boss-rush party battler for kids aged roughly 10–15. Pick five heroes, read the boss's tells, and use shields, heals and interrupts at the right moment. It is a static web app in plain HTML, CSS and JavaScript with no backend, no framework and no runtime dependencies. It is designed for landscape tablets and laptops.

The game's interface is in Traditional Chinese. Where this README names something you see on screen, the Chinese label follows in parentheses.

## How to play

1. Pick 5 heroes for your party, and read the boss briefing before you set out.
2. In battle the heroes attack on their own. Your job is to tap skills at the right moment: defend, heal, interrupt.
3. Winning gives experience and skill points. Go back for missing stars, upgrade skills, and take on the next boss.

## What's in the game

The first release has chapter one only. After you beat the chapter boss, chapter two shows as "in production" (製作中).

- 8 heroes covering all six roles (tank, fighter, assassin, mage, marksman, support), four female and four male. Six are available from the start and two unlock during chapter one.
- 3 bosses: Forest Stone Golem (森林石巨人) teaches reading cast bars and shielding, Spore Mushroom King (毒孢蘑菇王) teaches healing and cleansing, and Goblin Chieftain (哥布林大酋長) teaches clearing minions and interrupting.
- Each boss has 3 stars. Stars only pay out skill points; they never gate progress.
- Low-frustration design: losing still gives experience, and the result screen explains what went wrong. After 3 losses in a row to the same boss you can turn on Inspire (鼓舞) and Skill Hints (技能提醒).
- Settings (設定) let you change the sound volume, turn off strong effects (screen shake, flashes, ultimate cut-ins), and have attack skills cast automatically.
- 3 save slots, with a save code for moving progress between devices.

The characters, bosses and sounds are all original and all live in the code: art is inline SVG and sound is synthesised at runtime with Web Audio. The project has no image or audio files apart from one icon.

## Run locally

You need Node.js (version 22 was used for development).

```
git clone https://github.com/kennyyytu0328/Game_ValorPartyBossRush.git
cd Game_ValorPartyBossRush
npm install
npm run dev
```

Open http://127.0.0.1:5173/. The server binds to this machine only; to let a tablet on the same network connect, add `-- --host`.

## Tests

```
npm test
npm run test:coverage
```

## Bundle into a single file

```
npm run bundle
```

This writes `dist/valor-party.html` with the styles and scripts inlined. You can double-click it to open it in a browser, or pass it to someone on a USB stick or in a message. `dist/` is not under version control.

## Deploy to GitHub Pages

GitHub Pages is not enabled for this repo yet. To enable it:

1. In this repo go to Settings → Pages → Source, choose "Deploy from a branch", set Branch to `main` and the folder to `/ (root)`, then press Save.
2. After a minute or two the game will be at `https://kennyyytu0328.github.io/Game_ValorPartyBossRush/`.

No build step is needed. Every asset uses a relative path, so the sub-path URL works.

Note: once the game is published on GitHub Pages, anyone who knows the URL can open it. The project contains no personal data and no keys or passwords.

## Playing on a tablet

- iPad (Safari): open the URL → Share → Add to Home Screen.
- Android (Chrome): menu → Add to Home screen / Install app.

When added to the home screen from a URL (GitHub Pages or the local network), the game opens full screen. The single-file version does not do this and only runs inside the browser. Hold the device in landscape.

Known limitations:

- iOS does not use SVG home-screen icons. For a proper icon on iPad you need to make a PNG (for example 180×180) and change `apple-touch-icon` in `index.html`.
- Touch input and "Add to Home Screen" were not tested on a real tablet during development. Walk through them on a real device before the first release.

## Saves

- Saves live in each device's own browser storage. Devices do not sync with each other.
- The GitHub Pages URL, the local network URL and the single-file version each have separate saves, because the browser treats different addresses as different places.
- To change device, or to move progress between those three ways of playing, use the save code in Settings (設定): export it in the old place and import it into a save slot in the new place.
- Safari on iPad may clear data for sites that have not been used for a while. Add the game to the home screen and back up the save code regularly.

## Adding heroes and bosses

All the data is in `src/data/`:

- Heroes: `src/data/heroes.js`; their art is in `src/data/art/heroes.js`.
- Bosses and minions: `src/data/bosses.js`; their art is in `src/data/art/enemies.js`.
- Enumerations such as roles, effects and statuses are in `src/data/vocab.js`; experience and growth constants are in `src/data/progression.js`.

After a change, run `npm test` first (`src/data/validate.js` checks the data structure, and there are also tests for skill cooldowns and hero gender balance), then run `npm run sim` for a balance simulation.

## Project structure

```
index.html        entry point
src/data/         heroes, bosses, growth curves (data only)
src/engine/       battle simulation (pure functions, no rendering; the same seed gives the same result)
src/game/         party building, stars, loss advice, skill hints, progression
src/save/         save storage, format validation, save codes
src/ui/           screens, battle rendering and effects, sound
styles/           stylesheets
tests/            Vitest tests
tools/            dev server, single-file bundler, balance simulation
docs/superpowers/ design documents and implementation plans (in Chinese)
```

The only development dependencies are Vitest (tests) and esbuild (the single-file bundle).

## License

[MIT](LICENSE)
