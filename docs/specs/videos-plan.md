# 星靈織語 Starwoven — 影片頁「星靈放映室」規格書（videos-plan）

> **文件狀態**：**v0.2，已經使用者審閱定稿**（2026-12-10；補齊 3 支示範長片與各項待決規則）。
> **定位**：本檔是影片頁（`/videos`）**第一步「版型」**之專用規格，內容為範圍、版面與資料規則、示範資料、技術前提與驗收標準；後續 implementation plan 以本檔**連同** [`cms-plan.md`](cms-plan.md) 為輸入。
> **本檔不是 plan**：不寫元件拆分、TS 型別結構、YouTube 網址解析是否與 `src/lib/courses/youtube-id.ts` 共用或另寫等實作做法；那些由 plan 階段決定。
> **決策依據**：[`cms-plan.md`](cms-plan.md) 第三節第四階段（影片頁分兩步）與 2026-12-10 使用者定案。新路由屬 IA 變更，但依 `cms-plan.md`，**DEC 於第二步（業主確認版型、決定導覽列）時才立**，本階段不立 DEC。

---

## 一、範圍與階段定位

依 [`cms-plan.md`](cms-plan.md) 第一節第 7 點「先有畫面，再做模組」與第三節第四階段，影片頁分兩步執行。**本規格只涵蓋第一步「版型」**：

| 項目 | 規格 |
| :--- | :--- |
| 頁名 | **星靈放映室** |
| 網址（路由） | `/videos` |
| 搜尋引擎索引 | 設 `noindex`（比照 `/tarot`，DEC-073） |
| 導覽列 | **不加入** `Navbar.astro`，以直接網址給業主確認版型 |
| 資料存放 | 寫在頁面開頭的資料陣列（比照工作坊搬進 CMS 前的做法）；欄位設計須讓日後搬成 CMS 內容檔時不必改版面 |

**明確不在第一步範圍**：
- Sveltia CMS collection／表單設定與內容 repo（`../starwoven-content`）遷移。
- 加入導覽列、開放搜尋引擎索引、建立 DEC。
- 影片分類與篩選功能（待影片變多、業主覺得難找時再加）。
- 編輯者教學文件。

---

## 二、頁面結構與版面規則

### 1. 頁首區
- 顯示頁名標題「**星靈放映室**」。
- 附**一句簡介**：實作時由開發端草擬一句不含事實承諾的描述性簡介，並依 `AGENTS.md`「No fabrication」草擬流程，於實作階段同步在 `docs/content-inventory.md` 標明「開發者草擬，待業主確認」且登記於 `docs/known-issues/README.md`，待業主確認版型時一併審定。
- 提供「**前往 YouTube 頻道**」按鈕，連結沿用 `src/layouts/Layout.astro` 頁尾既有的 YouTube 頻道網址：
  - `https://www.youtube.com/channel/UCw30YbjMjchOx-lAYGfQUoQ`
  - 以新分頁開啟（`target="_blank"`、`rel="noopener noreferrer"`）。

### 2. 兩區版面配置（同一頁由上而下）

| 區塊 | 位置 | 比例 | 響應式欄數 | 卡片顯示內容 |
| :--- | :--- | :--- | :--- | :--- |
| **完整影片** | 上方 | 16:9 橫式 | 手機 1 欄、電腦 2 欄 | 標題、發布日期、簡介（選填；未填時不留空行） |
| **短影音** | 下方 | 9:16 直式 | 手機 2 欄、平板 3 欄、電腦 4 欄 | **只顯示標題**（不顯示簡介） |

### 3. 由網址自動分區（編輯者不選）
- **不設「直式／橫式」欄位**，由 YouTube 網址自動判斷歸屬：
  - 網址含 `/shorts/` → 歸入「**短影音**」區。
  - 網址為 `watch?v=` 或 `youtu.be/` → 歸入「**完整影片**」區。
- 解析邏輯可參考既有 `src/lib/courses/youtube-id.ts`（工作坊只收 Shorts）；是否共用擴充或另寫由日後 plan 決定，本規格不指定。

### 4. 空區顯示規則
- **正式規則**：某區沒有任何影片時，**整區不顯示**（連同該區標題隱藏，不留空區塊）。
- **版型確認期例外（第一步）**：完整影片區放入 3 支示範影片（見第四節），讓業主檢視 2 欄排滿一排與第二排僅 1 支的視覺效果；第二步搬進 CMS 時移除示範資料，回歸正式規則。

### 5. 封面圖與點擊載入播放器
- 列表預設**先顯示封面圖**（搭配播放按鈕視覺提示），**點擊後才在原地載入播放器**（進頁時不預先載入 YouTube `<iframe>`）。
- 播放器使用隱私增強網域 **`https://www.youtube-nocookie.com/embed/<id>?autoplay=1`**（比照 `src/components/courses/workshop-section.astro` 並帶 `autoplay=1`），讓訪客點一次封面即開始播放。
- **點播多支影片行為**：點擊另一支影片時，**不**自動停止或還原前一支已載入的播放器（保持實作簡單；待業主檢視畫面後若需要再加）。
- **起始時間（`t=`）規則（2026-12-10 定案）**：比照主題工作坊，網址中的起始時間參數（`t=`）**一律忽略、從頭播放**（不保留起點、不接受秒數）。
- 封面圖來源與降級規則（搭配第五節技術前提）：
  - **短影音（9:16）**：優先載入 `https://i.ytimg.com/vi/<id>/oardefault.jpg`（720×1280 直式）；**載入失敗時退回 `hqdefault.jpg`，並以裁切（`object-cover`）填滿 9:16 容器**，不得變形或露出大片黑邊。
  - **完整影片（16:9）**：使用 `hqdefault.jpg`（或 `maxresdefault.jpg`；因非每支影片皆有 `maxresdefault.jpg`，若採用同樣須於載入失敗時退回 `hqdefault.jpg`），並以裁切填滿 16:9 容器。

### 6. 排序與分類
- 兩區皆依**發布日期由新到舊**排序，**不設排序欄位**。
- **暫不做分類**（待影片多、業主覺得難找時再加）。

### 7. 雙主題與既有樣式規範
- 遵守 `AGENTS.md`「Styling conventions」：
  - 覆蓋淺色／深色雙主題（內頁預設淺色，支援使用者切換）。
  - 優先使用 `src/styles/global.css` 語意色（`text-heading`、`text-body`、`text-muted`、`text-emphasis`、`border-line`、`bg-card` 等），不得寫死品牌色碼。
  - 標題使用 `font-huninn`（粉圓體）；全形標點；`<html lang="zh-Hant">`；設定頁面專屬 `<title>` 與 meta description。

---

## 三、資料欄位定義（對齊日後 CMS）

第一步寫在頁面開頭的資料陣列須採用以下欄位，確保第二步搬入 CMS 時不必改版面：

| 欄位 | 必填 | 用途與顯示規則 |
| :--- | :--- | :--- |
| 標題 | 必填 | 影片標題；完整影片與短影音兩區皆顯示 |
| YouTube 網址 | 必填 | 完整 YouTube 網址；用於擷取影片編號並自動分區（`/shorts/` → 短影音；`watch?v=`、`youtu.be/` → 完整影片）；網址中的 `t=` 起始時間一律忽略、從頭播放 |
| 發布日期 | 必填 | 作為兩區「由新到舊」排序依據；顯示於「完整影片」區 |
| 簡介 | 選填 | 簡短文字說明；**只在「完整影片」區顯示**（短影音區不顯示） |

**明確不設的欄位**：直式／橫式（改由網址自動分區）、排序（固定依發布日期新到舊）、分類（暫不做）。

---

## 四、第一步示範資料（版型確認用）

### 1. 完整影片區（3 支，示範用）
- **目的**：讓業主在電腦版 2 欄檢視「第一排排滿 2 支、第二排僅 1 支」的排版效果。
- **標示**：3 支標題皆須標明「**（示範用）**」。
- **退場**：第二步搬進 CMS 時**全數移除**。
- **清單**（原標題皆於 2026-12-10 透過公開 oEmbed 取得，已實測皆可外站嵌入；簡介至少一支填示範文字、至少一支留空，以檢視兩種卡片版面）：

| # | 標題（oEmbed 原標題＋示範標示） | YouTube 網址 | 發布日期 | 簡介（選填） |
| :--- | :--- | :--- | :--- | :--- |
| 1 | 【作業用BGM無廣告】2022宮崎駿動畫小提琴音樂四十分鐘精選輯 - 天空之城、神隱少女、龍貓、霍爾的移動城堡、魔法公主、魔女宅急便（示範用） | `https://www.youtube.com/watch?v=rWZ130lKQdM` | 2022-02-04 | 示範用簡介：測試有簡介文字時的完整影片卡片高度與排版，搬進 CMS 時移除。 |
| 2 | Relaxing Hang Drum  Music \| Positive energy \| 432 Hz \| ♬163（示範用） | `https://www.youtube.com/watch?v=HDKd5tWw3TI` | 2021-11-29 | （留空，檢視無簡介卡片版面） |
| 3 | 「Secret of my heart / Mai Kuraki」Detective Conan ED9 Piano Cover - Ru's Piano -（示範用） | `https://www.youtube.com/watch?v=yx3C1myVqKQ` | 2020-01-22 | 示範用簡介：測試第二排僅有一支影片時的雙欄排版效果，搬進 CMS 時移除。 |

### 2. 短影音區（6 支，頻道真實 Shorts）
- 原標題皆於 2026-12-10 透過公開 oEmbed（`https://www.youtube.com/oembed?url=<網址>&format=json`）取得；發布日期由實作時補齊：

| # | 標題（oEmbed 原標題） | YouTube 網址 | 發布日期 |
| :--- | :--- | :--- | :--- |
| 1 | 不同流派的占星，會有差別嗎👀 | `https://www.youtube.com/shorts/ebSagculC14` | 待補（實作時補） |
| 2 | 當命理師看到你的盤說是小三⋯ | `https://www.youtube.com/shorts/oNwTSOM2HIU` | 待補（實作時補） |
| 3 | 阿卡西日常練習~跟可愛的毛毛助教一起用阿卡西讀已知問題~ | `https://www.youtube.com/shorts/vSXSJDs4l8I` | 待補（實作時補） |
| 4 | 占星預測回顧-蔣萬安🆚沈伯洋 | `https://www.youtube.com/shorts/BBqdXe440wY` | 待補（實作時補） |
| 5 | 占星解惑：上升星座🆚太陽星座 | `https://www.youtube.com/shorts/OJCN9YghyXQ` | 待補（實作時補） |
| 6 | 你的長相星盤都決定好了！？ | `https://www.youtube.com/shorts/Ct0UGFrbAfk` | 待補（實作時補） |

---

## 五、技術前提（已驗證／未驗證）

### 已驗證前提（Orchestrator 2026-12-10 實測）
1. **Shorts 封面尺寸**：以 `ebSagculC14` 實測，`i.ytimg.com/vi/<id>/hqdefault.jpg` 為 480×360（橫式，直式影片會有黑邊）；`maxresdefault.jpg` 為 1280×720；`oardefault.jpg` 為 720×1280 直式，抽查上述 6 支 Shorts 皆回傳 HTTP 200。
2. **oEmbed 可讀取**：上述 6 支頻道 Shorts 與 3 支完整影片示範片皆可透過 YouTube 公開 oEmbed 取得原標題。
3. **示範長片嵌入權限與封面**：3 支完整影片示範片（`yx3C1myVqKQ`、`HDKd5tWw3TI`、`rWZ130lKQdM`）之 watch 頁皆實測 `playableInEmbed: true`，且 `maxresdefault.jpg` 皆回傳 HTTP 200。
4. **無 CSP 阻擋**：`nginx/starwoven.conf` 目前未設定 `Content-Security-Policy`，從 `i.ytimg.com` 載入封面圖不會被擋。（若日後新增 CSP，須放行 `img-src https://i.ytimg.com` 與 `frame-src https://www.youtube-nocookie.com`。）

### 未驗證前提（必列，實作與審查須驗證）
1. **`oardefault.jpg` 非官方記載端點**：`oardefault.jpg` 並非 YouTube 官方文件記載之網址，日後可能失效或對特定影片回傳錯誤。**要求**：圖片載入失敗時須退回 `hqdefault.jpg` 並以 `object-cover` 裁切填滿 9:16 容器；實作完成時由審查實測驗證降級生效。
2. **長片 `maxresdefault.jpg` 不保證存在**：長片封面若使用 `maxresdefault.jpg` 而非直接用 `hqdefault.jpg`，並非每支影片皆提供高解析封面（雖然目前 3 支示範片皆有），同樣須具備退回 `hqdefault.jpg` 的機制並於審查驗證。

---

## 六、驗收標準（可檢查）

**A. 路由、索引與能見度**
1. `/videos` 可正常開啟，具備專屬 `<title>` 與 meta description。
2. 頁面輸出 `<meta name="robots" content="noindex, nofollow">`。
3. 導覽列（桌機與手機選單）**不出現** `/videos` 入口。

**B. 頁首與兩區版面**
4. 頁首顯示「星靈放映室」、一句簡介與「前往 YouTube 頻道」按鈕；按鈕連至 `https://www.youtube.com/channel/UCw30YbjMjchOx-lAYGfQUoQ` 並於新分頁開啟。若簡介為開發者草擬，須已依 `AGENTS.md` 流程於 `docs/content-inventory.md` 標明「開發者草擬，待業主確認」並登記於 `docs/known-issues/README.md`。
5. 上方「完整影片」區為 16:9 橫式，手機 1 欄、電腦 2 欄；每張卡片顯示標題、發布日期與簡介（選填，未填不留空行）；3 支示範影片標題皆含「（示範用）」（且至少一支有示範簡介、至少一支無簡介），電腦版呈現第一排 2 支、第二排 1 支。
6. 下方「短影音」區為 9:16 直式，手機 2 欄、平板 3 欄、電腦 4 欄；每張卡片**只顯示標題，不顯示簡介**；6 支頻道 Shorts 皆正確呈現。
7. 淺色與深色模式皆具良好對比與可讀性，未寫死既有語意色／品牌色色碼。

**C. 自動分區、排序與空區規則**
8. 網址含 `/shorts/` 自動歸入「短影音」區；`watch?v=` 與 `youtu.be/` 自動歸入「完整影片」區；資料結構不含「直式／橫式」與「排序」欄位。
9. 兩區皆依發布日期由新到舊排序。
10. 任一區資料為空時，該區整區不輸出（不殘留空標題或空白外框）。

**D. 封面圖、降級與點擊播放**
11. 初次載入頁面時不輸出 YouTube `<iframe>`，只顯示封面圖與播放提示；點擊卡片後於原地載入 `https://www.youtube-nocookie.com/embed/<id>?autoplay=1` 播放器，點一次即自動播放，且點擊另一支影片時不停止或還原前一支播放器。
12. YouTube 網址含 `t=` 時，嵌入播放器網址不帶起始時間參數，一律從頭播放。
13. 短影音封面優先載入 `oardefault.jpg`；模擬 `oardefault.jpg` 載入失敗時，能退回 `hqdefault.jpg` 並以 `object-cover` 填滿 9:16 容器。
14. 完整影片封面若採用 `maxresdefault.jpg`，模擬失敗時能退回 `hqdefault.jpg`（直接用 `hqdefault.jpg` 者須正確填滿 16:9 且無黑邊／變形）。

**E. 建置與型別**
15. `npm run build` 通過。
16. `npm run check` 為 0 errors。

---

## 七、後續（第二步：CMS 模組，不在本規格範圍）

待業主以直接網址確認 `/videos` 版型後，另行規劃與執行第二步：
1. 與業主確認正式導覽列名稱與位置，移除 `noindex`，並依 `AGENTS.md` 判準立 DEC（新路由屬 IA 變更）。
2. 移除完整影片區 3 支「（示範用）」資料，回歸正式空區隱藏規則。
3. 決定**兩區皆無影片（全頁零筆）**時的呈現方式（第一步必有示範資料不會發生，留待第二步定案；候選做法：比照首頁輪播顯示「精彩影片籌備中，敬請期待」）。
4. 將資料陣列遷移至內容 repo `starwoven-content` 並設定 Sveltia CMS collection 與網址驗證，同步撰寫編輯者教學並更新 `AGENTS.md` 與 `docs/content-inventory.md`。
