# 星靈織語 Starwoven — 文件導覽

> 本檔是 `docs/` 的入口：說明各文件的定位，以及日後新增、搬移、歸檔文件須遵守的規則。
> 權威衝突的判定順序見 [`../AGENTS.md`](../AGENTS.md)「Canonical sources of truth」。

## 一、文件導覽

### `docs/` 根目錄（跨文件正本）

| 檔案 | 定位 |
| --- | --- |
| [`README.md`](README.md) | 本檔：文件導覽與歸檔規則。 |
| [`decisions.md`](decisions.md) | 決策紀錄，只記「為什麼」（架構選型、範疇／IA 變更、商業規則、決定不做的事）。 |
| [`content-inventory.md`](content-inventory.md) | 全站各頁文案與現值（價格、人名、連結、場次）之單一真實來源。 |
| [`image-prompts.md`](image-prompts.md) | 素材命名代碼、生成紀錄與後製流程（registry 與生成紀錄同一檔）。 |

### `docs/known-issues/`（已知問題）

| 檔案 | 定位 |
| --- | --- |
| [`known-issues/README.md`](known-issues/README.md) | 未結案問題與待業主確認事項。 |
| [`known-issues/resolved.md`](known-issues/resolved.md) | 已結案項目全文（保留原編號、不重編）。 |

### `docs/specs/`（功能／平台規格）

| 檔案 | 定位 |
| --- | --- |
| [`specs/ai-platform-plan.md`](specs/ai-platform-plan.md) | AI 互動功能共用基礎設施（供應商銜接、參數管理、額度、輸入守門、錯誤碼、nginx、部署）。 |
| [`specs/tarot-plan.md`](specs/tarot-plan.md) | 線上塔羅抽卡（AI 解讀）功能專屬規格。 |
| [`specs/astro-cards-plan.md`](specs/astro-cards-plan.md) | 線上占星抽卡（AI 解讀）功能專屬規格。 |
| [`specs/gacha-plan.md`](specs/gacha-plan.md) | 星靈扭蛋（抽獎碼兌換服務）規格。 |
| [`specs/course-wishlist-plan.md`](specs/course-wishlist-plan.md) | 課程許願池（試算表驅動）規格。 |
| [`specs/cms-plan.md`](specs/cms-plan.md) | CMS（Sveltia CMS ＋ 內容 repo）實作規格，第 1～3 步已於 2026-12-02 上線。 |
| [`specs/courses-cms-plan.md`](specs/courses-cms-plan.md) | `/courses` 內容遷移（主題工作坊、實體交流會）規格：範圍、規則、驗收標準與未驗證前提。 |
| [`specs/videos-plan.md`](specs/videos-plan.md) | 影片頁「星靈放映室」（`/videos`）第一步版型規格：範圍、版面與資料規則、示範資料、技術前提與驗收標準。 |
| [`specs/home-videos-cms-plan.md`](specs/home-videos-cms-plan.md) | CMS 第三輪遷移（首頁輪播海報、學員評價、星靈出攤、影片頁）規格：範圍、欄位、規則、搬家步驟與驗收標準。 |

### `docs/ops/`（照著做的手冊）

| 檔案 | 定位 |
| --- | --- |
| [`ops/vps-deploy-runbook.md`](ops/vps-deploy-runbook.md) | VPS 日常部署、權限表、禁止事項與異常處理。 |
| [`ops/editor-guide-courses.md`](ops/editor-guide-courses.md) | 編輯者教學（後台操作）：主題工作坊與實體交流會的新增／修改／刪除、排序、媒體與照片規則與安全事項。 |
| [`ops/editor-guide-home-videos.md`](ops/editor-guide-home-videos.md) | 編輯者教學（後台操作）：首頁輪播海報、學員評價、星靈出攤與星靈放映室（影片頁）的新增／修改／刪除、排序、空白顯示與安全事項。 |

### `docs/archive/`（一次性紀錄，已凍結）

凍結規則見本檔第二節第 6 項；索引見 [`archive/README.md`](archive/README.md)。

| 檔案 | 定位 |
| --- | --- |
| [`archive/README.md`](archive/README.md) | 歸檔索引（每檔一行歸檔原因與日期）。 |
| [`archive/spec.md`](archive/spec.md) | 原 Demo 規格書（歷史基準）。 |
| [`archive/development-roadmap.md`](archive/development-roadmap.md) | Phase 0～4 開發規劃（各階段皆已完成）。 |
| [`archive/phase0-answers.md`](archive/phase0-answers.md) | Phase 0 問答紀錄。 |
| [`archive/cms-validation-2026-11.md`](archive/cms-validation-2026-11.md) | CMS 選型之一次性技術驗證證據。 |
| [`archive/gacha-plan-rejected-options.md`](archive/gacha-plan-rejected-options.md) | 星靈扭蛋「已評估、暫不採用之方案」。 |
| [`archive/booth-plan.md`](archive/booth-plan.md) | 星靈出攤試算表版舊規格（已歸檔；已於 2026-12-31 改由 CMS 維護上線，見 `specs/home-videos-cms-plan.md`）。 |

## 二、歸檔規則

1. 落點：跨文件正本 → `docs/` 根；功能／平台規格 → `specs/`；照著做的手冊 → `ops/`；一次性紀錄 → `archive/`。
2. 歸檔判準（任一成立）：已完成的一次性事件且結論已寫入 `decisions.md` 或現行規格；已被其他文件取代；一次性驗證／選型紀錄。
3. 不再有參考價值的一次性過程（施工步驟、審查往返）直接刪除，靠 git 歷史保存；只有日後仍可能查閱的結論性紀錄才進 `archive/`。
4. 章節級精簡優先於整檔搬移；刪節一律留空殼標題，不重編節號。
5. `known-issues` 項號、`content-inventory` 節號、DEC 編號永不重編。
6. `archive/` 凍結，不再修改（修正斷鏈與錯字除外）。
7. 搬移或刪節須在同一 commit 更新所有引用。
