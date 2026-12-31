# 已知問題 — 已結案項目（resolved）

> 本檔為 `known-issues/README.md` 已結案項目之存放處（2026-12-06 拆分）。**保留原編號、不重編**，故編號不連續屬正常；未結案項目與新增待辦見 [`README.md`](README.md)。
>
> 各項內容與拆分前一致，僅第 5 項殘句依規格書現況更正、第 6 項跨檔引用補明所在檔名；第 23 項於 2026-12-06 查證後結案（狀態改為已解決、補「處理結果」、原「待辦」移除）；第 19 項於 2026-12-06 改由 Resend 寄信並完成實機驗收後結案（自 `README.md` 移入本檔、狀態改為已解決、補「處理結果」、原「驗收前權宜方式」與「待驗收事項」移除）；第 22 項（奧剛塔手作課）於 2026-12-09 工作坊遷入 CMS 且人類實測後台通過後結案；另一個第 22 項（星靈放映室頁首簡介與 meta 文案）於 2026-12-31 隨第三輪 CMS 遷移結案——因原 `README.md` 拆分後曾另開同名編號 22，依「保留原編號、永不重編」規則，本檔保留兩筆第 22 項並以完整標題區分。

## 1. 固定循環課程價格不一致

- **狀態**：✅ 已解決（2026-09-29 由業主定案）
- **影響位置**：首頁與「活動與課程」頁
- **說明**：原首頁文案顯示「包 4 堂 1800 元」與部分課程頁「包月四堂 2000 元」存在前後矛盾，且單堂收費語意不夠明確。
- **處理結果**：業主正式定案——固定循環課程統一為每期 **4 堂 2000 元**（採包月制，必須以月為單位報名，不開放單堂單堂上課）。已同步更新 `decisions.md`（DEC-005）、`content-inventory.md`、首頁及活動課程頁面。
- **後續補充（2026-11-16）**：「不開放單堂」指小班制。生命靈數、占星、偉特塔羅另可一對一教學（見 DEC-005），兩者不衝突。

## 2. LINE 社群卡片連結待補

- **狀態**：✅ 已解決（2026-09-29 由業主定案）
- **影響位置**：全站頁尾（Footer）
- **說明**：原頁尾包含 4 張 QR Code 卡片（包含待補邀請連結之 LINE 社群卡片）。
- **處理結果**：業主正式定案——移除頁尾所有 QR Code 大卡片，簡化為 5 大社群 Favicon 圖示按鈕（Instagram、Facebook、Threads、LINE、YouTube），並將 Google Map 地標導航連結移至左方地址按鈕。原待補之 LINE 社群卡片已隨版面重構一併移除，關閉此項待辦。

## 4. 全站 OG 分享圖檔案曾缺失

- **狀態**：✅ 已解決（2026-11-13）：ComfyUI 生成底圖＋程式疊字，上架 `public/assets/common-b-og-image-v1.jpg`，Layout 預設值改指向此檔並輸出完整網址；格式採 JPG 之理由見 DEC-091。
- **影響位置**：全站各頁（`src/layouts/Layout.astro` 預設 `ogImage = '/assets/common-b-og-image-v1.jpg'`）
- **說明**：各頁面未個別傳入 `ogImage`，原共用預設圖檔不存在，社群平台（LINE／Facebook）抓取分享縮圖時會 404。
- **處理結果**：已產出 1200×630 品牌 JPG，並上架至 `public/assets/common-b-og-image-v1.jpg` 與 `design-assets/sd-assets/`。Layout 以此為預設值，透過完整絕對網址輸出 `og:image` 與 `twitter:image`；JPG 是全站 WebP 規範的唯一例外（DEC-091）。

## 5. 許願池 SSR fallback 與試算表最新課程清單未同步

- **狀態**：✅ 已解決（2026-10-07，DEC-038）
- **影響位置**：`src/pages/wishlist.astro`（原 `wishlistCourses` SSR fallback，已移除）
- **說明**：2026-10-07 部署驗收時，試算表課程已由 6 門擴充為 8 門且課名全面更新（業主持續編輯中），SSR 寫死的 6 門 fallback 首屏即過期。
- **處理結果**：不做追蹤同步，改從根本移除寫死內容——SSR 改為骨架卡佔位（`data-wish-skeleton`），課程卡片全部由前端 clone 模板動態建立；API 初始載入失敗時顯示「許願池暫時連線異常」錯誤區塊（`#wish-error`），不顯示過期資訊（DEC-038）。殘留：`docs/specs/course-wishlist-plan.md` 內 `1~6` 編號敘述與配色白名單表（§二.2）建議領域範例仍沿用早期 6 門佔位課名，待業主清單定稿後校訂；原稱「目前使用課程」欄已不在規格書內。

## 6. 網站無 404 頁面，nginx 以首頁作為錯誤網址 fallback；靜態資產長快取

- **狀態**：✅ 已解決（2026-11-14 部署至 VPS 並通過線上驗證）：第 1 點已改；第 2 點評估後維持現狀（2026-10-20 VPS 現況調查發現，DEC-073）
- **影響位置**：`src/pages/404.astro`、`nginx/starwoven.conf`（`location /`、`error_page`、靜態資產快取）、`scripts/deploy.sh`（結構檢查）
- **說明**：
  1. 線上 nginx 之 `location /` 原為 `try_files $uri $uri/ /index.html`，任何錯誤網址皆回傳首頁且狀態碼 200（SEO 上屬 soft 404，訪客也無從得知連結失效）。DEC-073 nginx 整併時為避免於業主會議前改變既有頁面表現而刻意保留；此理由已不存在，且未寫入 DEC。
  2. 線上靜態資產快取為 `expires 1y`＋`immutable`，套用於所有圖片（含檔名不帶 hash 之 `public/assets/`）。同名覆蓋時訪客最長一年看不到新圖。
- **處理結果**：
  1. 新增 `src/pages/404.astro`（`noindex`，build 輸出 `404.html`；文案為開發者草擬之功能性文字）。nginx 改為 `try_files $uri $uri/ =404;`＋server 層 `error_page 404 /404.html;`，並以 `location = /404.html { internal; }` 使直接造訪 `/404.html` 亦回 404。AI location 自訂了 `error_page`、不繼承 server 層設定，且未開 `proxy_intercept_errors`，端點回應照原樣穿透。`deploy.sh` 結構檢查新增 `dist/client/404.html`。舊站在 Canva 網域，本站無其他舊網址依賴首頁 fallback（`/reiki`、`/akashic` 已有 301）。
  2. **維持 `/assets/` 1 年＋`immutable`，不縮短**：`public/assets/` 一律依命名規則帶版本號（`_v1`、`_v3`，`AGENTS.md` 列為強制），版本號即等同 hash，長快取為此類資產的標準做法；縮短只會讓回訪者重新驗證圖片，換來的僅是違規同名覆蓋時的保險。**換圖必須升版號**之規則不變，nginx 註解保留提醒。
- **部署注意**：`deploy.sh` 不同步 nginx 設定，須於 VPS 手動執行 `cp nginx/starwoven.conf /etc/nginx/sites-available/starwoven && nginx -t && systemctl reload nginx`（先備份現行 vhost 並 diff 核對）。部署後驗證（皆用 GET；`curl -I` 為 HEAD、取不到內容，不可用來確認頁面）：
  - `curl -s -o /dev/null -w '%{http_code}\n' https://starwoven.xyz/no-such-page` 為 `404`，且 `curl -s https://starwoven.xyz/no-such-page | grep -c '這顆星星不在星圖上'` 大於 0（確認是品牌 404 頁，不是 nginx 預設錯誤頁）。
  - 同法確認 `/about` 與 `/about/` 為 `200`、`/reiki` 為 `301`、直接造訪 `/404.html` 為 `404`。
- **文案**：404 頁文案為開發暫擬，待業主確認，見 `README.md` 第 17 項。

## 8. 活動與課程頁深色模式切換過渡期白底白字與 WCAG AA 對比度未通過

- **狀態**：✅ 已結案（2026-11-14）：第 1 點暫不處理；第 2、3 點與「後續」已解決，見下方處理方式（2026-10-26 審查回饋發現）
- **影響位置**：`src/pages/courses.astro`（活動與課程頁面）
- **說明**：
  1. **主題動態切換過渡（Transition Timing）**：
     全站卡片配置了 `transition-all duration-300` / `transition-colors duration-300`。點擊 Navbar 主題切換按鈕的一瞬間（$t=0\text{ ms}$），`<html>` 即刻加入 `.dark` 類別，部分未具 transition 的文字瞬間轉為深色白字（如 `#ffffff`、`dark:text-white/85`），但卡片背景與頁面主背景仍在進行 300ms 平滑漸變（仍停留在淺色 `#EAF3F8` 與 `bg-white/85`）。此時自動化測試（如 axe、Playwright）或瞬間視線會捕捉到「白字疊在淺色背景上」，對比度低至 1.01:1。
  2. **既有色彩對比度（WCAG AA 4.5:1）**：
     即使等待 300ms 動畫結束（背景已轉為深紫夜空 `#2E2A4F`），axe 仍會回報約 31 處色彩對比度未達 WCAG AA 4.5:1 標準：
     - 主題行動按鈕配白字：`bg-[#80A9D4] text-white`（對比度約 2.45:1，如「報名交流會」、「私訊報名」、「點選報名詢問」）。
     - 週一至週六粉彩星期彩標：`#80A9D4`、`#9880B8`、`#58A497`、`#E08D5B` 等底色搭配白字（對比度約 2.5~3.5:1）。
     - 深色次要文字：`dark:text-white/50`（對比度約 3.8:1，如「採包月小班制・滿班即止」）、`dark:text-[#8FB8E8]` 老師標籤等。
- **處理方式**：
  1. ~~切換主題時可暫時掛載 `disable-transitions` 類別（於主題切換腳本中暫時關閉過渡），避免自動化工具或快速切換時出現暫態白底白字。~~ **暫不處理**（2026-11-13）：實際操作肉眼幾乎察覺不到，主要是自動化工具在切換瞬間才抓得到；而修正會讓切換主題失去 300ms 漸變、改為瞬間換色。除非業主或使用者反映，否則維持現狀。
  2. ~~微調淡藍按鈕（`#80A9D4`）與各星期標籤的字體顏色（改採深色字體以達 4.5:1），或將深色模式下的按鈕背景適度調深。~~ ✅ 已解決（2026-11-14，開發者以並排預覽比較後採方案 A）：
     - **按鈕（全站）**：月光藍實心底一律改配深夜空色字 `#2E2A4F`（5.48:1），懸停底色由加深 `#6b97c4` 改為變淡 `#9DBDE0`（6.91:1）。範圍為 `CTAButton`（primary／nav／hero，星芒圖示改隨文字色）、許願池卡片按鈕與錯誤重整按鈕、塔羅與占星抽卡之開始與重試按鈕、課程頁「私訊報名」、交流會「參加費用」標示，以及循環課程報名按鈕與塔羅／占星「再抽一次」次要按鈕（`.tarot-secondary-btn`／`.ac-secondary-btn`，頁內 `<style>`）的懸停態。未改月光藍品牌色本身。
     - **星期標籤**：改為不透明淡色底＋同色系深字＋原色 1px 細框（`ring-1`），六色皆約 4.6:1；疊在照片上亦清楚。
  - **後續**（非本項原列範圍）✅ 已解決（2026-11-14）：
     - **淡藍文字（全站）**：淺色模式需閱讀之 `#80A9D4` 文字（2.46:1）改為同色相中藍 `#376CA3`（白底 5.47:1、`#EAF3F8` 底 4.87:1），共約 40 處，含各頁小標題、部落格分類／日期／連結與內文連結懸停色、課程頁老師標籤與手風琴標題、塔羅／占星牌位名稱與「再抽一次」按鈕字框、標題懸停色，以及塔羅結果「正位」標籤（原 `#4f7fae`）。深色模式 `#8FB8E8` 已達標，未改。
     - **刻意保留淡藍**：圖示（含 `CategoryIcon` 預設值）、`aria-hidden` 或純裝飾之 ✦／✧、牌面大符號（旁有牌名文字）、框線與底線等非文字元素。（部落格精選文章分類名稱原疊於封面圖上而暫留淡藍，已隨第 15 項處理。）
     - `CTAButton` 未使用之 `outline` 變體已移除；許願池卡片「✓ 已開課」狀態改深夜空字（約 4.6:1）。
  3. ~~將深色次要弱化文字（`dark:text-white/50`）提升至 `dark:text-white/70` 以上，確保通過 WCAG AA 檢測。~~ ✅ 已解決（2026-11-13）：「採包月小班制・滿班即止」、交流會照片說明、「採單場預約報名制」、工作坊費用備註（`feeNote`）、「報名費用」五處，深色統一 `dark:text-white/70`（卡片上約 5.8:1）；淺色同批文字原 `text-[#3A3A3A]/60` 亦僅約 3.5:1，一併改為 `/75`（約 5.3:1）。分隔符「｜」屬裝飾，維持原狀。

## 9. 型別檢查（`astro check`）未納入專案、缺 Node 型別定義

- **狀態**：✅ 已解決（2026-11-13）：devDependencies 新增 `@astrojs/check`、`typescript@^6`、`@types/node@^24`，新增 `npm run check`；`npm ci` 後為 0 errors、0 warnings、0 hints（`src/content.config.ts` 之 `z` 已改自 `astro/zod` 匯入，原 `astro:content` 匯出將於 Astro 8 移除）。`imgWorkshopBazi` 已刪除。屬工具調整，未立 DEC；TypeScript 固定 6 之理由記於 `AGENTS.md` Commands。
- **影響位置**：`package.json`（devDependencies、scripts）；回報錯誤之檔案為 `src/lib/ai/server/quota.ts`、`src/lib/ai/server/http.ts`（`Buffer`）、`src/pages/api/tarot/reading.ts`、`src/pages/api/astro-cards/reading.ts`（`node:crypto`）
- **說明**：
  1. 專案未宣告 `@astrojs/check`，`npx astro check` 會要求臨時安裝，各次執行環境不一致，過去 DEC 記錄之「0 errors」無法在乾淨環境重現。
  2. 以臨時套件執行（`npx -p @astrojs/check -p typescript@^6 astro-check --root .`）時，升級前後皆為 4 errors，全部是找不到 `node:crypto`／`Buffer` 之型別——專案未安裝 `@types/node`。**不影響建置與執行**（`npm run build` 不做型別檢查），但型別檢查結果失去參考價值，真正的型別錯誤可能被淹沒。
  3. `@astrojs/check` 0.9.x 之 peer 為 `typescript ^5 || ^6`，**不支援 TypeScript 7**；未指定版本時 npm 會取 7 而安裝失敗（ERESOLVE）。
  4. 另有 1 則警告：`src/pages/courses.astro` 之 `imgWorkshopBazi` 宣告未使用（八字體驗下架後殘留）。
- **處理方式**：
  1. devDependencies 新增 `@astrojs/check`、`typescript@^6`（待 `@astrojs/check` 支援 7 再升）、`@types/node`（版本對應 VPS Node 主版本 24）。
  2. `package.json` 新增 `"check": "astro check"`，確認乾淨環境（`npm ci` 後）為 0 errors，並於 `AGENTS.md` Commands 補上 `npm run check`。
  3. 視需要清除 `imgWorkshopBazi` 等未使用變數。
  4. devDependencies 不影響 VPS：`deploy.sh` 之 `/opt/starwoven-app` 以 `npm ci --omit=dev` 安裝；但 repo 目錄之 `npm ci` 會一併安裝，build 時間略增。

## 10. 身心靈療癒新項目（天使靈氣、亢達里尼靈氣）服務資料與老師專業領域待補

- **狀態**：✅ 已解決（2026-11-12 業主提供資料）
- **影響位置**：`src/pages/services.astro`（`services` 陣列服務-H／服務-I）、`src/pages/about.astro`（古古專業領域）、`docs/content-inventory.md`（第 1.2、2.1a、2.2、4.3 節）
- **說明**：首頁「身心靈療癒／一對一體驗」卡片列出「天使靈氣」「亢達里尼靈氣」，但命理服務頁原無對應卡片，DEC-089 先以佔位卡片上架，待業主提供資料。
- **處理結果**：業主確認兩項各自獨立成服務，預約形式與收費比照「靈氣與光調頻」（工作室面對面療癒，30分鐘 800元 · 60分鐘 1500元，無超時規則）；天使靈氣由古古、亢達里尼靈氣由學長提供。服務頁移除佔位標示；關於我們頁古古專業領域補上「天使靈氣」（學長原已列「亢達里尼靈氣」）。兩張卡片插圖已於 2026-11-13 上架（服務-H／服務-I，見 `docs/image-prompts.md`）。
- **後續**（2026-11-14）：業主確認靈氣類服務皆可通話語音遠端，兩項預約形式改為「通話語音療癒／面對面療癒（工作室）」，收費不變。

## 11. 首頁不再出現「實體交流會」字樣，待業主確認是否需要補回

- **狀態**：✅ 已解決（2026-11-12 業主指示）
- **影響位置**：`src/pages/index.astro`（`coreServiceCards` 第 3 張「課程與活動」）、`src/pages/courses.astro`（`courseSections` 與專區標題）
- **說明**：DEC-089 改版後首頁第 3 張卡片項目為「循環課程、體驗課程、主題工作坊」，不再列出交流會；且與 `/courses` 分類按鈕（固定循環課程／實體交流會／主題體驗課程）用詞不一致。
- **處理結果**：業主指示兩頁統一為「循環課程／實體交流會／主題工作坊」。首頁「體驗課程」改為「實體交流會」；`/courses` 分類按鈕與專區標題同步更名（錨點 `#recurring`、`#meetup`、`#workshops` 不變），DEC-088 已改寫。

## 12. 占星循環班「舊生複訓 1.5 小時 300 元」語意待業主確認

- **狀態**：✅ 已解決（2026-11-12 業主確認）
- **影響位置**：`src/pages/courses.astro`（`recurringCourses` 占星循環班之 `extraNotes`）、`docs/content-inventory.md` 第 3.2 節
- **說明**：業主指示原文為「占星循環課可以加上 複訓1.5小時300元」，頁面備註寫作「舊生複訓：1.5 小時 300元」，其中「僅限舊生」為開發者依語意判斷。
- **處理結果**：業主確認現行文字無誤，維持不變。此定價相對其他課程偏低，為業主刻意之商業取捨，非誤植，日後勿當作錯誤「修正」。

## 14. 「靈氣與光調頻」更名為「臼井靈氣」後之連帶事項待業主確認

- **狀態**：✅ 已解決（2026-11-14）
- **影響位置**：`src/pages/services.astro`（服務-E）、`src/pages/index.astro`（`coreServiceCards` 第 2 張「身心靈療癒」）、`src/pages/about.astro`（古古專業領域）
- **說明**：業主指示將服務-E「靈氣與光調頻」更名為「臼井靈氣」，已更名。下列兩項暫維持原狀：
  1. **首頁「光的課程」失去對應服務卡**：首頁身心靈療癒卡片列「臼井靈氣」「光的課程」，原本皆可對應「靈氣與光調頻」；更名後「光的課程」在服務頁無對應卡片，違反 DEC-089「首頁項目在服務頁須有對應卡片」。待業主決定首頁移除此項，或另立「光的課程」服務卡。
     ✅ 2026-11-14 首頁改列「靈擺調頻」取代「光的課程」（開發者代業主決定，業主如有異議再改）。「光的課程」屬課程而非一對一服務（課程頁有「光與阿卡西紀錄」）；「光」的意涵已由服務頁身心靈療癒分類說明「以下服務皆包含脈輪檢測與光的輔助」涵蓋。
  2. ~~**古古列為臼井靈氣調頻師，但關於我們頁未列此專長**~~ ✅ 已解決（2026-11-13）：古古保留於服務-E，關於我們頁專業領域補上「臼井靈氣」。

## 15. 部落格精選文章：無封面時之版面文字疊在封面圖上

- **狀態**：✅ 已解決（2026-11-14；同日截圖檢查淡藍文字時發現之既有問題）
- **影響位置**：`src/pages/blog/index.astro`（精選文章卡片左側封面區，約第 86～110 行）
- **說明**：封面區內的分類名稱（右上）與日期／預估閱讀時間（底部）原為「無封面圖」時的佔位版面，但有封面圖時仍一併輸出，以半透明疊在圖片上，深色封面上幾乎看不清；且與右側內容區重複顯示同一資訊。
- **處理結果**：比照一般文章卡片（有封面只顯示圖片），精選卡片有 `coverImage` 時不輸出分類名稱與日期／閱讀時間兩列，封面上只留「精選專文」徽章（深底黃字，疊圖仍清楚）；資訊改由右側內容區呈現。無封面時之分類名稱底色為淺色漸層，改為中藍 `#376CA3`（同第 8 項）。目前 5 篇文章皆有封面，無封面版面僅為備援。

## 16. 全站顏色直接寫死色碼，未使用語意化顏色變數

- **狀態**：✅ 已結案（2026-11-14）：第一、二階段皆完成（2026-11-14 處理第 8 項時記錄）
- **影響位置**：全站 `src/pages/`、`src/components/`、`src/layouts/`、`src/scripts/`；`src/styles/global.css`
- **說明**：
  1. 顏色原本幾乎都以色碼寫在各處 class 或頁內 `<style>`（如 `text-[#80A9D4]`），全站約 1,080 處、94 種色碼，其中前 5 個品牌色佔約 73%。同一色碼兼作文字、圖示、框線、裝飾等不同用途，換色時須逐處判斷用途。第 8 項改淡藍文字時，即須在 9 個檔案、近 70 處中人工區分文字與圖示，並曾漏改一處深色模式設定（靠審查發現）。
  2. `global.css` 之 `@theme` 原已定義顏色變數、`:root` 另有 `--star-dark` 等，但全站使用次數為 0。
- **處理方式**：
  1. **第一階段：只換名字、不改用途** ✅ 已完成（2026-11-14）。
     - 11 個品牌色改以名稱引用，唯一定義處為 `global.css` 的 `@theme static`：`star-indigo-dark`、`star-indigo`、`dark-card`、`moon-blue`、`accent-blue`、`accent-blue-soft`、`accent-blue-deep`、`light-bg`、`ink`、`ink-light`、`star-gold`。共約 900 處（class 836、頁內 `<style>` 65、課程頁分類圓點行內樣式 2），含 `src/scripts/` 內之 class 字串。
     - 清除未使用之舊變數：`:root` 的 `--star-dark`／`--star-accent`／`--bg-inner`，`@theme` 的 `star-indigo-light`、`light-card`、`text-muted`；`text-dark`／`text-light` 更名為 `ink`／`ink-light`。
     - 驗收：14 個路由 × 淺／深色 × 桌機／手機共 56 張整頁截圖前後比對，40 張完全相同，16 張僅 6～41 個像素相差 1/255（半透明色由編譯期換算改為瀏覽器 `color-mix` 計算之捨入差，肉眼不可見）；另逐條比對編譯後 CSS 規則（含懸停、深色、腳本動態套用之樣式），顏色值全數相同。
     - **未納入**（仍為寫死值，約 170 處）：第三方品牌色（LINE、Google 等）、許願池粉彩漸層、星期標籤六色、各式一次性漸層色；以 `rgba()` 寫的品牌色陰影／光暈（約 25 處，主要在塔羅與占星頁 `<style>`）；SVG 屬性內之色碼。
  2. **第二階段：收斂深淺層級並語意化** ✅ 已完成（2026-11-14）。開發者同意以可維護性優先，外觀「類似即可」，不要求與原本完全相同。
     - **文字**：新增 `text-heading`／`text-body`／`text-muted`／`text-emphasis`，淺色／深色自動切換，共 232 處。原本內文灰字 10 種、深色白字 11 種深淺收為內文與次要兩級。原 60%～70% 灰字與 50%～60% 白字一律提高至次要文字級（淺 75%／深 70%），第 8 項僅修課程頁之對比度問題因此全站一併解決。
     - **框線**：新增 `border-line`／`border-line-strong`，共 108 處（原淡藍框線 11 種深淺；灰框與深夜空淡框亦併入）。
     - **底色**：新增 `bg-card`／`bg-card-soft`／`bg-card-solid`／`bg-tint`，共 76 處。
     - **近黑紫色**：16 種色碼收為 `night`、`night-deep` 兩個新色名，其餘併入既有 `dark-card`、`star-indigo-dark`、`star-indigo`，共 32 處。
     - 結果：`src` 內 `dark:` 寫法由 696 處降為 280 處；寫死色碼由 81 種降為 65 種（餘為第一階段所列未納入者）。
     - 驗收：56 張整頁截圖前後比對，版面尺寸全數相同（無位移）；顏色差異多在 10/255 以內，最大 41/255（原較淡之次要文字變清楚處），抽查並排圖無突兀。`npm run build` 成功、`npm run check` 0 errors。
     - **刻意未收**（維持逐處指定）：標題於深色模式用月光藍／星金者、圖示色（`text-accent-blue dark:text-moon-blue`，22 處）、恆為淺底或深底之元件上的字、`bg-light-bg`／`bg-ink/10` 等內嵌區塊底、懸停態。兩個相近的藍（`accent-blue`／`moon-blue`）未合併。
     - 若業主對外觀有意見：第二階段為單一 commit，可整筆還原而不影響第一階段。

## 19. 星靈扭蛋 Apps Script 表單通知信寄送失敗

- **狀態**：✅ 已解決（2026-12-06；表單通知信改由 Resend 寄送並完成實機驗收）
- **影響位置**：`scripts/gacha-apps-script.gs` 之 `onFormSubmit`／`sendNotificationEmail`；Google 表單 A／B／C 的操作結果通知。
- **說明**：原操作帳號為以 Yahoo 信箱註冊的 Google 帳號，寄信時遭 Yahoo 以 `554 5.7.9` 拒收，原因為寄件網域未通過 DMARC 驗證；改用家人 Gmail 測試仍未成功。`starwoven.xyz` 之 DNS 已搬至 Cloudflare、Resend 網域已 Verified（SPF／DKIM／DMARC 實測全 pass），故通知信改由 Resend API 寄送（寄件人 `星靈織語 <noreply@starwoven.xyz>`；金鑰置於 Apps Script 指令碼屬性 `RESEND_API_KEY`，由人類保管與填入）。原 `MailApp` 寄信路徑已移除，不保留備案。寄信失敗（缺金鑰、HTTP 非 2xx、例外）只記錄於 Apps Script「執行項目」，不影響表單寫入與發碼結果。
- **處理結果**：
  1. **程式**（`scripts/gacha-apps-script.gs`，website `9f540be`）：新增 `sendNotificationEmail`，以 `UrlFetchApp` 呼叫 Resend API（`POST https://api.resend.com/emails`），金鑰只從指令碼屬性 `RESEND_API_KEY` 讀取；純文字信，內文末尾附「此信由系統寄出，請勿直接回覆。」；失敗僅記錄於「執行項目」、不拋例外、不自動重試。
  2. **文件**（`docs/specs/gacha-plan.md` v0.14）：全檔寄信敘述同步改為 Resend／電子郵件，移除過時之 Gmail 寄信額度描述（改為 Resend 免費方案每日 100 封、每月 3,000 封），新增第十一節第 5 小節「Resend 寄信設定」（金鑰名稱 `apps-script-gacha`、權限 Sending access／僅限 starwoven.xyz、金鑰遺失或外洩之處置、改版後須重新授權、失敗處理）。
  3. **實機驗收**（2026-12-06）：舊 Apps Script 專案已刪除，人類於同一試算表重建專案——貼入新版程式、設定指令碼屬性 `RESEND_API_KEY`、授權、重建 `onFormSubmit` 觸發器、以「新增部署作業」產生新 `/exec` 網址；本機與 VPS `.env` 之 `PUBLIC_GACHA_API_URL` 已更新並完成程式部署（website `9f540be`）。表單 A／B／C 皆收到 Resend 通知信（含 Yahoo 信箱，內文末尾附「此信由系統寄出，請勿直接回覆。」）；線上兌換正常，一次性碼重複兌換回同一抽獎編號。
  4. **觀察**：先前單次測試中 Outlook（Hotmail）曾將信件分類為垃圾郵件（SPF／DKIM／DMARC 皆 pass，研判為新網域信譽所致）；本次驗收未以 Outlook 帳號送表單。

## 22. 奧剛塔手作課課程文案待業主確認

- **狀態**：✅ 已解決（2026-12-09；工作坊改由 CMS 維護，原文案隨內容搬入後台）
- **影響位置**：`src/pages/courses.astro`（原 `workshops` 陣列，2026-12-09 改讀 CMS collection）、`src/components/courses/workshop-section.astro`、`docs/content-inventory.md` 第 3.4 節。
- **說明**：時間、費用、名額、截止日取自業主海報，講師（黎夢）由開發窗口告知。課程簡介、學習重點、適合對象與「療癒手作」標籤為開發者依海報草擬；實際製作流程不明，故文案不描述上課流程（如自選水晶、樹脂封存、可否帶回），只沿用海報原句「親手製作專屬於你的奧剛塔」。
- **處理結果**：
  1. 2026-12-09 起該筆工作坊內容與宣傳海報改由 Sveltia CMS 維護（正本在內容 repo `workshops/`），頁面改讀 CMS collection；原頁面內的草擬文案依人類決定視為採納並原樣搬入內容檔（`workshops/orgonite.md`，含 `order: 1`），海報以位元組複製至 `workshops/images/`。頁面顯示與搬遷前一致（僅海報改走 `astro:assets` 最佳化並產生 `srcset`）。
  2. 本項待確認的「課程文案」改由編輯者在後台自行維護；文案若要修改，於後台改後發布即可，不再回寫本文件。
  3. 2026-12-09 人類於真實後台實測通過（媒體二選一、Shorts 網址限制、學習重點上限、檔名不可改、拖曳排序、刪光後的籌備句），操作方式見 `docs/ops/editor-guide-courses.md`。

## 22. 星靈放映室（`/videos`）頁首簡介與 meta 文案待業主確認

- **狀態**：✅ 已解決（2026-12-31；業主已同意版型，開發窗口決定沿用現有文字定稿）
- **影響位置**：`src/pages/videos.astro`、`docs/content-inventory.md` 第 10 節
- **說明**：影片頁「星靈放映室」第一步版型的頁首簡介與 meta description 為開發者草擬之描述性文字（不含價格、次數或效果等對訪客的承諾）；頁內原 3 支示範長片與 6 支短影音標籤僅供版型確認。
- **處理結果**：
  1. 業主已同意影片頁版型；開發窗口於 2026-12-31 決定頁首簡介與 meta description 沿用現有文字即視為定稿，日後業主要改再另外提出。
  2. 第三輪 CMS 遷移的程式、內容搬遷與文件已於本機完成（移除原 3 支示範長片、將 6 支短影音遷入內容 repo `videos/`、移除 `noindex` 並加入導覽列 DEC-093，同步移除 `docs/content-inventory.md` 第 10 節的待確認標記）；真實後台實測、push、部署與切換尚待人類執行。詳見 `docs/specs/home-videos-cms-plan.md` 第六、七節。

## 23. OpenAI 生成圖之商用授權條款待確認

- **狀態**：✅ 已解決（2026-12-06；已查證 OpenAI 條款與台灣智慧財產局見解，兩張圖可續用，不需下架或重畫）
- **影響位置**：`docs/image-prompts.md`（服務-G 毛孩溝通、共用-C 404 迷途小星）；對外使用之圖檔位於 `public/assets/`
- **說明**：本站素材以本機 ComfyUI（Z-Image-Turbo）與業主實拍為主，另有下列 OpenAI 生成之採用品。承接原 Demo 規格書 `docs/archive/spec.md` 第 9 節第 3 項（素材授權）與第 8 節（授權與法律）：
  1. 服務-G 毛孩溝通（`services-g-pet-v1.webp`）：OpenAI Playground／DALL·E 3 提示詞（`docs/image-prompts.md` 服務-G）。
  2. 共用-C 404 迷途小星（`common-c-lost-star-v1.webp`）：OpenAI Playground（GPT Image）生成，2026-11-16 採用上架（`docs/image-prompts.md` 共用-C）。
  3. 2026-12-06 由人類確認：網站仍在使用上述 OpenAI 生成圖。
- **處理結果**：
  1. OpenAI 條款將 Output（生成結果）的權利讓渡給使用者，可自由商用：個人版適用 Terms of Use、Playground 屬 API 平台適用 Services Agreement，兩者均為 2026-01-01 生效版，商用權利相同。兩張圖可繼續用於本商業網站。
  2. 不需署名、不需標示「AI 生成」；條款唯一禁止是宣稱 Output 為人類創作——網站與社群不得將這兩張圖說成「插畫師手繪」或「老師親筆」。
  3. 提醒（實務提醒，非條款限制）：依台灣智慧財產局見解，純 AI 生成圖可能不受著作權保護，且他人可能生成相似圖；日後 Logo 等需排他性的核心品牌視覺建議改採人類原創。
  4. 官方條款：Terms of Use https://openai.com/policies/row-terms-of-use/ ；Services Agreement https://openai.com/policies/row-services-agreement/
- **備註**：本項屬條款與法規之事實查證、非新決策，故未寫入 `docs/decisions.md`。
