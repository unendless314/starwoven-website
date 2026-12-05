# VPS 部署與權限操作手冊（日常 runbook）

> **文件地位**：本檔為 CMS 第 3 步上線後**日常照做的操作手冊**，內容取自原「CMS 第 3 步：VPS 部署改造逐步 SOP」
> 之 §0（總覽、禁止事項、權限表與前提對照）與附錄 A／B（日常程式部署標準流程、已知殘餘風險與
> 異常處理），**規則內容原樣搬過來、未改寫**。
> **一次性切換 SOP（段 A～G）已於 2026-12-02 完成**（website `main` merge `0a718f9`、content
> `496f25e`；journald 維持現狀；一次性切換備份 `/var/lib/starwoven-deploy/pre-step3-backup-20261202T090720Z`
> 保留待人類核准另刪）。原檔已於 2026-12-06 刪除（人類決策 D2），**完整原文保留於 git 歷史：
> `git show f782a71:docs/cms-step3-vps-sop.md`**（含段 A～G 逐步指令、「【人類步驟】」閘門與逐段
> 停止／回滾規則）。
> **日常部署看「附錄 A」；切勿重跑 §0.1 的切換順序**（該順序僅為已完成流程的紀錄）。
> **對應規格**：`docs/cms-plan.md` 第六／七節；原始切換計畫見工作區頂層
> `.herdr/notes/2026-12-02-cms-step3-plan.md`（非本 repo 檔案）。
> **適用對象**：非本專案開發者、逐字照做的 VPS agent（`root` 權限），以及負責核准、GitHub 設定與目視驗收的人類操作者。
> **仍適用的運作規則**：
> 1. 本機程式碼與設定正本在 `starwoven-website` repo；VPS 只做 `git pull`、安裝固定副本、建置與部署。
> 2. **零洩漏原則**：本手冊任何指令皆**不得**輸出 SSH 私鑰、`/etc/starwoven/app.env` 或網站 `.env` 的值；
>    `.env` 盤點僅列變數名稱，產物驗收一律透過 repo 正本 `scripts/check-public-env.mjs` 輸出 `NAME=PASS/FAIL`。
> 3. 一次性切換階段的「每段結束即停、完整回貼原始輸出」「【人類步驟】不得代做」規則隨段 A～G 一併刪除；
>    日後若要重建 VPS，須依 `git show f782a71:docs/cms-step3-vps-sop.md` 的原文自段 A 起逐段執行，
>    **嚴禁跨段續跑**。

---

## 0. 總覽、禁止事項、權限表與前提對照

### 0.1 切換順序

> 下列為 2026-12-02 **已完成**的一次性切換順序紀錄；段 A～G 原文見 `git show f782a71:docs/cms-step3-vps-sop.md`。**切勿重跑**本段流程（日常部署請直接看「附錄 A」）。

```text
段 A（唯讀盤點，含 journald 現況與 .env 名稱）
  → 【人類核准】確認盤點、決定 D03 journald 數值
  → 段 B（建立 starwoven-build 帳號、/srv 搬家、權限與秘密隔離驗證）
  → 段 C（建置帳號產生新 deploy key → 【人類步驟】GitHub 登記 read-only 並核對舊 key → clone 內容 repo）
  → 【人類／Orchestrator 閘門】合併 website feat/cms-content-source 至 main
  → 段 D（新路徑 pull、安裝三支固定副本＋sudoers＋unit；timer 維持停用）
  → 段 E（空間檢查、一次性手動備份含 .well-known、首次完整程式部署與驗證）
  → 段 F（正向 sudo、內容部署實測與 no-op、真實 flock 競態測試、啟用 timer → 【人類步驟】正式站目視驗收）
  → 段 G（【人類逐項核准】精準清理舊路徑／舊 key／Trash／舊備份、更正 VPS agent skill、最終回報）
```

### 0.2 SOP 禁止事項（違反任一項立即停止）

- **不得**在 VPS 修改 repo 內容、建立 commit、或自行撰寫部署／驗收腳本與讀值 one-liner。
- **不得**以 `root` 直接執行 repo 內腳本（root 只執行安裝至 `/usr/local/sbin/starwoven-*` 的副本），亦不得以 `root` 執行 `npm`。
- **不得**自創 cron、timer、webhook、每日強制重建或即時 Telegram 推播。
- **不得**修改 B 層現名（`/var/www/starwoven`、`/opt/starwoven-app`、`/etc/starwoven/app.env`、`starwoven-app`、`starwoven` 帳號）、`nginx` 設定，或同機其他三站（`astroplate`、`exopolitics`、`openai-proxy`）及其後端與權限。
- **不得**執行 `apt upgrade`、系統更新、reboot 或清除 swap。
- **不得**印出私鑰、`/etc/starwoven/app.env`、`/etc/starwoven/app.env.bak-*` 或網站 `.env` 的值。
- **不得**用 grep 歷史 log 判定 Astro build 成功（成功與否只看本次執行 exit status）。
- **不得**用 `git reset --hard` 掩蓋髒工作樹。
- **不得**使用萬用字元（`*`、`?`、`[]`）執行刪除，或刪除任何未經人類逐項核准的路徑。

### 0.3 Repo 正本與 VPS 固定安裝副本對照

| Repo 正本（`/srv/starwoven-workspace/starwoven-website/` 下） | VPS 安裝位置 | 執行者與權限 |
| :--- | :--- | :--- |
| `scripts/deploy.sh` | `/usr/local/sbin/starwoven-program-deploy` | `root` 人工觸發（`root:root` `0755`） |
| `scripts/publish-static.sh` | `/usr/local/sbin/starwoven-publish-static` | `root`；`starwoven-build` 僅能以無參數 `sudo -n` 觸發（`root:root` `0755`） |
| `scripts/publish-app.sh` | `/usr/local/sbin/starwoven-publish-app` | 僅 `root` orchestrator／SOP（`root:root` `0755`；build 無權觸發） |
| `scripts/program-build.sh` | 留在 repo | `starwoven-build`（由 orchestrator 以 `systemd-run` 啟動） |
| `scripts/content-deploy.sh` | 留在 repo | `starwoven-build`（由 `starwoven-content-deploy.service` 啟動） |
| `scripts/deploy-common.sh` | 留在 repo | 僅建置帳號腳本 `source`（root 副本嚴禁 `source`） |
| `scripts/check-public-env.mjs` | 留在 repo | `starwoven-build`（由 `deploy.sh` 與 SOP 以 `node` 執行） |
| `deploy/starwoven-build.sudoers` | `/etc/sudoers.d/starwoven-build`（**檔名不得含 `.`**） | `root:root` `0440` |
| `systemd/starwoven-content-deploy.service` | `/etc/systemd/system/starwoven-content-deploy.service` | `root:root` `0644` |
| `systemd/starwoven-content-deploy.timer` | `/etc/systemd/system/starwoven-content-deploy.timer` | `root:root` `0644` |
| `deploy/journald-starwoven.conf` | `/etc/systemd/journald.conf.d/starwoven.conf`（**條件式**） | `root:root` `0644`（未經段 A 後人類核准數值不得安裝；段 A 原文見 `git show f782a71:docs/cms-step3-vps-sop.md`） |

### 0.4 帳號、擁有者與權限表

| 路徑 | `owner:group` | mode 與重點 |
| :--- | :--- | :--- |
| `/home/starwoven-build` | `starwoven-build:starwoven-build` | `0700`；`nologin` 系統帳號，供 SSH 與 npm cache 使用 |
| `/home/starwoven-build/.ssh` | `starwoven-build:starwoven-build` | `0700` |
| `~/.ssh/id_ed25519_starwoven_content`、`config`、`known_hosts` | `starwoven-build:starwoven-build` | `0600`（公鑰 `.pub` 為 `0644`） |
| `/srv/starwoven-workspace` | `root:starwoven-build` | `0750`；build 可進入但不能刪換 repo 目錄項（由 root 預建 `starwoven-content` 空目錄後再交 build clone） |
| `/srv/starwoven-workspace/starwoven-website` 與 `starwoven-content`（含 `.git`） | `starwoven-build:starwoven-build` | 目錄 `0750`、一般檔 `0640`、執行檔 `0750`；`starwoven` 與 `www-data` 不可讀 |
| `/srv/starwoven-workspace/starwoven-website/.env` | `starwoven-build:starwoven-build` | `0600`；隨 repo `mv`；僅含 `PUBLIC_*`；`starwoven` 與 `www-data` 不可讀 |
| `.../starwoven-website/dist/`、`.deploy-app/` | `starwoven-build:starwoven-build` | `0750`；`.deploy-app/` 已 git-ignore |
| `/var/lib/starwoven-deploy` | `root:root` | `0755`；內含兩支 publisher 執行期暫存快照 `.publish-static.XXXXXX`、`.publish-app.XXXXXX`（`root:root` `0700`，離開自動刪除）；一次性切換備份另建於其下 `0700` 子目錄 |
| `/var/lib/starwoven-deploy/deploy.lock` | `root:starwoven-build` | `0660`；root 與 build 開啟同一 inode flock，build 不可 unlink |
| `/var/lib/starwoven-content-deploy` | `starwoven-build:starwoven-build` | `0750`；狀態檔、暫存檔與原子 rename |
| `/var/lib/starwoven-content-deploy/state` | `starwoven-build:starwoven-build` | `0640`；單行 `key=value`，無密碼，OpenClaw 以 root 唯讀 |
| `/var/lib/starwoven-content-deploy/.state.lock` | `starwoven-build:starwoven-build` | `0640`；所有 state 寫入（含 root `deploy.sh` 經 `runuser`）先取此寫入鎖 |
| `/usr/local/sbin/starwoven-program-deploy`、`-publish-static`、`-publish-app` | `root:root` | `0755`；build 不可寫 |
| `/etc/sudoers.d/starwoven-build` | `root:root` | `0440`；**檔名不可含 `.` 或 `~`**；單行 `NOPASSWD:` static publisher＋`""` |
| `/etc/systemd/system/starwoven-content-deploy.{service,timer}` | `root:root` | `0644` |
| `/etc/systemd/journald.conf.d/starwoven.conf`（條件式） | `root:root` | `0644`；全機共用，須人類核准數值才安裝 |
| `/var/www/starwoven` | `www-data:www-data` | 維持現制（`u=rwX,go=rX`）；rsync 排除 `.well-known`；build 無直接寫入權 |
| `/opt/starwoven-app` | `root:root` | `u=rwX,go=rX`（`0755`/`0644`）；AI 帳號 `starwoven` 唯讀可執行；build 無直接寫入權 |
| `/etc/starwoven`、`/etc/starwoven/app.env` | `root:root` | `0700`／`0600`；完全不變 |
| `starwoven-app.service` 與執行程序 | unit `root:root`；程序 `starwoven:starwoven` | `0644`；維持現制 |

**建置帳號（`starwoven-build`）指令邊界**：
- 一般身份：固定兩個 repo 的 `git` 操作（內容 timer 不拉 website）、`npm ci`、`npm run build`、`.deploy-app/` 的 `npm ci --omit=dev`、`check-public-env.mjs`、狀態檔讀寫。
- `sudo` **唯一允許**：`sudo -n /usr/local/sbin/starwoven-publish-static`（不得帶任何參數）。
- **明確不可 `sudo`**：`starwoven-program-deploy`、`starwoven-publish-app`、`rsync`、`chown`、`chmod`、`npm`、`git`、`systemctl`、`journalctl`、`bash`/`sh` 或任意帶參數路徑。

### 0.5 記憶體上限與量測依據

- **主機實況（2026-12-02 盤點）**：Ubuntu 24.04.5 arm64、RAM 7.5 GiB（available 4.8 GiB）、swap 4.0 GiB（已用 2.0 GiB）。主機現有 swap 與其他服務設定維持不變，但**建置程序禁止使用 swap**。
- **已定案三項建置上限**（同時套用於 `starwoven-content-deploy.service` 與人工程式 build 的 transient unit）：
  - `NODE_OPTIONS=--max-old-space-size=2048`（V8 old-space 2048 MiB；不套 `starwoven-app`）
  - `MemoryMax=3G`（整個 build cgroup 上限，涵蓋 V8 外圖片處理與子程序）
  - `MemorySwapMax=0`（建置 cgroup 禁用 swap；依賴 cgroup v2 swap accounting）
- **量測方式**：`deploy-common.sh` 優先以 `/usr/bin/time -v npm run build` 記錄 `build_seconds` 與 `peak_rss_kib`（Maximum resident set size），並輸出至當次 journal 與 `state`。若本機未安裝 GNU time，段 A 回報後僅可經人類核准單獨安裝 `time` 套件（不順手更新其他套件）；段 A 原文見 `git show f782a71:docs/cms-step3-vps-sop.md`。
- **首次實測原則**：若正常 build 在 2 GiB／3 GiB 下遭 OOM kill，記錄失敗與 `dmesg`／journal，**禁止自動調高或停用其他服務**；由人類依首次真實峰值與當時其他服務用量決定是否調整。

### 0.6 未驗證技術前提實測對照（Plan 第 8 節 10 項）

| 前提 ID | 驗證重點 | 實測段落 |
| :--- | :--- | :--- |
| **P07** | 2 GiB heap／3 GiB MemoryMax 對真實 build 足夠且不排擠他站 | 段 E（E1, E3, E4）、段 F（F2） |
| **P08** | cgroup v2 swap accounting 支援 `MemorySwapMax=0` | 段 A（A3）、段 D（D6） |
| **P09** | VPS 有 GNU time（`/usr/bin/time`）可記峰值 RSS | 段 A（A2）、段 E（E3）、段 F（F2） |
| **P10** | root 程式部署與 build 內容部署共用同 inode flock、fd 涵蓋 sudo、阻塞／locked 語意 | 段 F（F4） |
| **P12** | `starwoven-build` 讀不到他人秘密且 `fs.protected_hardlinks=1` | 段 A（A1）、段 B（B4） |
| **P13** | arm64 上 build staging 跑 `npm ci --omit=dev` 後 root 同步可正常啟動 AI 服務 | 段 E（E3, E4） |
| **P14** | journald 現行設定／用量盤點與人類核准（條件式 drop-in） | 段 A（A5）、段 D（D5） |
| **P15** | 一次性手動備份（含 `.well-known`）與還原 dry-run 空間／權限確認 | 段 E（E1, E2） |
| **P16** | `nologin` 系統帳號於 `runuser`／systemd 下使用 SSH key、npm cache 與 build | 段 B（B1）、段 C（C1, C3）、段 D（D6）、段 F（F2） |
| **P18** | `.env` 只含核准的 `PUBLIC_*`、搬移後 0600、產物三項 PASS＋人類目視非 demo | 段 A（A7）、段 B（B4）、段 E（E3, E4）、段 F（F4, F6） |

> 上表「實測段落」欄所列段 A～F 屬一次性切換 SOP 的段落（該 SOP 已於 2026-12-06 刪除），原文見 `git show f782a71:docs/cms-step3-vps-sop.md`；本表僅作查證索引，不得依此重跑切換步驟。

---

## 附錄：日常程式部署與已知異常處理

### A. 日後日常程式部署標準流程（Plan §2.1）

每次網站程式碼有更新需上線時，依以下三步執行（確保當次即使用新版固定副本，不自我更新、不直接以 root 跑 repo 腳本）：

```bash
# 1. 以 build 帳號拉取最新 website main
runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-website pull --ff-only origin main

# 2. 以 root 重裝三支固定程式並比對 hash
WEBSITE_DIR="/srv/starwoven-workspace/starwoven-website"
install -o root -g root -m 0755 "$WEBSITE_DIR/scripts/deploy.sh" /usr/local/sbin/starwoven-program-deploy
install -o root -g root -m 0755 "$WEBSITE_DIR/scripts/publish-static.sh" /usr/local/sbin/starwoven-publish-static
install -o root -g root -m 0755 "$WEBSITE_DIR/scripts/publish-app.sh" /usr/local/sbin/starwoven-publish-app
sha256sum \
  "$WEBSITE_DIR/scripts/deploy.sh" /usr/local/sbin/starwoven-program-deploy \
  "$WEBSITE_DIR/scripts/publish-static.sh" /usr/local/sbin/starwoven-publish-static \
  "$WEBSITE_DIR/scripts/publish-app.sh" /usr/local/sbin/starwoven-publish-app

# 3. 執行固定 root orchestrator
/usr/local/sbin/starwoven-program-deploy
```

### B. 已知殘餘風險與異常處理

1. **建置進行期間 `state` 暫時顯示 `result=failed`**
   - **原因**：`content-deploy.sh` 刻意於建置開始前先預寫 `attempted_sha` 與 `result=failed`，避免因 cgroup OOM（systemd 預設 `OOMPolicy=stop`）中止而未記錄失敗、導致每 5 分鐘重複觸發同版本 OOM；建置與上架成功後才會改寫為 `result=success`。
   - **處置**：先查 `systemctl is-active starwoven-content-deploy.service`；若為 `activating`，屬正常進行中，等待結束再看 `state` 與 journal。

2. **git／SSH 連線卡住長時間佔住部署鎖**
   - **原因**：目前 git／SSH 未設 `ConnectTimeout`，遠端網路異常時 `git ls-remote` 或 `git fetch` 可能長時間掛起並持有 `/var/lib/starwoven-deploy/deploy.lock`，使後續 timer 記為 `locked` 或人工程式部署持續等待。
   - **排查與處置**：
     ```bash
     systemctl status starwoven-content-deploy.service --no-pager
     ps -ef | grep -E 'content-deploy|program-deploy|git|ssh' | grep -v grep
     lslocks | grep deploy.lock || true
     ```
     確認為網路掛起後，經人類核准以 `systemctl stop starwoven-content-deploy.service` 中止卡住的 unit，再檢查 `state` 與網路連線。

3. **內容 repo 工作樹不乾淨或無法 fast-forward**
   - **原因**：`content-deploy.sh` 發現工作樹不乾淨或無法 fast-forward 至遠端 SHA 時，會保留原狀不強行修改，並將該 `candidate_sha` 記為 `result=failed`（同 SHA 不會自動重試）。
   - **排查與處置**：先以唯讀指令檢查原因（**嚴禁盲目 `git reset --hard`**）：
     ```bash
     runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-content status
     runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-content log -n 5 --oneline
     ```
     由人類指示排除異常並使工作樹恢復乾淨可 fast-forward 後，執行一次完整程式部署 `/usr/local/sbin/starwoven-program-deploy` 重新建置與更新 `state`。

4. **建置觸發 OOM kill（`MemoryMax=3G`／`MemorySwapMax=0`）**
   - **現象**：`state` 保留該 SHA 為 `result=failed`，同 SHA 不再自動重試；`journalctl -u starwoven-content-deploy.service` 與 `dmesg -T` 出現 OOM 紀錄。
   - **處置**：完整回貼 journal、state 與 `free -h` 交人類評估是否調整記憶體上限；**嚴禁未經人類核准自動調高上限或清空 `state`**。人類核准調整並部署新設定後，以人工完整程式部署重試該 SHA。
