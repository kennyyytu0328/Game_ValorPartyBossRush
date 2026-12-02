# Valor Party: Boss Rush (勇氣小隊:魔王討伐)

An original 3D stylized boss-rush party battler for kids aged roughly 10–15 and family co-op play. Pick five heroes, read the boss's tells, and use shields, heals and interrupts at the right moment. It is a static web app in plain HTML, CSS and JavaScript with no backend server required, designed for landscape phones, tablets, and laptops.

**Play online (GitHub Pages):** https://kennyyytu0328.github.io/Game_ValorPartyBossRush/

The game's interface is in Traditional Chinese. Where this README names something you see on screen, the Chinese label follows in parentheses.

## How to play

1. Pick 5 heroes for your party, and read the boss briefing before you set out.
2. In battle the heroes attack on their own. Your job is to tap skills at the right moment: defend, heal, interrupt.
3. Winning gives experience and skill points. Go back for missing stars, upgrade skills, and take on the next boss.

## Co-op Multiplayer (多人組隊連線・支援家用 Wi-Fi 與遠端)

Up to **5 players** can team up in real time directly on GitHub Pages — no backend server or installation needed! It uses browser **WebRTC P2P** (via bundled PeerJS): after a 1–2 second pairing handshake, devices on the same home Wi-Fi automatically communicate directly over your local network for ultra-low latency.

### 多人組隊遊玩步驟（親子 / 朋友同樂）

1. **開啟遊戲網址**：所有玩家的手機、平板或電腦都打開 https://kennyyytu0328.github.io/Game_ValorPartyBossRush/ 。
2. **房主建立房間**：
   - 在首頁（或地圖上方列）點擊 **`👥 多人組隊`** → 輸入暱稱 → 點擊 **`建立組隊房間`**。
   - 系統會產生一組 **5 碼房間代碼**（例如 `VP7K3`），可按 **`📋 複製房號`** 或 **`🔗 複製邀請連結`** 分享給隊友。
   - 房主可選擇要挑戰的魔王，並可按 **`🔄 更換出戰英雄`** 調整 5 人陣容。
3. **隊友加入房間**：
   - 點擊 **`👥 多人組隊`** → 輸入暱稱與 5 碼房號 → 點擊 **`加入房間`**（或直接點開房主的邀請連結 `?join=房號`）。
   - **隊友裝置完全不需要存檔**即可直接加入。
4. **自由認領英雄 & 智慧 AI 補位**：
   - 在房間內點擊 5 張英雄卡片即可**認領 / 取消認領**該英雄的操作權（每人可認領 1～多隻）。
   - 未滿 5 位真人玩家時，沒人認領的英雄會自動交由 **`🤖 智慧 AI`** 控管（會自動施放小招，並在適當時機幫開打斷、補血、護盾或解狀態大招），**房主在戰鬥中也可隨時手動介入**。
   - 即使只有 1 人也可以開房搭配 4 位智慧 AI 練手；若隊友中途斷線，其英雄會自動轉交給 AI 接手，戰鬥不中斷。
5. **同步開戰！**：
   - 房主按下 **`⚔ 開始討伐！`** 後，所有裝置同步進入 3D 戰場。
   - 戰鬥中自己操控的英雄技能組會顯示金色高亮 **`⭐ 你`**，隊友的英雄會顯示 **`👤 隊友名稱`** 並防誤觸鎖定。
   - 戰場上方提供一鍵快捷喊話（`⚡ 快打斷！`、`🛡 開護盾！`、`💚 要補血！`、`🎯 打小怪！`、`👍 漂亮！`），點擊即可即時通知全隊。

## What's in the game

- **3D Stylized Arenas & Showcases**: 3D isometric battlefields with hand-painted 1024px stylized PBR textures, animated water/spore/lava effects, 3D boss & hero models, and 3D home/map/hero showcases.
- **2 Chapters・6 Bosses**:
  - **Chapter 1 – Mist Forest (第一章・迷霧森林)**: Forest Stone Golem (森林石巨人), Spore Mushroom King (毒孢蘑菇王), Goblin Chieftain (哥布林大酋長).
  - **Chapter 2 – Lava Cavern (第二章・熔岩地穴)**: Lava Colossus (熔岩巨像), Flame Shaman (烈焰祭司), Magma Dragon (熔岩魔龍).
- **12 Heroes** covering all six roles (tank, fighter, assassin, mage, marksman, support), gender-balanced (6F / 6M).
- **1–5 Player WebRTC Co-op** with room codes, invite links, hero claiming, smart AI teammates, and quick battle pings.
- Each boss has 3 stars. Stars only pay out skill points; they never gate progress.
- Low-frustration design: losing still gives experience, and the result screen explains what went wrong. After 3 losses in a row to the same boss you can turn on Inspire (鼓舞) and Skill Hints (技能提醒).
- Settings (設定) let you change the sound volume, turn off strong effects (screen shake, flashes, ultimate cut-ins), and have attack skills cast automatically.
- 3 save slots, with a save code for moving progress between devices.

The characters, bosses, 3D textures and sounds are all original and generated in code (procedural 3D textures, inline SVG portraits, Web Audio SFX & dynamic battle BGM).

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

The live game is hosted at `https://kennyyytu0328.github.io/Game_ValorPartyBossRush/`.

To host your own fork:

1. In your repo go to Settings → Pages → Source, choose "Deploy from a branch", set Branch to `main` and the folder to `/ (root)`, then press Save.
2. After a minute or two the game will be live on GitHub Pages.

No build step is needed for deployment. Every asset uses a relative path, and vendor libraries (`three-slim.js`, `peerjs.js`) are pre-bundled as standalone ES modules.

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
src/net/          WebRTC co-op session, state serialization protocol, smart co-op AI, vendored PeerJS
src/save/         save storage, format validation, save codes
src/ui/           screens, 3D battle & showcase renderer, battle HUD/effects, Web Audio SFX & BGM
styles/           stylesheets
tests/            Vitest tests
tools/            dev server, vendor bundlers, single-file bundler, balance simulation
docs/superpowers/ design documents and implementation plans (in Chinese)
```

Development dependencies are Vitest (tests), esbuild (vendor & single-file bundling), Three.js (pre-bundled into `src/ui/3d/vendor/three-slim.js`), and PeerJS (pre-bundled into `src/net/vendor/peerjs.js`).

## License

[MIT](LICENSE)
