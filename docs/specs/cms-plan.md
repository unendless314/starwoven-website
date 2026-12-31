# 星靈織語 Starwoven — 內容管理系統（CMS）規格書 v0.6（第 1～3 步已於 2026-12-02 上線）

> **文件狀態**：v0.6（v0.5 於 2026-12-08 定案 `/courses` 搬遷範圍；2026-12-31 第三輪上線），**CMS 實作第 1～3 步已於 2026-12-02 上線**（第 1 步＝內容安全核心、第 2 步＝切換內容來源、第 3 步＝部署改造）；第三節第一階段（部落格，2026-12-02）、**第二階段（主題工作坊，2026-12-09）、第三階段（實體交流會，2026-12-10）與第四、五階段（第三輪，2026-12-31）皆已上線**；**第六、七階段未開始**。
> **2026-12-31 排定**：首頁輪播海報、學員評價（新增項目）、星靈出攤、影片頁 CMS 模組合為**第三輪**一起搬遷，專用規格見 [`home-videos-cms-plan.md`](home-videos-cms-plan.md)；循環課程與命理服務價目列為第七階段，於下一輪處理。
> **2026-12-08 定案**：`/courses` 之**主題工作坊與實體交流會於這一輪搬遷，分兩批執行（先工作坊、再交流會）**；交流會自原第二階段提前、與首頁輪播海報及影片頁脫鉤；循環課程維持不納入 CMS。**`/courses` 整頁不再顯示卡片代碼，CMS 不設此欄位；工作坊與交流會不做下架日期**（活動結束由運維在 CMS 手動刪除或修改）。架構已定案並登錄 **DEC-092**：**Sveltia CMS ＋ 內容獨立私有 repo（方案 C）**。
> 本檔只寫「要做什麼、規則、為什麼」。技術驗證證據、被排除方案的詳細比較、已定案事項的沿革，見
> [`archive/cms-validation-2026-11.md`](../archive/cms-validation-2026-11.md)（實作時不必讀）。`AGENTS.md` 於正式實作時同步（第十節）。
>
> **起因**：業主經常要求更新交流會場次、工作坊、首頁輪播海報，日後還要發部落格、新增影片頁；現行「業主傳訊 → 開發者改程式 → 部署」慢且易漏改。
> 曾考慮比照星靈出攤改用試算表加定時重建，因部落格長文與影片頁需求，改採 Git-based CMS。
> **核心目標**：**誰要改內容，就由誰負責**。業主方編輯者在後台自行發布、自動上線；開發端只負責系統穩定。
> 長期由業主方在 CMS 維護全部內容，但**不強迫一開始就改變既有習慣**，分階段遷移（第三節）。

---

## 一、設計原則

1. **職責分工**：內容品質由業主方負責，開發端不審查；發布即上線，不設審核（開發窗口 2026-11-17 確認）。
2. **商業營運優先於技術一致性**：要不要遷移，看它**是否正在妨礙營運**，不看技術是否整齊；運作正常、業主已習慣的系統（星靈出攤）延後。
3. **內容於建置時寫入 HTML**：可被搜尋引擎收錄、訪客無載入等待、網頁顯示不依賴 Google。
4. **壞掉也不能讓網站變糟**：建置失敗時維持上一版並通知開發者（第七節）。
5. **表單先擋錯**：能用必填、日期選擇器、下拉選單擋的錯誤在後台擋；建置時再以 Content Collections schema 做第二道驗證。
6. **紀錄可追溯**：每次發布是一筆 git commit（發布者、時間、改動），可還原。
7. **先有畫面，再做模組**：新內容類型先以寫死資料的版型給業主確認（開發端維護內容），確認後才做 CMS 模組。
   理由：沒有參考物就定欄位，日後改版面時後台欄位與已發布內容都要一起改。部落格與工作坊畫面已上線並經業主檢驗，不受此限。

---

## 二、歸屬判斷標準

決定一項內容放在哪裡，依序問：

| # | 問題 | 判斷 |
| :--- | :--- | :--- |
| 1 | **誰寫入？**（最關鍵） | 只有編輯者 → CMS；**訪客也會寫入**（投票、兌換）→ 須有後端資料庫，CMS 管不了 |
| 2 | **要多即時？** | 可接受發布後數分鐘 → CMS；須秒級生效 → 前端即時讀取 |
| 3 | **需要被搜尋、長期留存？** | 是 → CMS（建置時寫入 HTML） |
| 4 | **是否機密？** | 抽獎碼、個資等**不得進 git repo** → 有權限控管的後端 |
| 5 | **內容形狀** | 長文、圖片 → CMS；短小結構化資料依前四題決定 |

| 功能 | 誰寫入 | 歸屬 | 階段 |
| :--- | :--- | :--- | :--- |
| 星靈專欄（部落格） | 編輯者 | CMS | 第一階段（已上線） |
| 主題工作坊 | 編輯者 | CMS | 第二階段（已上線） |
| 實體交流會場次 | 編輯者 | CMS | 第三階段（已上線） |
| 首頁輪播海報 | 編輯者 | CMS | 第四階段（已上線） |
| 首頁學員評價 | 編輯者 | CMS | 第四階段（已上線） |
| 影片頁（新） | 編輯者 | CMS | 第四階段（已上線） |
| 星靈出攤 | 編輯者 | CMS | 第五階段（已上線） |
| 課程許願池 | 編輯者管課程清單，**訪客投票** | 維持試算表 | 第六階段，視使用情況 |
| 星靈扭蛋 | **訪客兌換**，抽獎碼屬機密 | 維持試算表 | 不遷移 |
| 循環課程、命理服務價目 | 編輯者 | CMS（延後） | 第七階段（下一輪；低頻變動，優先度較低） |
| 關於我們 | 編輯者 | 暫不納入 | 低頻變動，日後視需求 |

---

## 三、分階段範圍

排序原則：**先做業主「原本做不到、現在自己能做」的，最後才動他們已經習慣的工具。**

**第三輪（第四、五階段）搬遷之專用規格**：[`home-videos-cms-plan.md`](home-videos-cms-plan.md)；四項的欄位與規則以該檔為準。

**前一輪（第二、三階段，已完成）搬遷之專用規格**：`docs/specs/courses-cms-plan.md`（範圍、規則、驗收標準與未驗證前提）；欄位定義以本節第五節第 2、3 小節為準。

### 第一階段：部落格
- 部落格已隨 CMS 實作第 2 步於 2026-12-02 上線（內容在 `../starwoven-content/blog`）。

### 第二階段：主題工作坊（2026-12-08 定案：這一輪第一批）
- 目前都要找開發者修改，業主沒有既定習慣，CMS 是新增能力而非改變習慣。
- 同時驗證整套流程：登入、發布、自動部署、建置失敗通知。
- 順帶完成編輯者 GitHub 帳號申請與教學（開發窗口負責）。
- **第二階段與第三階段合為「這一輪」搬遷，分兩批執行：先工作坊、再交流會。**

### 第三階段：實體交流會場次（2026-12-08 定案：這一輪第二批，自原第二階段提前）
- 原列於第二階段；2026-12-08 定案提前到這一輪，與首頁輪播海報、影片頁**脫鉤**（不必等該兩項）。
- 交流會**現有欄位全部納入 CMS**（第五節第 3 小節），編輯者可自行新增一種交流會。
- **不做下架日期**（第五節第 6 小節）。

### 第四階段：首頁輪播海報、學員評價、影片頁（第三輪，已於 2026-12-31 上線）
- **學員評價**為 2026-12-31 新增：現有評價寫死在首頁程式碼，與輪播同頁，一併搬遷。
- **影片頁第 1、2 步皆已完成**，業主已同意版型（2026-12-31 開發窗口轉達），本輪已將 CMS 模組與正式公開上線。
- **首頁輪播列為第一項**：由編輯者手動下架（第五節第 6 小節）。
  2026-12-10 定案不留保底圖（見第五節第 4 小節），輪播只讀內容 repo 的海報，不必跨 repo 拼接資料。
- **影片頁分兩步**（第一節第 7 點）：
  1. **版型（不依賴 CMS，可提前）**：資料寫在頁面開頭的資料陣列（比照現行工作坊），欄位比照第五節第 5 小節，日後搬成內容檔不必改版面；
     頁面設 `noindex`、不加入導覽列，以直接網址給業主確認（比照 `/tarot`，DEC-073）。
  2. **CMS 模組**：業主確認後，決定導覽列名稱與位置、立 DEC（新路由屬 IA 變更），再把資料陣列遷移為 CMS 內容。

### 第五階段：星靈出攤（第三輪，已於 2026-12-31 上線）
- 現行試算表使用頻率高、業主已用熟；編輯者熟悉 CMS 後再遷移，以免反彈、因小失大。
- 已改由 CMS 建置時輸出、移除原出攤試算表環境變數與前端 JSONP 傳輸，並將試算表版舊規格歸檔至 [`../archive/booth-plan.md`](../archive/booth-plan.md)；原 Apps Script 保留數日供退回，之後由人類停用，試算表留作紀錄。
- 時效從「改完重新整理即生效」變為「發布後數分鐘」，業主已確認接受。

### 第六階段：課程許願池（視使用情況）
- 截至 2026-11-17 無人投票，載入慢（約 2～3 秒，Apps Script 冷啟動加 302 轉址）不構成營運問題。
- **若遷移**：課程清單 → CMS；投票 → VPS Node 服務新增投票 API＋SQLite（沿用 DEC-073 架構）。
  票數不重要：換課時從 0 計、以 CMS 課程編號為鍵、不搬舊票，因此不需嚴謹備份。
- **不採部分遷移**（只搬清單、投票留試算表）：兩邊課名不一致會計票錯誤。
- 若長期無人使用，請業主評估保留，或改成「想上這門課，私訊我們」的 LINE 按鈕（商業判斷）。

### 第七階段：循環課程、命理服務價目（下一輪）
- 內容很少變更，優先度較低；但長期目標是業主能自行維護全站內容，故仍須遷移（2026-12-31 開發窗口指示）。
- 規格未定，開始前另立專用規格，至少須處理：
  1. **命理服務**：服務與分類的對應（DEC-087）、首頁服務卡片須與服務頁一致（DEC-089），以及尚待業主確認的價目（`known-issues`）。
  2. **循環課程**：可一對一教學的課程有特殊顯示規則（DEC-005）；並先釐清與課程預約管理系統的資料關係，避免同一份課程資訊要在兩處維護。

---

## 四、職責分工

| 項目 | 業主方編輯者 | 開發端 |
| :--- | :--- | :--- |
| 文案、圖片、日期、價格之正確性 | ✅ 負責 | 不審查 |
| 發布與下架 | ✅ 負責 | — |
| 後台表單欄位、驗證規則 | 提出需求 | ✅ 負責 |
| 自動部署、建置失敗處理 | — | ✅ 負責 |
| 編輯者帳號開通與教學 | — | ✅ 開發窗口負責 |
| 新增內容類型 | 提出需求 | ✅ 負責 |

**業主須接受的底線**：編輯者看不懂錯誤訊息，建置失敗無法交給業主處理；表單驗證擋掉大部分問題，剩下的通知開發端。

---

## 五、內容模型（初稿）

> 欄位為初稿，實作前逐項與開發窗口確認。內容檔存於內容 repo（第六節），建置時接入並以 Content Collections schema 驗證。

### 1. 部落格（既有 `blog` collection）
- 沿用既有 schema 與 `BLOG_CATEGORIES`。
- **待改**：`coverImage` 目前是 `public/assets/` 路徑字串，不經圖片最佳化；改為 `astro:assets` 的 `image()`，上傳圖片才會在建置時轉 WebP 並縮圖（第八節）。既有 5 篇封面一併搬移。
- 「文章不寫死課程星期、時段、講師、價格，一律連到 `/courses#recurring`」須寫進編輯者教學。

### 2. 主題工作坊（新 collection，取代 `courses.astro` 的 `workshops` 陣列）
- 欄位：標題、副標、標籤、講師；時間（自由文字）、費用、費用附註；課程簡介、學習重點（0～3 條）、適合對象、課綱（選填，多日課用）；
  宣傳媒體（**YouTube 網址／圖片上傳互斥二選一**）；排序。
- **不下架日期（2026-12-08 定案）**：工作坊**不設下架日期欄位**，不做每日凌晨自動重建、不做前端日期比對；
  活動結束由運維在 CMS 手動刪除或修改該筆內容（第五節第 6 小節）。
- **媒體互斥規則（2026-12-08 定案）**：每場工作坊只能填 YouTube 短影音網址**或**上傳宣傳圖片，不得同時填寫（後台表單互斥或 Content Collections schema 驗證擋下）。
  YouTube 欄位：編輯者貼完整網址，程式只取出 11 字元影片編號、以 9:16 直式播放框呈現；**限 Shorts 直式 9:16、以手機瀏覽為優先**（多數訪客為手機）；
  **網址中的起始時間（`t=`）一律忽略、從頭播放**；**格式不符時後台擋下、建置失敗**。圖片模式以原比例完整顯示不裁切；皆留空時顯示「宣傳素材籌備中」。
  影片頁的 YouTube 規則已另行定案，部落格的仍待決（皆見第十三節第 8 點），本條規則**不套用**該兩項。
- **卡片代碼（2026-12-08 定案）**：`/courses` 整頁（循環課程、交流會、工作坊）**不再顯示卡片代碼**，CMS **不設**此欄位。
  循環課程維持不納入 CMS（資料仍寫在程式碼），但其卡片代碼同樣自頁面移除。
  素材登錄表（`docs/image-prompts.md`）以「課程-A」等作為**圖片代號**屬另一用途，不受本次決定影響。

### 3. 交流會場次（第三階段；2026-12-08 定案）
- **現有欄位全部納入 CMS**（對應 `courses.astro` 的 `meetups` 陣列）：標題、費用、費用附註、主題、場次（日期＋時間）、說明、照片；
  **排序（2026-12-08 定案，與工作坊同：由編輯者於後台調整顯示順序）**。編輯者可自行新增一種交流會，不限於既有種類。
- **卡片代碼移除**：`/courses` 整頁不再顯示卡片代碼，CMS 不設此欄位（同第 2 小節）。
- **不下架日期（2026-12-08 定案）**：**不設下架日期欄位**，不做每日凌晨自動重建、不做前端日期比對；
  活動結束由運維在 CMS 手動刪除或修改該筆內容（第五節第 6 小節）。

### 4. 首頁輪播海報（第四階段）
> 現行規則以 [`home-videos-cms-plan.md`](home-videos-cms-plan.md) 第三節為準，以下為定案沿革。學員評價與星靈出攤的欄位見該檔第四、五節。
- 欄位：海報圖片、替代文字（必填，無障礙用）、連結（選填，不設預設值；2026-12-31 改）、排序。不設下架日期（第 6 小節）。
- **不留保底圖（2026-12-10 定案，取代原「光之編織」保底圖寫在程式碼之規則）**：內容 repo 沒有任何海報時，輪播位置保留外框，顯示提示文字「最新活動籌備中，敬請期待」；不收起區塊、不讓建置失敗。理由：避免非必要的程式碼複雜度；提示文字對訪客自然，業主看到即知需補海報（編輯者教學須寫明）。
- 「光之編織」退出程式碼輪播；2026-12-31 決定當一般海報搬入 CMS，業主日後可自行刪除。

### 5. 影片頁（第四階段，新路由）
> 欄位已定案，見 [`home-videos-cms-plan.md`](home-videos-cms-plan.md) 第六節。
- 欄位初稿（業主確認版型後定案）：標題、YouTube 網址（直式／橫式自動分區、版面放置與忽略 `t=` 起始時間均已定案，見 [`videos-plan.md`](videos-plan.md)）、發布日期、簡介（選填，僅完整影片區顯示）、標籤（選填、自由輸入、可多個，比照部落格 `tags`；不設固定分類，暫不做分類與篩選）。第一步版型規格見 [`videos-plan.md`](videos-plan.md)。

### 6. 下架日期（2026-12-31 定案：全站不做）
- **所有 CMS 內容都不設下架日期**：不設欄位、不做每日凌晨自動重建、不做前端日期比對，也不列為日後待辦。
- **理由**：
  1. 內容何時下架是工作室的營運判斷，不由程式代為決定；程式只負責防呆。
  2. 沒有新活動時，編輯者可能刻意保留一兩項過期活動，避免網站看起來無人經營；自動下架反而會清空版面。
- 內容由編輯者在 CMS 手動刪除或修改；保留過期內容屬正常使用，不視為錯誤。

---

## 六、編輯者權限與安全（方案 C）

**問題**：Git-based CMS 以 GitHub 帳號登入，編輯者須持有 repo 寫入權；**寫入權以整個 repo 為單位，等於能改網站程式碼**。約 10 位編輯者，一人誤操作就可能改壞程式。

**採用方案 C：內容獨立 repo**。排除的方案（詳細比較見驗證紀錄）：
- **A. CMS 自有登入**（CMS 代為提交）：可行的 CMS 各有缺點（第九節）。
- **B. GitHub 路徑限制**：push ruleset 只開放給付費 Team 方案的私有 repo，本站網站 repo 為免費帳號的公開 repo，不可行。
- **同一 repo 的內容分支**：編輯者可推送到任何分支，包括修改 GitHub Actions workflow，進而讀到 repo 機密（如部署金鑰）。

### 架構
- **網站 repo**（公開，開發窗口 2026-11-17 確認）：程式碼，只有開發者有寫入權。
- **內容 repo** `starwoven-studio/starwoven-content`（2026-11-24 建立）：只放 CMS 管理的內容檔與圖片，編輯者只拿這個 repo 的寫入權。
  - **私有**：免費方案的私有 repo 也能邀協作者；編輯者帳號名、誤貼的個資、草稿不會公開。
    但提交過的內容仍永久留在歷史中，誤貼個資仍列教學重點。
  - **建在免費 GitHub 組織 `starwoven-studio`**，不放個人帳號下（`starwoven` 已被他人使用；名稱不綁 `.xyz`，因網域可能更換）：
    - 組織設定：Base permissions＝No permission、成員不得建立 repo。
    - 業主接手時加為組織擁有者即可，路徑與設定不變；換開發者時新人加入、原開發者退出。網站 repo 日後也可移入（第十二節）。
    - 2027 年公司註冊後，組織改為企業歸屬並加業主為擁有者。
- **效益**：編輯者誤操作碰不到程式碼；上傳圖片只讓內容 repo 變大（第八節）；內容提交不進網站 repo，開發者工作方式不變（第七節第 2 小節）。
- **代價（皆在開發端）**：建置與本機開發都要先取得內容 repo（第七節第 3 小節）；既有部落格 5 篇與封面要搬家；
  修改內容欄位（schema）時須同步更新內容 repo，不符的內容會在建置時被擋下（維持原站並通知），不會默默壞掉。

### 內容 repo 的安全措施（2026-11-24 定案）

前提：**編輯者帳號可能被盜**。目標是損害只限於「內容被亂改」（可從 git 歷史還原），不擴及訪客、伺服器與機密。
判斷原則：**能復原的壞掉從簡處理；不能復原的（資安、外洩）事先防範。**

1. **只接受 `.md`，不接受 `.mdx`**：MDX 可在建置時執行程式。Content Collections 只讀 `*.md`，Sveltia 設 `extension: md`。
2. **內文不得含原始 HTML**：`.md` 的原始 HTML（`<script>`、`<iframe>`、`onerror=` 等）會原樣輸出，在訪客瀏覽器執行。
   - 以 Markdown 解析結果檢查（**不用字串比對**，寫法變化太多）；出現原始 HTML 節點 → **建置失敗**（不默默刪除），網站維持上一版。
     **不設白名單**，`<strong>` 也不放行：編輯者不會手打 HTML，出現即視為帳號被盜。
   - **Markdown 引擎改用 `unified()`（`@astrojs/markdown-remark`）＋`remark-cjk-friendly`**（2026-11-24 定案）：
     Astro 7 預設引擎 satteri 無法辨識緊貼全形標點的粗體／斜體（`**「…」**` 會原樣露出星號），也無法以外掛修正；
     換引擎＋外掛後已實測正常，英文不受影響。編輯者按粗體按鈕即可，不需知道此限制。
     效能代價只在建置時；換引擎後須確認標題錨點、程式碼上色、內文圖片最佳化仍正常，並實測 Sveltia 粗體輸出的寫法。
   - 連結與圖片網址只允許 `https://`、`mailto:`、`tel:`、站內路徑（擋 `javascript:`、`http://` 等；2026-11-24 定案加入 `tel:`）。
     內文只寫網址文字 `www.xxx.com`（不分大小寫、未寫協定）時，自動連結補為 `https://`，不讓編輯者無故發布失敗；
     明寫的 `http://`（含 `[www.x](http://www.x)`）一律擋下（2026-11-25 定案）。
   - 須先解決 Sveltia 插圖輸出 HTML 的問題（第十三節第 2 點），否則編輯者正常操作就會建置失敗。
   - YouTube 改用專門欄位（第五節第 2 小節）。
   - CSP（瀏覽器端第二道防線）暫不做。
3. **Sveltia 設定檔放網站 repo**（`public/admin/config.yml`）：編輯者改不到表單驗證；表單與 `content.config.ts` 同 repo、一起改一起上線。
   該檔必然公開（瀏覽器須讀取），**不得放任何密碼或金鑰**。網站 repo 維持公開（2026-11-24 掃描全部歷史，未發現機密）。
4. **VPS 以唯讀 deploy key 拉取內容 repo**：只開這一個 repo、唯讀、不綁個人；不用個人權杖。
   - **歸屬與位置**：由建置帳號 `starwoven-build` 產生 ed25519 金鑰於 `/home/starwoven-build/.ssh/id_ed25519_starwoven_content`（`0600`；公鑰 `.pub` 為 `0644`），搭配 `/home/starwoven-build/.ssh/config`（`Host github.com`、`IdentitiesOnly yes`、`0600`）與已驗證 fingerprint 的 `known_hosts`（`0600`）；不得進任何 repo，列入第十二節第 7 項歸屬清單。
   - **外洩或重建 VPS 時更換步驟**：以 `starwoven-build` 產生新 key → 人類於 `starwoven-studio/starwoven-content` Settings → Deploy keys 登記新公鑰（不勾 Allow write access；若頁面顯示 `"Disabled by starwoven-studio"`，先至組織 Settings → Deploy keys 改為 Enabled）→ 驗證 `git ls-remote` 成功 → 於 GitHub 撤銷舊 key 並刪除 VPS 舊私鑰（完整指令見一次性切換 SOP 段 C／G，原文見 `git show f782a71:docs/cms-step3-vps-sop.md`；2026-12-02 已完成實測）。
5. **以非 root 專用帳號建置**（第七節第 4 小節）：圖片處理程式若有漏洞，特製圖片可能在建置時執行程式；專用帳號讀不到 `/etc/starwoven/app.env` 與同機其他服務。
6. **建置前檢查內容 repo 不含符號連結**：防止以捷徑檔讀取伺服器上的機密檔。
7. **組織強制成員開啟兩步驟驗證**：邀請編輯者後先有 **2 個月試用期**不強制，試用期結束後開啟（2026-12-04 定案）。
   - 理由：編輯者多為初次使用 GitHub 的非技術人員，先讓其熟悉發文再加驗證，降低推行阻力；損害已由本節其他措施限於可還原的內容。
   - 試用期間替代措施：組織 Owner 本身必須開啟 2FA；編輯者只給 Member 角色＋內容 repo Write 權限；請編輯者使用未於他處重複使用的密碼；邀請時即預告試用期後須開啟 2FA；不再參與者即移出組織。
   - 開啟前先請全員自行設定 2FA，確認完成後才開啟組織強制（未設定者會被自動移出組織）。

技術上無法防範的：帳號被盜後改文字、放詐騙連結、換圖片。靠兩步驟驗證、git 歷史還原與編輯者教學（不貼來路不明的連結與嵌入碼）。

### Repo 拆分原則（適用於日後所有模組）

- **依「部署或權限的邊界」拆，不依「功能」拆，也不提前拆。** 符合任一項才拆：
  1. 由不同的人修改（例：內容 → 內容 repo）；2. 部署方式或時機不同（例：常駐伺服器的論壇、購物後台）；3. 技術完全不同。
- **資料庫不做獨立共用模組**：資料庫屬於使用它的服務，共用等於重新綁在一起。
- **AI 抽卡服務現階段不拆**：前台用網站共用版型，本屬網站；前後端共用 `src/lib/ai/shared/`、同一開發者、流量不大，拆開要多維護一套建置部署、前後端分開協調，效益不明顯。
  - **重新評估時機**：需要會員帳號、付費或儲存使用者資料（需要資料庫）、改由不同開發者負責、部署互相干擾到影響營運、需要不同技術或機器。功能「數量」變多不構成理由。
  - **預留拆分**：新增 AI 功能遵守 `ai-platform-plan.md` 第十節檢查清單，日後要拆就是整個資料夾搬出。

**資料夾結構**：工作區頂層 `starwoven-workspace/` 本身不是 git repo（避免巢狀 git），其下並排 `starwoven-website/`、`starwoven-content/`（詳見工作區 `AGENTS.md`）。
VPS 工作區已於 2026-12-02 搬移並啟用於 `/srv/starwoven-workspace/`（舊 `/root` 路徑已移除，詳見第七節第 4 小節與 `docs/ops/vps-deploy-runbook.md` 權限表）。跨 repo 一律用相對路徑。

---

## 七、部署流程

### 1. 流程與觸發
```
編輯者在後台按「發布」
  → CMS 提交 commit 到內容 repo
  → VPS 每 5 分鐘檢查一次（systemd timer），發現新 commit
  → VPS：拉取內容 repo → 建置 → 結構檢查 → 同步靜態網站
  → 約 6～7 分鐘內上線（最多等一輪檢查＋可能跳過一輪的 1 分鐘＋建置時間）
```

**觸發方式：VPS 定時檢查（2026-11-24 定案）**——只由 VPS 往外連，不開新的對外入口，也不在 GitHub 存放 VPS 的鑰匙。
- **不用 GitHub Actions**：設定檔須放在內容 repo，編輯者有寫入權，可改寫設定檔竊取存在 GitHub 的 VPS 登入鑰匙。
- **不用 webhook（暫不需要）**：VPS 須對外開放接聽網址並正確驗證簽章，多一段要維護、可能寫錯的程式。日後嫌慢可加 webhook 呼叫同一支腳本，其餘不變。
- 每次先以 `git ls-remote` 比對版本號（數 KB），有新 commit 才拉取與建置；建置次數取決於發文量，與間隔無關。
- systemd timer：輪詢 timer（`systemd/starwoven-content-deploy.timer`）設 `OnCalendar=*:0/5`、`AccuracySec=1s`（預設 1 分鐘，會延後觸發），**不設 `Persistent=true`**；**不另設每日重建 timer**（原規劃供下架日期使用；2026-12-08 定案工作坊與交流會不做下架日期，故不實作，見第五節第 6 小節）。

### 2. 兩套部署腳本

| | 程式部署（正本 `scripts/deploy.sh` → `/usr/local/sbin/starwoven-program-deploy`） | 內容部署（`scripts/content-deploy.sh`） |
| :--- | :--- | :--- |
| 觸發 | 開發者／root 人工觸發 | `starwoven-content-deploy.timer` 每 5 分鐘輪詢 |
| 拉取 | 網站 repo（`starwoven-build` 先 `git pull --ff-only` 並重裝固定副本）＋**內容 repo 一併拉到最新** | **只拉內容 repo**（不拉 website） |
| `npm ci` | 會（`scripts/program-build.sh`；`.deploy-app/` 另有 `npm ci --omit=dev`） | 不會 |
| 建置、結構檢查、同步靜態網站 | 會（經 `scripts/deploy-common.sh`＋`scripts/check-public-env.mjs`＋`/usr/local/sbin/starwoven-publish-static`） | 會（經 `scripts/deploy-common.sh`＋無參數 `sudo -n /usr/local/sbin/starwoven-publish-static`） |
| 同步 AI 後端、重啟服務 | 會（`/usr/local/sbin/starwoven-publish-app`＋重啟 `starwoven-app` 與冒煙；線上占星中斷數秒） | 不會 |

**內容部署不得拉取網站 repo**：網站程式維持上次程式部署的版本，不會順帶上線尚未準備好的程式碼；開發者照現行方式推送程式即可。
例外：開發者部署了「需要新內容欄位」的程式碼時，須同時更新內容 repo，否則下一次內容部署會建置失敗（維持原站並通知）。

內容部署腳本的實作規格（2026-12-02 已完成 VPS 實測並啟用 timer）：
1. **加鎖**（`flock`）：與程式部署**共用同一把鎖** `/var/lib/starwoven-deploy/deploy.lock`（`root:starwoven-build` `0660`，目錄 `root:root` `0755`）；程式部署阻塞等待，內容部署採 non-blocking（拿不到鎖時透過寫入鎖 `.state.lock` 只更新 `last_check_at` 與 `result=locked`，不上架）；父行程鎖 fd 涵蓋 `sudo` 上架與狀態寫入全程。
2. **建置、結構檢查、同步**：兩套流程共用 `scripts/deploy-common.sh`（內容檢查與 build）與 `/usr/local/sbin/starwoven-publish-static`（先複製 `dist/` 至 `/var/lib/starwoven-deploy/.publish-static.XXXXXX` 0700 暫存快照消除 TOCTOU，再 `rsync -a --delete --delete-after --delay-updates --exclude=.well-known` 並設 `www-data:www-data`、`u=rwX,go=rX`）。程式部署於任何 rsync 前另以 `starwoven-build` 執行 `scripts/check-public-env.mjs` 驗證兩個 `PUBLIC_*_API_URL` 已編入 `dist/client/`。
3. **合併多次發布**：一輪至多建置一個明確 candidate SHA。新 SHA 才 `git fetch`；以 `git show -s --format=%ct <candidate>` 判斷未滿 60 秒時不 merge，寫 `pending_sha` 與 `result=skipped_fresh` 跳過；下一輪同 SHA 直接讀本地物件（不重用舊 `FETCH_HEAD`），滿 60 秒才確認乾淨可 fast-forward 並 `git merge --ff-only <candidate>`。
4. **防呆**：`blog/` 存在、內容 repo 無符號連結、**只計算 `blog/**/*.md`** 且大於 0（根目錄 `README.md` 不得計入）；root 靜態上架器獨立重算文章數並檢查 `dist/client/{index.html,404.html}`、`dist/server/entry.mjs` 與產物無 symlink。
5. **建置失敗時維持原站**：所有 build 與檢查在 rsync 前完成，失敗即不碰線上。第一次上線切換前由一次性切換 SOP（原文見 `git show f782a71:docs/cms-step3-vps-sop.md`）執行一次性 root-only 手動備份（static 含 `.well-known`、app 全量）與還原（rsync 前失敗不還原；同步已開始或線上已變才整套還原 static＋app、停用 timer）；常態不另建自動回滾系統。
6. **失敗不重試**：建置開始前即預寫 `attempted_sha` 與 `result=failed`（防止 cgroup OOM 時 unit 被 stop 而漏記失敗導致每 5 分鐘重複觸發），成功才改寫 `result=success`；同一 `attempted_sha` 失敗後不再自動重建，須有新 commit 或經人工執行完整程式部署才重試。
7. **記憶體上限（2026-12-02 更正實況並實測）**：2026-12-02 VPS 實機盤點為 RAM 7.5 GiB（available 4.8 GiB）、**實機有 4 GiB swap（已用 2 GiB）**（取代先前「無 swap」假設）。為免建置排擠 AI 與同機服務或吃 swap，內容 service（`systemd/starwoven-content-deploy.service`）與人工程式 build 的 `systemd-run` transient unit 均固定套用三項上限：`NODE_OPTIONS=--max-old-space-size=2048`、`MemoryMax=3G`、`MemorySwapMax=0`（建置 cgroup 禁用 swap；主機既有 swap 與其他服務不變）。2026-12-02 首次實測峰值：程式部署 `870656 KiB`（約 850 MiB，4 秒）、內容部署 `678904 KiB`（約 663 MiB，3 秒），均遠低於上限、無 OOM、未用 swap，維持原設定。
8. **每日強制重建**：**不實作**。原規劃供下架日期使用（每日凌晨重建移除過期項目）；2026-12-08 定案工作坊與交流會不做下架日期（第五節第 6 小節），故無此需求；timer 亦不設 `Persistent=true` 或每日日曆觸發。
9. **log 不得過濾錯誤訊息；成功與否只看本次執行結果**：以 `/usr/bin/time -v` 量測並記錄本次 `build_seconds`、`peak_rss_kib`、`article_count` 與 exit status；不從累積的歷史 log grep 字樣判定成功（同機另一 Astro 站建置失敗 10 天未被發現的教訓）。

### 3. 內容接入方式：`CONTENT_DIR` 直接讀取（2026-11-24 定案）

建置時由 Content Collections 直接讀取旁邊的內容資料夾（`glob()` 的 `base`），不複製、不用 git submodule。
- 預設 `../starwoven-content`，路徑以程式檔位置推導，不受執行目錄影響。VPS 不設 `CONTENT_DIR`，一律走預設。
- **內容資料夾不存在即建置失敗**：Astro 預設只警告並產出「零篇文章」的網站。所有環境同一規則，不提供空內容模式。
- **不用 submodule**：其長處「版本精確鎖定」非本站需求；每次發文都須在網站 repo 更新指標 commit，違反「內容部署不碰網站 repo」。
- **不用建置前複製**：開發機也須複製，私有內容可能被誤 commit 進公開的網站 repo；另有副本過期、本機無法即時預覽的問題。
- **網站 repo 不放範例內容**：目前沒有需要的人，且範例會帶來「正式環境誤讀範例」的風險。
  易錯情況（空日期、含 HTML、`javascript:` 連結）由功能測試的測試檔涵蓋，測試檔不得作為網站內容來源。
  重新評估時機：第二位開發者加入，或要設自動檢查（CI）時。
- **本機開發注意**：開發前先 `git pull` 內容 repo；切換內容來源前先停 dev 並刪 `.astro/`（否則出現 `LocalImageUsedWrongly`）；注意 Windows／Linux 檔名大小寫差異。

### 4. 建置帳號與 VPS 資料夾（2026-12-02 已切換上線）

- 建置以非 root 專用系統帳號 `starwoven-build`（`/usr/sbin/nologin`）執行；不沿用 AI 服務帳號 `starwoven`，避免削弱服務隔離。
- `/root` 為 `drwx------`，一般帳號進不去，因此 VPS 工作區搬至 `/srv/starwoven-workspace/`（`root:starwoven-build` `0750`，build 可進入但不能刪換兩個 repo 目錄項；`starwoven-content` 須先由 root 預建 `starwoven-build:starwoven-build` `0750` 空目錄再交 build clone）。搬完待驗收後移除舊位置，VPS 只留一份。
- **`.env` 搬移與驗收**：`starwoven-website/.env` 隨 repo 同檔案系統 `mv` 至 `/srv`，設為 `starwoven-build:starwoven-build` `0600`（`starwoven` 與 `www-data` 不可讀），僅允許包含 `PUBLIC_*` 變數（須含 `PUBLIC_WISHLIST_API_URL`、`PUBLIC_GACHA_API_URL`）；程式部署 rsync 前以 `scripts/check-public-env.mjs` 零洩漏比對產物（只輸出 `PASS`/`FAIL`），上線後由人類目視兩功能為正式 live 非 demo 狀態。
- **三帳號權限分工與 root 交接**：
  - `starwoven-build`：拉取 repo、執行 `npm`／build、於 `.deploy-app/` staging 執行 `npm ci --omit=dev`、持有內容 repo 唯讀 deploy key、讀寫狀態檔；讀不到 `/etc/starwoven/app.env`。
  - `root` 固定安裝副本（`root:root` `0755`，root 不得直接執行 repo 腳本或 root `npm`）：
    - `/usr/local/sbin/starwoven-program-deploy`（正本 `scripts/deploy.sh`）：人工程式部署 orchestrator。
    - `/usr/local/sbin/starwoven-publish-static`（正本 `scripts/publish-static.sh`）：固定無參數靜態上架器；`/etc/sudoers.d/starwoven-build`（`root:root` `0440`，正本 `deploy/starwoven-build.sudoers`，檔名不得含 `.`）僅開放單行 `starwoven-build ALL=(root) NOPASSWD: /usr/local/sbin/starwoven-publish-static ""`。
    - `/usr/local/sbin/starwoven-publish-app`（正本 `scripts/publish-app.sh`）：僅 root 可執行（build 無 sudo 權），於 `/var/lib/starwoven-deploy/.publish-app.XXXXXX` 建 0700 暫存快照、事前掃描拒絕絕對與逃逸 symlink 後以 `rsync -a --delete --safe-links` 同步至 `/opt/starwoven-app` 並設 `root:root`、`u=rwX,go=rX`。
- **B 層命名已定案維持現名（2026-12-02）**：`/var/www/starwoven`、`/opt/starwoven-app`、`/etc/starwoven/app.env`、`starwoven-app`、帳號 `starwoven` 均維持不改；完整帳號／權限表見 `docs/ops/vps-deploy-runbook.md`；七段式 VPS 執行步驟原文見 `git show f782a71:docs/cms-step3-vps-sop.md`。

### 5. 建置失敗通知（2026-11-24 定案：第一階段不做即時推播）

- **主要**：編輯者發現網站未更新即回報開發窗口。教學須說明：「後台顯示『已發布』只代表存檔成功；超過 15 分鐘網站仍未更新，請通知開發窗口。」
- **輔助**：程式部署與內容部署共用同一狀態檔 `/var/lib/starwoven-content-deploy/state`（單行 `key=value` 11 欄位：`last_check_at`、`last_build_at`、`last_build_seconds`、`remote_sha`、`pending_sha`、`attempted_sha`、`last_success_sha`、`result`、`failure_since`、`peak_rss_kib`、`article_count`；所有寫入均透過同目錄 `.state.lock` 串行原子 rename）；
  VPS 的 OpenClaw agent 每日 Telegram 回報時**只讀狀態檔**，失敗才查完整 journal。「最後檢查時間」停滯即代表排程停擺。不另新增通知去重機制：同 SHA 不重建自然避免重複 build 錯誤，失敗期間每日回報照常顯示目前失敗狀態。
- **log 與 journald**：無新內容或鎖忙時腳本不寫自訂 log（只更新狀態檔；systemd 自身的 Started／Finished metadata 屬可接受的排程紀錄，不關閉 journal）；建置時完整輸出至當次 systemd journal。
  journald 為全機共用設定，repo 正本 `deploy/journald-starwoven.conf` 採**條件式安裝**（保留註解欄位不預填未核准數值）；2026-12-02 盤點後人類決議維持主機現狀，未安裝 drop-in。
- 建置失敗時讀者看到上一版網站，之後所有發布（新增、修改、刪除）都會卡住，修好後一次上線。
- 日後若需要：失敗時即時推播至 Telegram。不採 Email（設定麻煩、易被當垃圾信）、GitHub Issue（需要可寫入的權杖）；LINE Notify 已於 2025 年停止服務。

---

## 八、圖片處理

- **repo 膨脹風險**：git 永久保存每個版本；10 位編輯者長期上傳數 MB 原圖，repo 持續變大、VPS 拉取變慢。
  方案 C 下只影響內容 repo，網站 repo 保持輕巧。
- **上傳時轉成 WebP，原檔不進 git**：轉檔必須在**提交之前**（編輯者瀏覽器內）完成。
  先提交原檔、事後轉檔刪除（例如 GitHub Actions）無效——原檔已進歷史，repo 不會變小，不採用。
  轉檔參數比照素材規範 WebP Q85，限制最大寬高（Sveltia 已驗證：Q85、最大 1920）。
- **不允許 GIF 與 SVG**（2026-11-24 定案，日後有需求再議）：GIF 不會轉 WebP，進 repo 後永久留在歷史中。
  以圖片欄位的 `accept` 在後台直接擋（只收 JPG、PNG、WebP、HEIC），不等到建置才失敗。
- **單檔大小上限**（第二道防線）：擋下 CMS 未轉檔或轉檔失敗的數 MB 原圖；建議 2～3 MB（第十二節）。大小上限擋不住 GIF，與 `accept` 兩者都要設。
- **建置時**：`astro:assets`（`image()`＋`<Image>`）產生 480／960／原寸（上限 1440）三種寬度，由瀏覽器依螢幕挑選。
  文章頁頂端封面須設 `loading="eager"`（`<Image>` 預設 lazy）。
- **建置快取**：多尺寸圖片與內容資料快取於 `node_modules/.astro/`，原圖未變即不重做。內容部署不跑 `npm ci`，快取保留；
  程式部署的 `npm ci` 會清掉。日後圖片多到程式部署變慢時，以 `cacheDir` 移出 `node_modules/`。
- **素材三分類**（圖片跟著它所屬的內容走）：版型素材（背景、圖示、404、OG、頁尾 QR、服務插圖）留網站 repo；
  內容素材（輪播海報、部落格封面、工作坊海報、影片縮圖）放內容 repo；中間地帶（團隊、課程照片）暫留網站 repo，該頁納入 CMS 時再搬。
  **圖片不得比它的資料先搬**（程式以 `/assets/...` 引用，先搬會破圖）；既有 5 篇封面隨文章搬入內容 repo 後，網站 repo 的舊檔才能刪。
- 以上仍不足時，再評估 Git LFS 或外部圖床。
- **兩套素材規範**：`AGENTS.md`「Asset management」（不得提交原始 PNG、轉 WebP Q85、人工檢查後上架、登錄 `image-prompts.md`）是為開發端素材設計的；
  CMS 上傳圖片改為建置時自動最佳化、編輯者自行檢查、不登錄 `image-prompts.md`。須於 `AGENTS.md` 明訂適用範圍。

---

## 九、CMS 選型：Sveltia CMS

### 1. 結論與理由
- **編輯體驗**：有台灣繁中介面（依瀏覽器語言切換）、上傳時於瀏覽器轉 WebP——直接影響不懂程式的編輯者是否願意自行操作。
- **可維護性與伺服器負載**：三個候選中最佳；在編輯者瀏覽器執行，只需一個登入轉接服務；靜態頁面＋設定檔，與 Astro 建置脫鉤；免費。
- **唯一缺點**（編輯者須持寫入權）：以方案 C 解決，方案 C 另有隱私與 repo 隔離效益（第六節）。
- **風險與退路**：尚未發布 1.0、主要由單一維護者開發。可鎖定版本自行提供，原作者停止維護既有版本照樣能用；
  設定檔格式與 Decap CMS 相容，必要時改用 Decap；內容是 repo 中的普通檔案，換任何 Git-based CMS 都不必搬資料，只要重寫設定檔。
- 備案 Pages CMS：2026-11-24 驗證通過，不啟用。
- 三方比較表與 v0.1 評估條件見驗證紀錄。

### 2. 登入轉接服務（2026-11-24 已架設）
- 採官方 `sveltia-cms-auth`，部署於 Cloudflare Workers 免費方案（`sveltia-cms-auth.unendless314.workers.dev`；程式副本在私有 repo `unendless314/sveltia-cms-auth`）。
- GitHub App `Starwoven Studio CMS`（屬 `starwoven-studio`）：權限只有 Contents 讀寫＋Metadata 唯讀（不開 Pull requests，本站不設審核）；不產生 private key；只安裝在內容 repo。
- Worker 變數全部設為 Secret（Text 類型會在自動部署時被覆蓋清掉）；`ALLOWED_DOMAINS` 正式上線後評估移除 `localhost`。
- 後台若突然無法登入，先檢查 workers.dev 網址是否被自動部署關閉、Secret 是否還在。
- **觀察項目**：Sveltia CMS Additions（2026-11-22 才發布 v1.0）另提供帳號密碼登入（**編輯者不需 GitHub 帳號**）、角色權限等；
  數個月後若穩定再評估改用（官方有遷移說明，內容不受影響）。

### 3. 未採用（各一句理由，詳見驗證紀錄）
- **Pages CMS**：線上版單點故障且第三方持有 repo 寫入權；自架須在 VPS 常駐 Next.js＋PostgreSQL，這台 VPS 同時是正式機、建置機與抽卡主機，不宜再加常駐服務。
- **Keystatic**：須加入 React（違反「不用 JS 框架」）、後台成為 Node 服務的新對外入口、Astro 新版支援可能落後而卡住安全更新、只有英文介面。
- **Decap CMS**：Sveltia 即為其改良版；Decap 託管服務 Turbo 須付費且尚在預覽。
- **TinaCMS**：自架複雜，主要功能依賴付費雲端服務。
- **自行開發 CMS 後台**：只採用既有開源方案。

---

## 十、對既有規範與文件的影響（定案後處理）

**已完成（CMS 實作第 1～3 步，2026-12-02 上線）**

| 對象 | 狀態 |
| :--- | :--- |
| `decisions.md` DEC-092 | 已登錄（架構與選型） |
| `AGENTS.md`「Repo state」 | 已同步：內容 repo 的位置與用途、本機開發如何取得內容 |
| `AGENTS.md`「Canonical sources of truth」 | 已同步：CMS 管理的內容，正本改為內容 repo 的檔案，`content-inventory.md` 不再登錄 |
| `AGENTS.md`「Asset management」 | 已同步：CMS 上傳圖片規範（第八節） |
| `AGENTS.md`「No fabrication」 | 已同步：CMS 內容由編輯者負責，開發者不草擬 |
| `AGENTS.md`「Styling conventions」 | 已同步：刪除「粗體緊鄰全形引號時改用 `<strong>`」（第六節第 2 點換引擎後不再需要）；既有部落格的 `<strong>` 已隨文章搬入內容 repo 並改回 `**` |
| `AGENTS.md`「Deployment」 | 已同步：`/srv/starwoven-workspace/` 路徑、三帳號分工與兩種部署流程（工作區頂層 `AGENTS.md` 同步；2026-12-02 已完成搬遷與上線） |

**後續階段遷移處理狀態**（第 2 階段工作坊、第 3 階段交流會、第 4 階段輪播／評價／影片頁、第 5 階段星靈出攤）

| 對象 | 狀態 |
| :--- | :--- |
| `decisions.md` DEC-086（首頁輪播） | 第三輪已完成改寫（詳見 `decisions.md` DEC-086）：海報改由編輯者在 CMS 直接上傳（WebP 存於內容 repo），不再存放 `public/assets/` 與 `design-assets/sd-assets/`；連結由編輯者自訂且不設預設值；不留保底圖、無海報時顯示提示框；海報原檔只留在業主的 Canva |
| `decisions.md` DEC-067；[`docs/archive/booth-plan.md`](../archive/booth-plan.md)（星靈出攤） | 第三輪已於 2026-12-31 上線（DEC-067 末句已同步，不再以出攤為現行 Apps Script 範例；DEC-038 為課程許願池，維持不變；試算表版舊規格已歸檔至 `docs/archive/booth-plan.md`）；舊 Apps Script 保留數日供退回，之後由人類停用，試算表留作紀錄 |
| `content-inventory.md` | 第 1.1 節（出攤、輪播）、第 1.4 節（學員評價）、第 3.3 節（交流會）、第 3.4 節（工作坊）、第 10 節（星靈放映室）及部落格相關記載，皆已改為「見 CMS」 |
| `known-issues/README.md` 第 22 項 | 工作坊（第 2 階段）遷移後改由編輯者在 CMS 處理（影片頁第 22 項亦已於第三輪結案並移入 `resolved.md`） |
| `design-assets/announcements/` | 第三輪已完成封存（`README.md` 已改為「已封存，不再新增」，不刪除既有原檔）；網站用的 WebP 保存在內容 repo |

---

## 十一、明確不做

- **下架日期與自動下架**：何時下架由編輯者決定（第五節第 6 小節）。
- **發布前審核流程**：開發窗口確認不需要（第一節）。
- **將星靈扭蛋納入 CMS**：訪客寫入，且抽獎碼屬機密。
- **這一輪（工作坊、交流會）就一併遷移星靈出攤或許願池**：第三節（星靈出攤列第五階段、許願池列第六階段）。
- **自行開發 CMS 後台**：第九節。
- **讓編輯者持有網站 repo 寫入權、以同一 repo 的分支區隔內容**：第六節。
- **現階段拆分 AI 抽卡服務**：第六節「Repo 拆分原則」。
- **前端即時讀取 CMS 內容**：第一節第 3 點。
- **MDX 與內文原始 HTML**：第六節安全措施。
- **以 GitHub Actions 觸發內容部署**：第七節第 1 小節。
- **git submodule、建置前複製、網站 repo 放範例內容**：第七節第 3 小節。
- **第一階段的即時失敗推播**：第七節第 5 小節。

---

## 十二、待決事項

已定案項目的沿革見驗證紀錄。

| # | 事項 | 決定者 |
| :--- | :--- | :--- |
| 1 | ~~工作坊卡片代碼要自動產生或不顯示~~：**已結案（2026-12-08 定案）**——`/courses` 整頁不再顯示卡片代碼，CMS 不設此欄位 | 開發窗口（已定案） |
| 2 | ~~交流會費用、說明是否納入 CMS~~：**已結案（2026-12-08 定案）**——現有欄位全部納入 CMS（標題、費用、費用附註、主題、場次〔日期、時間〕、說明、照片） | 開發窗口（已定案） |
| 3 | ~~影片頁版型、導覽列位置~~：**已結案（2026-12-31）**——業主同意版型；導覽列「星靈放映室」放在「星靈專欄」之後，實作時立 DEC-093 | 業主／開發窗口（已定案） |
| 4 | ~~星靈出攤時效由即時變為約 6～7 分鐘~~：**已結案（2026-12-31）**——業主接受 | 業主（已定案） |
| 5 | ~~圖片大小上限、上傳轉檔參數~~：**已結案**——後台現行設定為單檔 2 MB、WebP Q85、最大邊長 1920 | 開發者（已定案） |
| 6 | 網站 repo 是否移入 `starwoven-studio` 組織（會再改一次 git 遠端網址，GitHub 會自動轉址） | 開發者 |
| 7 | 整理「服務與帳號歸屬清單」（Hetzner、網域、Google 帳號、GA、AI 供應商、Cloudflare、GitHub 組織與 App、內容 repo deploy key 等），供日後交接；能以業主或團隊名義申請者，優先以其名義申請 | 開發者／業主 |
| 8 | ~~B 層命名~~：**已結案（2026-12-02 定案維持現名）**——`/var/www/starwoven`、`/opt/starwoven-app`、`/etc/starwoven/app.env`、`starwoven-app` 與帳號 `starwoven` 均不改名（同機他站已以前綴區分、certbot webroot 綁定 `/var/www/starwoven`）；僅工作區搬至 `/srv/starwoven-workspace/` | 開發者（已定案） |

---

## 十三、正式開放給編輯者前必須處理的問題

技術驗證（2026-11-24）發現的問題；實測經過與數據見驗證紀錄。**狀態依 2026-12-06 之 repo 端證據逐項標示**；編輯者教學文件另案，尚未撰寫。

1. **選填欄位留空會讓建置失敗**（狀態：**技術端已處理**）：Sveltia 對空白欄位寫入 `''`。schema 須把 `''` 視同未填（spike 已示範），所有選填日期／數字欄位比照；`public/admin/config.yml` 已設 `output.omit_empty_optional_fields: true`（空值不寫出），無須再查。
   - **YAML 字串單引號防呆（`output.yaml.quote: single`，2026-12-31 補記）**：Sveltia 5.6.7 預設存檔會替 `true`、`12345` 等文字加引號，但不會替 `2026-01-10` 這種日期樣式的文字加；Astro YAML 會把它解析成 `Date` 物件，導致字串欄位驗證失敗、全站內容自動更新停住。`public/admin/config.yml` 已開啟 `output.yaml.quote: single`，**後續新增 collection 或欄位時不得移除此設定**；若新增日期型欄位（如 `pubDate`、`publishedAt`），build schema 須同時接受單引號字串與無引號 `Date`。
2. **內文插圖會破圖，且建置抓不到**（**最優先**；狀態：**技術端已處理；教學另案**）：插圖存到全站 `/media/` 而非文章的 `images/`，且編輯器輸出 HTML（`<figure><a><img>`），Astro 不處理 → 線上 404。
   須指定內文欄位的圖片資料夾、限制編輯器只產生 Markdown 圖片（不含連結／圖說）；並在建置時檢查「內文引用的圖片是否存在」，不存在即建置失敗（2026-11-24 定案）。與第六節「內文不得含原始 HTML」一起處理。
3. **動畫 GIF 不轉檔**（狀態：**技術端已處理；教學另案**）：不允許 GIF，以 `accept` 在後台擋，並設單檔大小上限（第八節）；寫進教學。
4. **上傳檔名保留原名**（如 `IMG_20260705_185236_1.webp`，含 `_`）（狀態：**已處理**）：開啟 Sveltia 的 `slugify_filename: true`
   （設於 `media_libraries`，轉小寫、空格與無效字元換成 `-`）。實測底線確實保留（檔名保留中文與 `_`）；人類於 2026-12-01 定案將 CMS 上傳圖片列為命名規則例外（見 `AGENTS.md`「Naming」）。
5. **一次發布產生兩個 commit**（先圖、後文）（狀態：**已處理**）：由定時檢查合併，並以「最新 commit 不到 1 分鐘則跳過」避開中間狀態（第七節第 2 小節第 3 點）。
6. 照片 1440×1920 仍有 601 KB（狀態：**未做、非必須**）：可考慮最大寬高降到 1600；Astro 會再壓縮，非必要。
7. **Slug 須手動輸入英數**，輸入中文或空格會被擋（錯誤訊息為英文）（狀態：**維持手動＋後台驗證；教學另案**）：寫進教學，或改為自動產生（如日期＋短碼）。
8. **YouTube 專門欄位待決細節**（狀態：**部分已定案**）：
   - **工作坊（2026-12-08 定案）**：只接受 Shorts **直式 9:16**、以**手機瀏覽為優先**；網址中的起始時間（`t=`）**一律忽略、從頭播放**（不保留起點、不接受秒數）。
   - **影片頁（2026-12-10 已定案，見 [`videos-plan.md`](videos-plan.md)）**：直式／橫式判斷（由網址自動分區：`/shorts/` → 短影音、`watch?v=`／`youtu.be/` → 完整影片）、放置位置（同頁分「完整影片」與「短影音」兩區）、「先顯示封面圖、點擊才原地載入播放器（帶 `autoplay=1`）」，以及網址中的起始時間（`t=`）比照工作坊**一律忽略、從頭播放**（不保留起點、不接受秒數）。
   - **部落格等其他用途（仍待決）**：直式／橫式判斷、放置位置、一篇幾支、是否保留網址中的起始時間（`t=`，只接受數字秒數）。
9. **HEIC 未驗證**（狀態：**未驗證（HEIC）**）：以 iPad（相機格式設「高效率」）在 Safari 後台直接從相簿上傳補測；iPadOS 若先自動轉成 JPG，也一併記錄。
10. **清除測試殘留**（狀態：**已清除**）：內容 repo 的測試 commit（`cms-test-1` 文章、照片、GIF）於邀請編輯者前刪除（刪檔或刪 repo 重建皆可）；`public/admin/config.yml` 的 `site_domain: localhost` 正式版移除。
