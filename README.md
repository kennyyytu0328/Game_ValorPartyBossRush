# 勇氣小隊:魔王討伐(Valor Party: Boss Rush)

給國小高年級到國中生的原創魔王連戰遊戲。純靜態網頁(HTML / CSS / JS),沒有後端、沒有執行期套件,主要在平板橫向遊玩。

## 怎麼玩

1. 選 5 位英雄組成小隊,先看魔王情報再出發。
2. 戰鬥中英雄會自動攻擊,你負責在對的時機點技能(防禦、治療、打斷)。
3. 打贏拿經驗與技能點,回頭補星星、升級技能,挑戰下一隻魔王。

## 本機執行

```
npm install
npm run dev
```

開 http://127.0.0.1:5173/ 即可(只綁本機;要讓同網路的平板連線可加 `-- --host`)。

## 測試

```
npm test
npm run test:coverage
```

## 打包成單一檔案

```
npm run bundle
```

產出 `dist/valor-party.html`(樣式與程式都內嵌),可直接點兩下用瀏覽器開啟,也能用隨身碟或訊息傳給別人。`dist/` 不會進版本控制。

## 部署到 GitHub Pages

1. 把專案推到 GitHub。
2. Settings → Pages → Source 選「Deploy from a branch」,Branch 選 `main`、資料夾選 `/ (root)`,按 Save。
3. 等一兩分鐘,網址是 `https://<帳號>.github.io/<倉庫名稱>/`。

不需要建置。所有資源都用相對路徑,所以子路徑網址可以正常運作。

注意:發佈到 GitHub Pages 後,任何知道網址的人都能開啟遊戲。專案裡沒有個人資料,也沒有任何金鑰或密碼。

## 在平板上使用

- iPad(Safari):開啟網址 → 分享 → 加入主畫面。
- Android(Chrome):選單 → 加到主畫面 / 安裝應用程式。

用網址(GitHub Pages 或區域網路)加入主畫面後會以全螢幕開啟;單一檔案版沒有這個效果,只能在瀏覽器裡玩。請把裝置橫放。

已知限制:

- iOS 不使用 SVG 的主畫面圖示;要在 iPad 上有正式圖示,需要另外做一張 PNG(例如 180×180)並改 `index.html` 的 `apple-touch-icon`。
- 開發期間沒有實機測試平板的觸控與「加入主畫面」,第一次上線前請在實機走一遍。

## 存檔

- 存檔放在各裝置瀏覽器自己的儲存空間,不同裝置不會自動同步。
- GitHub Pages 網址、區域網路網址和單一檔案版,各自有獨立的存檔(瀏覽器把不同網址視為不同地方),彼此不會自動同步。
- 要換裝置,或在這三種玩法之間搬進度,用「設定」裡的存檔碼:在舊的地方匯出,在新的地方的存檔位匯入。
- iPad 的 Safari 可能清除久未使用的網站資料。請加入主畫面,並定期備份存檔碼。

## 新增英雄與魔王

資料都在 `src/data/`:

- 英雄:`src/data/heroes.js`;圖在 `src/data/art/heroes.js`。
- 魔王與小怪:`src/data/bosses.js`;圖在 `src/data/art/enemies.js`。
- 職業、效果、狀態等列舉在 `src/data/vocab.js`;經驗與成長常數在 `src/data/progression.js`。

改完先跑 `npm test`(`src/data/validate.js` 會檢查資料結構,技能冷卻與英雄性別平衡也有測試),再用 `npm run sim` 做平衡模擬。
