# Valor Party: Boss Rush

An original 3D stylized boss-rush party battler for kids aged roughly 10–15 and family co-op play. Pick five heroes, read the boss's tells, and use shields, heals and interrupts at the right moment. It is a static web app in plain HTML, CSS and JavaScript with no backend server required, designed for landscape phones, tablets, and laptops.

**Play online (GitHub Pages):** https://kennyyytu0328.github.io/Game_ValorPartyBossRush/

The game is **English-first** and also available in **Traditional Chinese (繁體中文)**. Use the **EN / 中文** switch on the title screen or in Settings; the choice is remembered on the device. On the first launch a browser set to Chinese opens in Chinese, and anything else opens in English. Where this README names something you see on screen, the Traditional Chinese label follows in parentheses.

## How to play

1. Pick 5 heroes for your party, and read the boss briefing before you set out.
2. In battle the heroes attack on their own. Your job is to tap skills at the right moment: defend, heal, interrupt.
3. Winning gives experience and skill points. Go back for missing stars, upgrade skills, and take on the next boss.

## Co-op Multiplayer (多人組隊)

Up to **5 players** can team up in real time directly on GitHub Pages — no backend server or installation needed. It uses browser **WebRTC P2P** (via bundled PeerJS): after a 1–2 second pairing handshake, devices on the same home Wi-Fi automatically communicate directly over your local network for ultra-low latency.

### How to play together (Home Wi-Fi or Remote)

1. **Open the game**: Every player opens https://kennyyytu0328.github.io/Game_ValorPartyBossRush/ on their phone, tablet, or laptop.
2. **Host creates a room**:
   - On the home screen (or map top bar), tap **Co-op** (`👥 多人組隊`) → enter a nickname → tap **Create Room** (`建立組隊房間`).
   - A **5-character room code** (e.g., `VP7K3`) appears. Share it via **Copy Code** (`📋 複製房號`) or **Copy Invite Link** (`🔗 複製邀請連結`).
   - The host picks the target boss and can swap the 5-hero squad via **Change Heroes** (`🔄 更換出戰英雄`).
3. **Guests join the room**:
   - Tap **Co-op** (`👥 多人組隊`) → enter a nickname and the 5-character room code → tap **Join Room** (`加入房間`), or simply open the host's invite link (`?join=CODE`).
   - **No local save is required** on guest devices.
4. **Claim heroes & smart AI fill**:
   - Click any of the 5 hero cards in the lobby to **claim or unclaim** control (each player can claim one or more heroes).
   - Unclaimed slots are automatically controlled by **Smart AI** (`🤖 智慧 AI`), which casts both basic skills and tactical ultimates (saving interrupts for interruptible casts, healing/shielding when HP is low or during boss nukes, and cleansing debuffs). The **host can still manually intervene** on AI slots during battle.
   - Works with 1 player + 4 AI too; if a guest disconnects mid-battle, their hero seamlessly reverts to AI so the fight never stalls.
5. **Start the fight**:
   - When the host taps **Start Battle** (`⚔ 開始討伐！`), all devices launch into the 3D arena in sync.
   - Your own hero skill groups are highlighted in gold (**You** / `⭐ 你`), while teammates' heroes show their name (**Teammate** / `👤 隊友名稱`) and are locked to prevent accidental clicks.
   - Use the one-tap quick ping bar (`⚡ 快打斷！`, `🛡 開護盾！`, `💚 要補血！`, `🎯 打小怪！`, `👍 漂亮！`) to coordinate with your squad in real time.

## What's in the game

- **3D Stylized Arenas & Showcases**: 3D isometric battlefields with hand-painted 1024px stylized PBR textures, animated water/spore/lava effects, 3D boss & hero models, and 3D home/map/hero showcases.
- **6 Chapters・18 Bosses**:
  - **Chapter 1 – Misty Forest (第一章・迷霧森林)**: Mossback Golem (森林石巨人), Sporecap King (毒孢蘑菇王), Goblin Warchief (哥布林大酋長).
  - **Chapter 2 – Lava Caverns (第二章・熔岩地穴)**: Magma Colossus (熔岩巨像), Ember Shaman (烈焰祭司), Magma Dragon (熔岩魔龍).
  - **Chapter 3 – Frozen Plains (第三章・寒霜雪原)**: Frostbite Yeti (寒霜雪怪), Frost Lich (冰霜巫妖), Everfrost Wyrm (永凍冰龍).
  - **Chapter 4 – Void Abyss (第四章・虛空深淵)**: Abyss Gargoyle (深淵石像鬼), Abyss Assassin (深淵暗殺者), Void Mage (虛空法師).
  - **Chapter 5 – Sky Temple (第五章・天空神殿)**: Temple Sentinel (神殿守衛石像), Stormhawk Knight (風暴鷹騎士), Fallen Angel (墮落天使).
  - **Chapter 6 – Sunken Ruins (第六章・深海遺跡)**: Giant Coral Crab (珊瑚巨蟹), Abyssal Siren (深海女妖), Abyss Leviathan (深海巨獸).
- **20 Heroes** covering all six roles (tank, fighter, assassin, mage, marksman, support), gender-balanced (10F / 10M).
- **1–5 Player WebRTC Co-op** with room codes, invite links, hero claiming, smart AI teammates, and quick battle pings.
- Each boss has 3 stars. Stars only pay out skill points; they never gate progress.
- Low-frustration design: losing still gives experience, and the result screen explains what went wrong. After 3 losses in a row to the same boss you can turn on Inspire (鼓舞) and Skill Hints (技能提醒).
- Settings (設定) let you change the sound volume, turn off strong effects (screen shake, flashes, ultimate cut-ins), and have attack skills cast automatically.
- 3 save slots, with a save code for moving progress between devices.
- Installable on phones (Add to Home screen): a landscape phone layout with no page scrolling, and solo play works offline once the game has been opened.

The characters, bosses, 3D textures and sounds are all original and generated in code (procedural 3D textures, portraits photographed from the 3D models, inline SVG minion art, Web Audio SFX & dynamic battle BGM).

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
npm run test:balance
```

`npm test` runs in seconds. The balance simulations (win-rate targets for Normal and Hard) live in `tests/balance/` and run only with `npm run test:balance`, on two workers; it takes a long time, so run it after balance tuning or before merging a balance change.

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

No build step is needed for deployment. Every asset uses a relative path, and vendor libraries (`three-slim.js`, `peerjs.js`, `qrcode-generator.js`) are pre-bundled as standalone ES modules.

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

- Heroes: `src/data/heroes.js`; their avatars are photos of the 3D models (`assets/hero-*.webp`), styled in `src/ui/3d/hero-styles.js`.
- Bosses and minions: `src/data/bosses.js`. Minion art is in `src/data/art/enemies.js`; boss avatars are photos of the 3D models (`assets/boss-*.webp`), both kinds of photo are remade with `npm run avatars` after a model changes.
- Enumerations such as roles, effects and statuses are in `src/data/vocab.js`; experience and growth constants are in `src/data/progression.js`.

After a change, run `npm test` first (`src/data/validate.js` checks the data structure, and there are also tests for skill cooldowns and hero gender balance), then run `npm run sim` for a balance simulation, and `npm run test:balance` after a balance change.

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

Development dependencies are Vitest (tests), esbuild (vendor & single-file bundling), Three.js (pre-bundled into `src/ui/3d/vendor/three-slim.js`), PeerJS (pre-bundled into `src/net/vendor/peerjs.js`), qrcode-generator (pre-bundled into `src/ui/share/vendor/qrcode-generator.js` for the share card's QR code), and jsQR (tests only: decodes the QR code back to check it scans).

## License

[MIT](LICENSE)
