# AGENTS.md — 星靈織語 Starwoven

## Repo state

This repo contains the **fully built Astro static site** (initial commit `000b083`),
with key decisions recorded in `docs/decisions.md`. The original Demo deadline
(2026-09-23) has passed; the site is feature-complete and under continuous content/UI
iteration. This file was rewritten on 2026-10-06 — the previous version described a
pre-build planning repo and is obsolete.

- Stack: **Astro ^7.4.5**（Node ≥ 22.23.4；DEC-081） (`output: 'static'`) + **Tailwind CSS v4** via
  `@tailwindcss/vite` (CSS-first config in `src/styles/global.css`; no
  `tailwind.config.*`). No JS framework；部落格、主題工作坊、實體交流會、首頁輪播海報、學員評價、星靈出攤與影片頁內容由 Sveltia CMS（`public/admin/`，鎖定 5.6.7）維護於並排內容 repo `../starwoven-content`。
- **`@astrojs/node` (standalone) adapter** since DEC-073: every page is still
  prerendered; the only on-demand routes are `POST /api/tarot/reading` and
  `POST /api/astro-cards/reading` (`prerender = false`). Build output is `dist/client/`（static）＋`dist/server/`（Node）.
- Commands: `npm run dev`（前後端一起，API 讀 `.env` 的 `AI_*`／`TAROT_*`／`ASTROCARDS_*`）· `npm run build`
  (→ `dist/client/` + `dist/server/`) · `npm run preview` · `npm run check`（`astro check`
  型別檢查；`npm run build` 不做型別檢查，改動 TS 後須另跑，應為 0 errors）·
  `npm run test:content`（內容安全規則端到端測試，逐案實際 build；改用 OS 暫存副本，不改動 `../starwoven-content`；改動 Markdown 設定、
  `content.config.ts` 或檢查程式後須跑，應全部通過；會覆寫 `dist/`，測試後須重跑 `npm run build`）。
  `typescript` 固定 `^6`：`@astrojs/check` 0.9.x 不支援 TypeScript 7，待其支援再升。
- **外部內容來源**：`src/content.config.ts` 以程式檔位置推導預設 `CONTENT_DIR=../starwoven-content`（不受執行 cwd 影響；缺 `<CONTENT_DIR>/blog` 目錄即非零失敗）。本機開發或建置前請先 `git -C ../starwoven-content pull`；切換 `CONTENT_DIR` 或拉取新內容後若遇 `LocalImageUsedWrongly` 等暫存異常，先停 dev、刪 `.astro/`（與 `node_modules/.astro/`）再重啟。

## Canonical sources of truth (read these first, in order)

文件一律在 `docs/`（導覽與歸檔規則見 `docs/README.md`）；網站程式 repo 自管素材原檔（AI 生成圖、實拍照、海報原檔）在 `design-assets/`，不會上線。
**CMS 維護內容除外**：由 Sveltia CMS 管理的內容（`../starwoven-content/blog` 部落格文章與圖片、`../starwoven-content/workshops` 主題工作坊、`../starwoven-content/meetups` 實體交流會、`../starwoven-content/home-slides` 首頁輪播海報、`../starwoven-content/reviews` 學員評價、`../starwoven-content/booths` 星靈出攤、`../starwoven-content/videos` 星靈放映室影片）正本在內容 repo，由編輯者負責，不適用以下文案 SSOT 清單。

1. `docs/README.md` — 文件總入口：各文件一句定位之導覽，與新增／搬移／歸檔文件時須遵守的歸檔規則。
2. `docs/decisions.md` — 決策紀錄（只記「為什麼」：架構選型、範疇／IA 變更、商業規則、
   決定不做的事；2026-11-12 精簡，編號跳號屬正常）。If any other doc conflicts
   with it on those matters, **this file wins**；價格、人名、連結等現值以
   `docs/content-inventory.md` 與程式碼為準。
3. `docs/content-inventory.md` — copy/content SSOT for every page (fully
   populated since DEC-001; never invent copy, names, or prices).
4. `docs/image-prompts.md` — asset registry（命名代碼）+ generation log.

衝突判定順序：`docs/decisions.md`（決策與規則）＞ `docs/content-inventory.md`（文案與現值）。

歷史基準文件（原 Demo 規格書 `docs/archive/spec.md`、Phase 0 問答
`docs/archive/phase0-answers.md`、Phase 規劃 `docs/archive/development-roadmap.md`、
CMS 技術驗證 `docs/archive/cms-validation-2026-11.md`）已於 2026-12-06 歸檔至
`docs/archive/`（凍結，僅供追溯參考；索引見 `docs/archive/README.md`）。

## Current site IA (actual routes)

```
/             index.astro            Hero（星靈出攤與輪播海報皆由 CMS 建置時輸出）/ 四大核心服務×4（卡片底部按鈕、部落格卡列最新文章；DEC-089）/ 許願池入口連結 / 學員評價輪播（CMS）
/wishlist     wishlist.astro         課程許願池（敲碗開課投票，試算表 SSOT）
/about        about.astro            品牌故事 + 創辦人×2 + 星靈夥伴×9（真人頭像已上架）
/services     services.astro         11 項服務雙欄大卡片，依 4 分類分區（塔羅/星盤/靈數/八字/臼井靈氣/阿卡西/毛孩溝通／天使靈氣／亢達里尼靈氣／靈擺調頻／脈輪檢測；DEC-087／DEC-089）
/courses      courses.astro          循環課程（圖片常態外顯+手風琴詳情）/ 實體交流會 / 主題工作坊（分類快捷鍵；DEC-088）
/blog         blog/index.astro       星靈專欄列表（分類過濾 + 精選置頂）
/blog/[slug]  blog/[...slug].astro   文章內頁（Content Collections，../starwoven-content/blog/ 共 5 篇；coverImage 經 <Image> 產生響應式尺寸）
/videos       videos.astro           星靈放映室（CMS 維護，依網址自動分入完整影片／短影音）——導覽列「星靈放映室」、開放索引（DEC-093）
/tarot        tarot.astro            線上塔羅抽卡（AI 解讀）MVP Demo——noindex、不在導覽列（DEC-073）
/astro-cards  astro-cards.astro      線上占星抽卡（AI 解讀）——導覽列「線上占星」、開放索引（DEC-080／DEC-082）
/gacha       gacha.astro            星靈扭蛋（抽獎碼兌換服務體驗）MVP Demo——noindex、不在導覽列（DEC-083）
POST /api/tarot/reading        api/tarot/reading.ts        on-demand 路由（Node 服務）
POST /api/astro-cards/reading  api/astro-cards/reading.ts  on-demand 路由（Node 服務）
```

- AI 互動功能共用核心（DEC-079，規格書 `docs/specs/ai-platform-plan.md`）：
  `src/lib/ai/server/`（伺服器專用：`AI_*` 設定、供應商轉接器、`generateText`、標記擷取、
  額度工廠 `createDailyQuota`、輸入守門、端點 HTTP 工具，**不得被前端 import**）＋
  `src/lib/ai/shared/`（前後端共用：共用常數、錯誤碼、安全關懷文案、`postReading`／`trackEvent`）。
  只共用逐行相同之伺服器機制；各功能頁面、狀態機、提示詞與內容資料各自獨立。
- 塔羅抽卡程式集中於 `src/lib/tarot/`（`config.ts` 功能常數檔、`copy.ts` 前端文案、
  `cards.ts`／`spreads.ts` 共用資料；`server-config.ts`／`ai.ts`／`prompt.ts` 為伺服器專用，
  **不得被前端 import**）＋`src/scripts/tarot.ts`。
  規格書：`docs/specs/tarot-plan.md`。牌義與提示詞為佔位內容，待占卜師審定。
- 占星抽卡程式集中於 `src/lib/astro-cards/`（`config.ts`、`copy.ts`、`decks.ts` 前後端共用；
  `server-config.ts`／`ai.ts`／`prompt.ts` 為伺服器專用，**不得被前端 import**）＋`src/scripts/astro-cards.ts`。
  規格書：`docs/specs/astro-cards-plan.md`（DEC-080）。牌義與提示詞為佔位內容，待占星師審定。
- 新增 AI 功能依 `ai-platform-plan.md` 第十節檢查清單；兩功能相似程式各自實作、不互相 import。
- 星靈扭蛋集中於 `src/pages/gacha.astro`、`src/scripts/gacha.ts` 與 `src/lib/gacha/`；
  以獨立 Google Apps Script＋試算表抽籤（JSONP），不使用 AI／Node API。後端正本為
  `scripts/gacha-apps-script.gs`，Google 後台設置與 API 合約見 `docs/specs/gacha-plan.md`；
  `PUBLIC_GACHA_API_URL` 未設定時為明確標示、無兌換效力的本機 Demo。

- Nav (Navbar.astro): 關於我們 / 命理服務 / 活動與課程 / 課程許願池 / 星靈專欄 / 星靈放映室 / 線上占星 + 「預約諮詢」CTA
- **Removed routes — do not recreate without a DEC entry**:
  - `/reiki`, `/akashic` — pages deleted; content lives on as blog
    long-form posts; server-level 301s live in `nginx/starwoven.conf`.
  - `/shop` — removed (DEC-004); shopping routes to the footer iOpen Mall link.

## Layout & shared components (src/layouts/, src/components/)

- `src/layouts/Layout.astro` — head/meta/OG/canonical, theme-init inline script
  (zero-FOUC), `/gacha` 於 GA 前擷取並清除網址 fragment 抽獎碼之 inline script,
  GA component, global footer（聯絡我們 / 地址→Google Maps /
  6 個社群圖示）, bottom-right floating LINE button.
- `Navbar.astro` — sticky + backdrop-blur, desktop nav + mobile hamburger,
  dark/light toggle (persisted to `localStorage["starwoven_theme"]`).
- `CTAButton.astro` — variants `nav` / `hero` / `primary`; the LINE URL is fixed
  (see below).
- `CourseWishlistCard.astro` — 許願池卡片版型與樣式（互動邏輯在
  `src/scripts/wishlist.ts`，由頁面層級 script 引入）；demo/live 雙模式，live mode 由
  `PUBLIC_WISHLIST_API_URL` 驅動（Google Apps Script → 試算表 SSOT，DEC-038）。
- `CategoryIcon.astro`、`GoogleAnalytics.astro`（GA4 `G-27D79HXXF5`，可用
  `PUBLIC_GA_ID` 覆寫；內建 LINE／地圖／iOpen Mall 轉換事件監聽）。

## "預約諮詢" CTA — fixed value

- URL: `https://line.me/R/ti/p/@347fucvj?ts=07031038&oat_content=url`
- Always `target="_blank"` with `rel="noopener"`.

## Styling conventions (read before any UI work)

- **Dual theme everywhere**: `@custom-variant dark` on `.dark`; homepage defaults
  dark (starry night), inner pages default light (watercolor); user toggle
  overrides via localStorage. Every style change must cover both modes.
- Colors：**唯一定義處為 `global.css` 的 `@theme static`（＋其下 `.dark` 區塊）**，分兩層
  （known-issues #16）：
  - **語意色（優先使用）**：依用途命名，淺色／深色自動切換，**使用處不寫 `dark:`**。
    文字 `text-heading`（標題）／`text-body`（內文）／`text-muted`（次要）／`text-emphasis`
    （強調、連結）；框線 `border-line`／`border-line-strong`；底色 `bg-card`／`bg-card-soft`／
    `bg-card-solid`／`bg-tint`（淡藍標籤底）。新增 UI 先從這裡選，不要自創不透明度
    （如 `text-ink/65`、`border-accent-blue/25`）。
  - **品牌色票**：以色名引用，用於語意色未涵蓋之處（按鈕、圖示、裝飾、漸層），淺深配對仍
    靠 `dark:` 逐處指定。`star-indigo-dark` `#2E2A4F`（深夜空）、`moon-blue` `#8FB8E8`（月光藍）、
    `accent-blue` `#80A9D4`（accent）、`light-bg` `#EAF3F8`（內頁底）、`star-gold` `#FCE794`（星金），
    另有 `star-indigo`、`dark-card`、`night`、`night-deep`、`accent-blue-soft`、`accent-blue-deep`、
    `ink`、`ink-light`。
  - 寫法：class 用 `text-heading`、`bg-star-gold/20`；頁內 `<style>`／行內樣式用
    `var(--color-…)`。**以上顏色不得再寫死色碼**。
  - 刻意保留逐處指定：標題於深色模式用月光藍／星金者、圖示色（`text-accent-blue
    dark:text-moon-blue`）、恆為淺底或深底之元件上的字。其餘零星色碼（第三方品牌色、
    粉彩漸層、星期標籤等）與 `rgba()` 陰影仍為寫死值。
- `font-huninn`（粉圓體）for headings/brand; Latin: Quicksand/Nunito;
  `<html lang="zh-Hant">`; full-width punctuation in copy.
- Page content lives in **frontmatter data arrays** (recurring courses, wishlist demo,
  team, services) — edit data, not markup. 主題工作坊（`workshops/`）、實體交流會（`meetups/`）、
  首頁輪播海報（`home-slides/`）、學員評價（`reviews/`）、星靈出攤（`booths/`）與影片頁（`videos/`）
  均改由 CMS 維護（正本在內容 repo 對應目錄，操作見 `docs/ops/editor-guide-courses.md` 與
  `docs/ops/editor-guide-home-videos.md`），不要再改回頁面資料。
- 部落格文章**不寫死課程的星期、時段、講師、價格**，一律連至
  `/courses#recurring`。
- **Markdown 內文不得含原始 HTML**（`<strong>` 也不行；粗體用 `**`，緊鄰「」亦可）、連結只允許
  `https:`／`mailto:`／`tel:`／站內路徑、站內圖片須存在且不得引用 `.gif`／`.svg`（含路徑正規化後之副檔名檢查），否則建置失敗。檢查程式
  `src/lib/content/remark-content-safety.mjs`，引擎為 `unified()`＋`remark-cjk-friendly`（`cms-plan.md` 第六節第 2 點）。
- Every page sets its own `<title>` and meta description. OG image：各頁未個別傳入
  `ogImage`，共用 Layout 預設值 `/assets/common-b-og-image-v1.jpg`（1200×630；
  刻意用 JPG，DEC-091；Layout 會轉成完整網址輸出）。

## Asset management (human-led, WebP mandatory)

- **適用範圍**：以下 `design-assets/` 與 `public/assets/` 規則僅限**網站程式 repo 自管素材**；CMS 上傳圖片（存於 `../starwoven-content/{blog,workshops,meetups,home-slides}/images/`）依下方 CMS 圖片規則管理，不登錄於 `docs/image-prompts.md`。
- Naming: `[分頁代碼]-[圖片代碼]-[素材名稱]-v[版本號].webp`
  (e.g. `home-a-tarot-world-v3.webp`)；代號登錄於 `docs/image-prompts.md`。
  唯一例外：社群分享圖（OG）用 JPG（DEC-091）。
- Adopted assets → archive copy in `design-assets/sd-assets/` + production copy in
  `public/assets/`；rejected → `design-assets/sd-assets/rejected/`（never delete）。
- **Never commit raw PNGs** — convert to WebP (Q85, `method=6`) before commit.
- Scripts: `scripts/process_asset.py`（AI 生成圖，rembg 去背）與
  `scripts/process_photo.py`（實拍照，ROI 裁切，`--batch-team` / `--batch-courses`）。
  Both print a ready-made markdown row for the 生成紀錄 table.
- Log every adopted/rejected image in `docs/image-prompts.md`「六、生成紀錄」。
- 業主實拍原圖放 `design-assets/raw-photos/{team,courses,workshops,events}/`
  （git-ignored except `.gitkeep`）。
- No image ships without a human having eyeballed it.
- **CMS 上傳圖片規則（`public/admin/config.yml`，Sveltia 5.6.7）**：
  - 瀏覽器端轉檔與上限：單檔上限 **2 MB**（`max_file_size: 2000000`）、最大寬度 **1920**、**WebP Q85**。
  - 封面欄位 `accept` 僅允許 JPG／JPEG、PNG、WebP、HEIC（後台直接擋 GIF／SVG）。
  - 內文欄位不支援 `accept`，改以建置檢查擋下內文 `.gif`／`.svg`；後台獨立素材庫無檔案類型過濾，教學規定不得從素材庫上傳 GIF／SVG（圖片一律從文章欄位插入）。
  - 檔名由 `slugify_filename: true` 產生，實測保留中文與 `_`（列為命名規則例外，不要求編輯者改英文檔名）。

## Execution rules

- **No fabrication.** 事實類內容——價格、日期時段、人名、名額、課程或服務流程等
  對訪客的承諾——只能來自 `docs/content-inventory.md` 或業主；缺少時用佔位，繼續推進。
  **CMS 維護內容除外**（`../starwoven-content` 由編輯者負責，開發者不代為草擬）。
  描述性文案（課程簡介、學習重點、適合對象等）業主未提供時，開發者可依既有資料
  （海報、業主訊息）草擬，但不得夾帶上述事實類承諾——「學習重點」若寫出具體會教
  的內容即屬課綱承諾，須有海報或業主訊息佐證，否則改寫成不承諾課綱的描述；草擬內容須在
  `docs/content-inventory.md` 標明「開發者草擬，待業主確認」，並登記於
  `docs/known-issues/README.md`。審查時，符合此流程的草擬文案不視為違規。
- **`docs/decisions.md` 不是變更日誌，預設不立 DEC**（next number: DEC-094）。
  - 立 DEC 的判準：**半年後的人只看程式碼與規格書，會不會想不通「為什麼這樣做」
    或把它改回去？** 會，才立。只收四類：架構選型、範疇／IA 變更、業主確認的
    商業**規則**、明確決定不做的事。
  - **不立 DEC**：價格／人名／連結／場次等現值更新（改 `docs/content-inventory.md`）、
    版面與文案調整、bug 與程式碼審查修復、素材上架、部署與驗收紀錄、文件同步。
    這些寫在 commit message。
  - 每條只寫背景、決策、理由，以十行內為度；不寫改了哪些檔案、驗收過程、
    審查輪次、上線狀態。細節放對應的 `docs/specs/*-plan.md`。
  - 既有決策被修改或取代時，**直接改寫原條目**（或刪除），不另附加新條目；
    檔案應反映現行決策，歷史由 git 保存。
  - 待業主確認的事項記在 `docs/known-issues/README.md`，不記在 DEC。
  - 規格書或舊註解中的「另立 DEC」字樣同樣適用上述判準。
  Never silently change scope, IA, pricing, or people——不立 DEC 不代表可以不說：
  在回覆與 commit message 中明講。
- **Multi-agent workflow**: when you change shared surfaces (Layout, Navbar,
  footer, `global.css`, `public/assets/`, content schema), say so explicitly in
  your final reply.
- Open content/config issues live in `docs/known-issues/README.md`.

## Naming（2026-11-23 定案）

- **用 `_`**：程式碼內的變數名稱、環境變數、Python 檔名。
- **其他一律用 `-`**：檔名、資料夾、網址、repo，**包含素材圖片**。
- 文件與素材圖片已於 2026-11-23 全數改為 `-`；新增檔案一律用 `-`。
  `scripts/process_asset.py`、`process_photo.py` 的輸出檔名含 `_` 時會直接報錯。
- **例外（2026-12-01 定案）**：透過 Sveltia CMS 上傳至內容 repo 的圖片檔名，由瀏覽器端 `slugify_filename` 產生且會保留中文與 `_`（僅大寫轉小寫、空格轉 `-`），列為命名規則例外；網站 repo 內新增檔案與 `public/assets/` 仍嚴格用 `-`。
- **部落格 slug**：採手動輸入小寫英數與單一連字號（`^[a-z0-9]+(?:-[a-z0-9]+)*$`），於 `public/admin/config.yml` 強制驗證。

## Deployment (Hetzner NBG1, Ubuntu arm64, nginx)

- **分工：開發機改程式，VPS 只 pull、安裝固定副本、build 與部署。** 所有修改在開發機完成並 push；
  VPS 上的 AI 不得自行修改 repo 內容或 commit。部署相關腳本以本 repo 為正本，
  不放在 VPS 的工具資料夾。跨 repo 一律用相對路徑（如 `../starwoven-content`）。
- **本機再測後台須知**：`public/admin/config.yml` 正式設定不含 `site_domain: localhost`；日後本機再測 `/admin/index.html` 登入時須暫時加回 `site_domain: localhost`，測後移除（勿留於 commit）。
- Server IP: `<YOUR_VPS_IP>` · domain `starwoven.xyz`（A records for `@`/`www`）。
- **VPS 工作區與帳號分工（CMS 第 3 步已於 2026-12-02 切換上線，日常操作與權限參考 `docs/ops/vps-deploy-runbook.md`；一次性重建步驟原文見 `git show f782a71:docs/cms-step3-vps-sop.md`）**：
  - 工作區：`/srv/starwoven-workspace/`（`root:starwoven-build` `0750`；舊 `/root` 工作區已移除），其下並排 `starwoven-website/` 與 `starwoven-content/`（由 `starwoven-build` 擁有；`.env` 僅含 `PUBLIC_*`、mode `0600`）。
  - 建置帳號 `starwoven-build`（nologin 系統帳號）：負責 `git`、`npm`、build、`.deploy-app/` staging 與持有內容 repo 唯讀 deploy key；讀不到 `/etc/starwoven/app.env`；sudo 僅限無參數 `/usr/local/sbin/starwoven-publish-static`（`/etc/sudoers.d/starwoven-build`）。
  - 執行期 B 層維持現名（2026-12-02 定案）：靜態站 `/var/www/starwoven`（`www-data`）、AI 後端 `/opt/starwoven-app`（`root:root`、`starwoven` 帳號唯讀可執行）、機密 `/etc/starwoven/app.env`（`root` `700`/`600`）、服務 `starwoven-app`（`systemd/starwoven-app.service`，監聽 `127.0.0.1:4321`，帳號 `starwoven`）。
- **兩種部署（共用鎖 `/var/lib/starwoven-deploy/deploy.lock`、共用狀態檔 `/var/lib/starwoven-content-deploy/state` 與寫入鎖 `.state.lock`）**：
  - **程式部署（人工）**：root 不得直接執行 repo 腳本或 root `npm`。每次先由 `starwoven-build` 拉取 `starwoven-website` `main`，再由 `root` 重裝三支固定副本（`scripts/deploy.sh` → `/usr/local/sbin/starwoven-program-deploy`、`scripts/publish-static.sh` → `/usr/local/sbin/starwoven-publish-static`、`scripts/publish-app.sh` → `/usr/local/sbin/starwoven-publish-app`）並比對 hash，最後執行 `/usr/local/sbin/starwoven-program-deploy`（阻塞取鎖 → `systemd-run` 降權跑 `scripts/program-build.sh` → `scripts/check-public-env.mjs` → 兩支固定上架器 → 重啟 `starwoven-app` 與 AI 冒煙）。
  - **內容自動部署（timer，已啟用）**：`systemd/starwoven-content-deploy.{service,timer}` 每 5 分鐘輪詢 `starwoven-content`（`scripts/content-deploy.sh`），不拉 website、不跑 `npm ci`、不重啟 AI，建置前預寫 `attempted_sha`＋`result=failed`（成功才改 `success`），鎖忙記 `result=locked`，同 SHA 失敗不自動重試。
  - 兩種建置均套用 `NODE_OPTIONS=--max-old-space-size=2048`、`MemoryMax=3G`、`MemorySwapMax=0`（2026-12-02 首次實測峰值：程式部署約 850 MiB／4 秒、內容部署約 663 MiB／3 秒，無 OOM、未用 swap）。
- **`nginx/starwoven.conf` in this repo is the canonical vhost** — includes the
  `/reiki` / `/akashic` 301s, static caching, gzip, security headers。Add as a
  new vhost only; never edit existing server blocks。
- HTTPS via `certbot --nginx` / webroot（`/var/www/starwoven`）with auto-renew。
- ⚠️ 線上抽卡功能（DEC-073）合併後，`dist/` 改為 `client/`＋`server/` 結構，
  **舊指令 `rsync -a --delete dist/ /var/www/starwoven/` 不得再使用**，一律改用
  固定安裝副本 `/usr/local/sbin/starwoven-program-deploy`（正本 `scripts/deploy.sh`，完整步驟見 `docs/ops/vps-deploy-runbook.md`）。

## Environment variables (see `.env.example`)

- `PUBLIC_GA_ID` — GA4 measurement id（未設定時 fallback 為 `G-27D79HXXF5`）。
- `PUBLIC_WISHLIST_API_URL` — Apps Script web app URL；unset → 許願池以本機
  demo 模式運行（不發網路請求，票數存 localStorage）。
- `PUBLIC_GACHA_API_URL` — 星靈扭蛋 Apps Script web app URL（`docs/specs/gacha-plan.md`）；
  unset → 明確標示之本機 Demo（結果不具兌換效力、不發網路請求）。build 時編譯進前端，
  修改後須重新 build＋部署。
- `AI_*` — AI 功能共用之供應商變數（DEC-079；原 `TAROT_AI_*`）、`TAROT_*`／`ASTROCARDS_*` — 塔羅／占星抽卡
  功能開關與每日上限（DEC-073／DEC-080，額度分開計算）。**唯一清單為 `astro.config.mjs` 的 `env.schema`**，一律 server secret
  （執行期讀取、不進 bundle；VPS 改 `app.env` 重啟即生效）。`AI_API_KEY` 選填，缺少時全部 AI
  功能停用、其餘頁面與 build 不受影響。功能前綴不得用 `PUBLIC_`／`AI_`／`ASTRO_`／`NODE_`。
