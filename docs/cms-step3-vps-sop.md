# CMS 第 3 步：VPS 部署改造逐步 SOP

- **文件地位**：本檔為 CMS 第 3 步 VPS 改造與上線切換之**唯一正本**，對應 `docs/cms-plan.md` 第六／七節與 `.herdr/notes/2026-12-02-cms-step3-plan.md`。
- **執行狀態**：已於 **2026-12-02** 依本 SOP 完成首次切換上線（website `main` merge `0a718f9`、content `496f25e`；journald 維持現狀；`/var/lib/starwoven-deploy/pre-step3-backup-20261202T090720Z` 保留待約一週後經人類核准另刪）；本檔留存作為日後重建 VPS 與日常部署（附錄）參考。
- **適用對象**：非本專案開發者、逐字照做的 VPS agent（`root` 權限），以及負責核准、GitHub 設定與目視驗收的人類操作者。
- **運作規則**：
  1. 本 SOP 分為 **A～G 七段**。**每段結束後，VPS agent 必須立即停止並完整回貼原始輸出**（不可摘要、不可省略），經人類／開發端核對並明確指示後，才可進入下一段。**嚴禁跨段續跑。**
  2. 凡標記 **`【人類步驟】`** 者，必須由人類親自操作並回覆結果，VPS agent 不得代做或跳過。
  3. 本機程式碼與設定正本在 `starwoven-website` repo；VPS 只做 `git pull`、安裝固定副本、建置與部署。
  4. **零洩漏原則**：本 SOP 任何指令皆**不得**輸出 SSH 私鑰、`/etc/starwoven/app.env`、或網站 `.env` 的值；`.env` 盤點僅列變數名稱，產物驗收一律透過 repo 正本 `scripts/check-public-env.mjs` 輸出 `NAME=PASS/FAIL`。

---

## 0. 總覽、禁止事項、權限表與前提對照

### 0.1 切換順序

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
| `deploy/journald-starwoven.conf` | `/etc/systemd/journald.conf.d/starwoven.conf`（**條件式**） | `root:root` `0644`（未經段 A 後人類核准數值不得安裝） |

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
- **量測方式**：`deploy-common.sh` 優先以 `/usr/bin/time -v npm run build` 記錄 `build_seconds` 與 `peak_rss_kib`（Maximum resident set size），並輸出至當次 journal 與 `state`。若本機未安裝 GNU time，段 A 回報後僅可經人類核准單獨安裝 `time` 套件（不順手更新其他套件）。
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

---

## 段 A：唯讀盤點（對應 S4-T1）

- **目的**：在不修改任何檔案的前提下，確認主機環境、工具、cgroup v2 swap accounting、journald 現況、舊 repo 與 `.env` 狀態、搬家前提與殘留檔案清單。
- **前置條件**：SSH 以 `root` 登入 VPS；本段嚴禁任何寫入操作。

### 指令（逐字複製執行）

#### A1. 主機資源、時鐘同步與 hardlink 保護（P09、P12）

```bash
id
uname -a
free -h
swapon --show
df -h / /srv /var /opt /root
timedatectl
sysctl fs.protected_hardlinks
```

#### A2. 工具版本與 GNU time 檢查（P09）

```bash
node --version
npm --version
git --version
rsync --version | head -n 2
flock --version
sudo --version | head -n 2
if [ -x /usr/bin/time ]; then /usr/bin/time --version; else echo "NO_GNU_TIME"; fi
```

#### A3. cgroup v2 與 swap accounting 確認（P08）

```bash
cat /proc/self/cgroup
find /sys/fs/cgroup -maxdepth 3 -name memory.swap.max -print -quit
SWAP_MAX_FILE="$(find /sys/fs/cgroup -maxdepth 3 -name memory.swap.max -print -quit)"
if [ -n "$SWAP_MAX_FILE" ]; then echo "FOUND=$SWAP_MAX_FILE"; cat "$SWAP_MAX_FILE"; else echo "MISSING_MEMORY_SWAP_MAX"; fi
```

#### A4. 服務、同機他站、timer／cron 與 nginx 狀態

```bash
systemctl --failed --no-pager
systemctl is-active nginx starwoven-app || true
systemctl list-units --type=service --state=running --no-pager | grep -E 'starwoven|astroplate|exopolitics|openai|nginx|openclaw' || true
systemctl list-timers --all --no-pager | grep -i starwoven || echo "NO_STARWOVEN_TIMER"
crontab -l 2>&1 || true
nginx -t
```

#### A5. journald 現行設定與磁碟用量（P14，供 D03 人類決定）

```bash
systemd-analyze cat-config systemd/journald.conf
journalctl --disk-usage
ls -la /etc/systemd/journald.conf.d 2>&1 || true
```

#### A6. 舊 website repo 狀態、remote、檔案系統與 symlink 檢查

```bash
OLD_WEBSITE="/root/.openclaw/workspace/starwoven-workspace/starwoven-website"
git -C "$OLD_WEBSITE" status --short
git -C "$OLD_WEBSITE" rev-parse --abbrev-ref HEAD
git -C "$OLD_WEBSITE" rev-parse HEAD
git -C "$OLD_WEBSITE" remote -v
stat -c '%d %U:%G %a %n' "$OLD_WEBSITE" /srv
find -P "$OLD_WEBSITE" -path "$OLD_WEBSITE/.git" -prune -o -type l -printf '%p -> %l\n'
```

#### A7. `.env` 零洩漏盤點與 ignored 建置輸入盤點（P18）

> ⚠️ 嚴禁 `cat .env` 或輸出任何值；以下只列變數名稱與 ignored 檔名。

```bash
OLD_WEBSITE="/root/.openclaw/workspace/starwoven-workspace/starwoven-website"
stat -c '%U:%G %a %s %n' "$OLD_WEBSITE/.env"
sed -n -E 's/^(export[[:space:]]+)?([A-Za-z_][A-Za-z0-9_]*)=.*/\2/p' "$OLD_WEBSITE/.env" | sort -u
git -C "$OLD_WEBSITE" status --ignored --short --untracked-files=normal
```

#### A8. 既有路徑與殘留唯讀盤點

```bash
namei -l /srv /var/www/starwoven /opt/starwoven-app /etc/starwoven/app.env
ls -la /srv
if [ -d /var/www/starwoven/.well-known ]; then
  echo "WELL_KNOWN_PRE_A=present"
  stat -c '%U:%G %a %n' /var/www/starwoven/.well-known
else
  echo "WELL_KNOWN_PRE_A=absent (certbot webroot 驗證後自動清理空目錄屬常見正常狀態)"
fi
stat -c '%U:%G %a %s %n' \
  /root/.ssh/id_ed25519_starwoven_content \
  /root/.ssh/id_ed25519_starwoven_content.pub \
  /root/.ssh/config \
  /root/.local/share/Trash/files/starwoven-content-deploy.sh \
  /root/.local/share/Trash/info/starwoven-content-deploy.sh.trashinfo \
  /opt/starwoven-app.bak-20261114 \
  /opt/starwoven-app.bak-20261123 \
  /var/www/starwoven.bak-20261123 \
  /var/www/starwoven.bak-20261123-2 \
  /var/www/starwoven.bak-20261130 \
  /etc/starwoven/app.env.bak-20261028-commentfix 2>&1 || true
if [ -f /root/.ssh/id_ed25519_starwoven_content.pub ]; then
  ssh-keygen -lf /root/.ssh/id_ed25519_starwoven_content.pub
fi
```

### 預期結果

- `sysctl fs.protected_hardlinks` 為 `1`；`timedatectl` 顯示系統時鐘已同步。
- `find ... memory.swap.max` 找到檔案（確認支援 cgroup v2 swap accounting）。
- `nginx -t` 成功、`starwoven-app` 與同機其他服務正常、無既有 `starwoven` timer。
- 舊 website repo 位於乾淨 `main`，`git remote -v` 為公開 `https://github.com/unendless314/starwoven-website.git`（或對應公開 HTTPS 網址），與 `/srv` 的 `stat -c '%d'` 裝置編號相同（同檔案系統），無指向樹外的 symlink。
- `.env` 變數名稱**僅含 `PUBLIC_*`**，且必須包含 `PUBLIC_WISHLIST_API_URL`、`PUBLIC_BOOTH_API_URL`、`PUBLIC_GACHA_API_URL`。
- ignored 清單僅為可再生產物（如 `node_modules/`、`dist/`、`.astro/`）與 `.env`。

### 原始輸出回貼欄位

請完整貼出 A1～A8 的原始終端輸出（不得摘要，不得包含任何 `.env` 值或私鑰）。

### 停止條件

- `fs.protected_hardlinks` 不為 `1`；或找不到 `memory.swap.max`（無法套用 `MemorySwapMax=0`）。
- `.env` 出現任何非 `PUBLIC_*` 變數（如 `AI_*`），或缺少三個 `PUBLIC_*_API_URL` 任一項。
- ignored 清單出現無法判定用途的檔案。
- website `remote` 非公開 HTTPS（例如依賴 `/root/.ssh` 的 SSH URL）。
- 舊 repo 與 `/srv` 不在同一檔案系統（`%d` 不同），或工作樹出現指向樹外的 symlink。
- 舊 repo 工作樹不乾淨，或 `nginx`/`starwoven-app`/他站異常。
- 若顯示 `NO_GNU_TIME`：不自行安裝，於回報中提出，待人類核准是否單獨 `apt-get install -y time`（不執行 `apt upgrade`）。

### Rollback

本段為純唯讀盤點，無檔案修改，無需 rollback。

### 【人類步驟】段 A 後核准（進入段 B 前必完成）

1. 核對 A1～A8 原始輸出，確認所有停止條件均未觸發。
2. **決定 D03（journald 保留設定）**：檢視 A5 的現行設定與用量，明確裁示「維持現狀（段 D 不安裝 drop-in）」或「採用指定數值（先由開發端寫入 `deploy/journald-starwoven.conf` 並重跑 S2-T3，再於合併後安裝）」。
3. 若 A2 顯示缺少 GNU time，裁示是否授權於段 B 前單獨安裝 `time` 套件。

> **⛔ 段 A 結束：VPS agent 立即停止並回貼 A1～A8 原始輸出，等待人類核准後再執行段 B。**

---

## 段 B：建立建置帳號與搬移工作區至 `/srv`（對應 S4-T2）

- **目的**：建立無互動登入權限的系統帳號 `starwoven-build`，建立工作區與部署鎖／狀態目錄，將舊 website repo（連同 `.env`）同檔案系統搬移至 `/srv/starwoven-workspace/starwoven-website`，並完成權限與秘密隔離驗證。
- **前置條件**：段 A 全部通過且人類核准進入段 B（若人類核准單獨安裝 GNU `time`，可先執行 `apt-get update && apt-get install -y --no-install-recommends time`，嚴禁 `apt upgrade`）。

### 指令（逐字複製執行）

#### B1. 建立系統帳號 `starwoven-build`（P16）

```bash
if ! id starwoven-build >/dev/null 2>&1; then
  useradd --system --create-home --home-dir /home/starwoven-build --shell /usr/sbin/nologin --user-group starwoven-build
fi
chmod 0700 /home/starwoven-build
chown starwoven-build:starwoven-build /home/starwoven-build
id starwoven-build
getent passwd starwoven-build
```

#### B2. 建立 `/srv`、部署鎖目錄與狀態目錄（含 `.state.lock`）

```bash
install -d -o root -g starwoven-build -m 0750 /srv/starwoven-workspace
install -d -o root -g root -m 0755 /var/lib/starwoven-deploy
install -o root -g starwoven-build -m 0660 /dev/null /var/lib/starwoven-deploy/deploy.lock
install -d -o starwoven-build -g starwoven-build -m 0750 /var/lib/starwoven-content-deploy
runuser -u starwoven-build -- /bin/bash -c 'umask 027; : > /var/lib/starwoven-content-deploy/.state.lock; chmod 0640 /var/lib/starwoven-content-deploy/.state.lock'
stat -c '%U:%G %a %i %n' \
  /srv/starwoven-workspace \
  /var/lib/starwoven-deploy \
  /var/lib/starwoven-deploy/deploy.lock \
  /var/lib/starwoven-content-deploy \
  /var/lib/starwoven-content-deploy/.state.lock
```

#### B3. 同檔案系統 `mv` website repo（連同 `.env`）並調整權限（不 follow symlink）

```bash
OLD_WEBSITE="/root/.openclaw/workspace/starwoven-workspace/starwoven-website"
NEW_WEBSITE="/srv/starwoven-workspace/starwoven-website"

test -d "$OLD_WEBSITE/.git"
test -f "$OLD_WEBSITE/.env"
test ! -e "$NEW_WEBSITE"

mv "$OLD_WEBSITE" "$NEW_WEBSITE"
chown -R -h starwoven-build:starwoven-build "$NEW_WEBSITE"
find -P "$NEW_WEBSITE" -type d -exec chmod 0750 {} +
find -P "$NEW_WEBSITE" -type f ! -perm /111 -exec chmod 0640 {} +
find -P "$NEW_WEBSITE" -type f -perm /111 -exec chmod 0750 {} +
chmod 0600 "$NEW_WEBSITE/.env"
chown starwoven-build:starwoven-build "$NEW_WEBSITE/.env"
```

#### B4. 權限、repo 狀態與秘密隔離驗證（P12、P18）

```bash
(
set -euo pipefail
NEW_WEBSITE="/srv/starwoven-workspace/starwoven-website"

namei -l "$NEW_WEBSITE/.env"
stat -c '%U:%G %a %n' "$NEW_WEBSITE" "$NEW_WEBSITE/.env"
sed -n -E 's/^(export[[:space:]]+)?([A-Za-z_][A-Za-z0-9_]*)=.*/\2/p' "$NEW_WEBSITE/.env" | sort -u

runuser -u starwoven-build -- git -C "$NEW_WEBSITE" status --short
runuser -u starwoven-build -- git -C "$NEW_WEBSITE" rev-parse HEAD

# 驗證帳號群組隔離
id starwoven
id starwoven-build
id www-data

# 事前確認目標路徑存在（避免路徑不存在造成假 PASS）
test -f /etc/starwoven/app.env
test -f "$NEW_WEBSITE/.env"
test -d /root

# 驗證秘密隔離：starwoven-build 不可讀 /etc/starwoven/app.env（以子 shell 明確區分「無權限」與 runuser 本身失敗）
runuser -u starwoven-build -- /bin/sh -c 'if [ -r "$1" ]; then echo "FAIL: starwoven-build can read $1"; exit 1; else echo "PASS: starwoven-build cannot read $1"; fi' _ /etc/starwoven/app.env

# 驗證 website .env 對 starwoven 與 www-data 不可讀
for u in starwoven www-data; do
  runuser -u "$u" -- /bin/sh -c 'if [ -r "$1" ]; then echo "FAIL: $2 can read $1"; exit 1; else echo "PASS: $2 cannot read $1"; fi' _ "$NEW_WEBSITE/.env" "$u"
done

# 唯讀稽核：檢查 starwoven-build 是否能進入 /root（應拒絕）
runuser -u starwoven-build -- /bin/sh -c 'if [ -x "$1" ]; then echo "FAIL: starwoven-build can traverse $1"; exit 1; else echo "PASS: starwoven-build cannot traverse $1"; fi' _ /root
)
```

#### B5. 檢查 OpenClaw 是否仍參照舊 workspace（僅列檔名、不輸出內容、不修改全域設定）

> ⚠️ 嚴禁輸出 `/root/.openclaw/` 內檔案內容（避免洩漏設定或憑證）；僅以 `grep -rl` 列出命中之檔案路徑。

```bash
ls -la /root/.openclaw/workspace/starwoven-workspace
grep -rl 'starwoven-workspace' /root/.openclaw/ 2>/dev/null | head -n 30 || true
```

### 預期結果

- `starwoven-build` 建立完成，shell 為 `/usr/sbin/nologin`，`starwoven` 不在 `starwoven-build` 群組。
- `/srv/starwoven-workspace/starwoven-website` HEAD 與段 A 完全一致，工作樹乾淨。
- `.env` 為 `starwoven-build:starwoven-build` `0600`，三個 `PUBLIC_*_API_URL` 名稱仍在。
- 四項隔離測試全數輸出 `PASS`（`starwoven-build` 讀不到 `/etc/starwoven/app.env` 與 `/root`；`starwoven` 與 `www-data` 讀不到 `.env`）。

### 原始輸出回貼欄位

請完整貼出 B1～B5 的原始終端輸出。

### 停止條件

- 任何一項隔離測試輸出 `FAIL`（若牽涉同機其他服務權限，**立即停止並交人類**，不得擅改其他服務）。
- `.env` 遺失、權限非 `0600`，或 repo HEAD／狀態與段 A 不符。

### Rollback

若本段失敗且尚未進入後段，由 root 將 repo 連同 `.env` 移回舊路徑（線上 `/var/www/starwoven` 與 `/opt/starwoven-app` 全程未動）：

```bash
mv /srv/starwoven-workspace/starwoven-website /root/.openclaw/workspace/starwoven-workspace/starwoven-website
chown -R -h root:root /root/.openclaw/workspace/starwoven-workspace/starwoven-website
```

> **⛔ 段 B 結束：VPS agent 立即停止並回貼 B1～B5 原始輸出，等待人類核准後再執行段 C。**

---

## 段 C：建置帳號 Deploy Key 與 Clone 內容 Repo（對應 S4-T3～T5）

- **目的**：由 `starwoven-build` 產生專屬 ed25519 deploy key，由人類於 GitHub 登記為唯讀 key 並核對舊 key，再由 `starwoven-build` 驗證雙 repo 存取並 clone `starwoven-content`。
- **前置條件**：段 B 通過並核准。

### 指令（C1 執行後須停下等人類完成 C2，再執行 C3）

#### C1. 建置帳號產生新 deploy key 與專用 SSH config（S4-T3，P16）

> ⚠️ 嚴禁輸出私鑰內容。只輸出 `.pub`、fingerprint 與 `stat`。

```bash
runuser -u starwoven-build -- /bin/bash -c '
  set -euo pipefail
  umask 077
  mkdir -p "$HOME/.ssh"
  chmod 0700 "$HOME/.ssh"
  if [ ! -f "$HOME/.ssh/id_ed25519_starwoven_content" ]; then
    ssh-keygen -t ed25519 -N "" -C "starwoven-build@vps-$(date -u +%Y%m%d)" -f "$HOME/.ssh/id_ed25519_starwoven_content"
  fi
  cat > "$HOME/.ssh/config" <<EOF
Host github.com
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_starwoven_content
  IdentitiesOnly yes
EOF
  chmod 0600 "$HOME/.ssh/id_ed25519_starwoven_content" "$HOME/.ssh/config"
  chmod 0644 "$HOME/.ssh/id_ed25519_starwoven_content.pub"
  ssh-keyscan -t ed25519 github.com > "$HOME/.ssh/known_hosts"
  chmod 0600 "$HOME/.ssh/known_hosts"
'

stat -c '%U:%G %a %n' \
  /home/starwoven-build/.ssh \
  /home/starwoven-build/.ssh/id_ed25519_starwoven_content \
  /home/starwoven-build/.ssh/id_ed25519_starwoven_content.pub \
  /home/starwoven-build/.ssh/config \
  /home/starwoven-build/.ssh/known_hosts

echo "=== NEW PUBLIC KEY ==="
cat /home/starwoven-build/.ssh/id_ed25519_starwoven_content.pub
echo "=== NEW KEY FINGERPRINT ==="
ssh-keygen -lf /home/starwoven-build/.ssh/id_ed25519_starwoven_content.pub
echo "=== GITHUB HOST KEY FINGERPRINT ==="
ssh-keygen -lf /home/starwoven-build/.ssh/known_hosts
```

> **⛔ 暫停點（段 C 中段）**：VPS agent 貼出 C1 原始輸出並停止，等待人類完成 C2。

---

#### 【人類步驟】C2. GitHub 網頁登記唯讀 Deploy Key 與核對舊 Key（S4-T4，D08）

1. 核對 C1 回報的 `GITHUB HOST KEY FINGERPRINT` 與 GitHub 官方 SSH key fingerprint 一致。
2. 前往 GitHub `starwoven-studio/starwoven-content` → **Settings → Deploy keys → Add deploy key**：
   - 若頁面顯示 `"Disabled by starwoven-studio"` 且無 Add 按鈕，須先由組織擁有者至 `starwoven-studio` 組織 **Settings → Deploy keys** 改為 **Enabled** 後，再回到 repo 登記。
   - **Title**：含主機／帳號／日期（例如 `vps-starwoven-build-2026-12-02`）。
   - **Key**：貼上 C1 回報的 `NEW PUBLIC KEY`。
   - **Allow write access**：**切勿勾選**（必須為 read-only）。
3. 以段 A8 回報的舊 root key fingerprint 核對現有 Deploy keys 列表，記錄舊 key 是否存在與名稱（留待段 G 驗收完成後撤銷與刪除；此刻不提前撤銷新 key）。
4. 回覆確認：新 key 的 Title、fingerprint、GitHub 畫面顯示 read-only 狀態，以及目前 `starwoven-content` `main` 預期的 HEAD SHA 與文章篇數。

---

#### C3. 驗證雙 repo 存取並 Clone 內容 Repo（S4-T5，P03、P16）

> 僅在人類完成 C2 並指示繼續後執行。

```bash
(
set -euo pipefail

# 1. 驗證 build 以 SSH 唯讀存取內容 repo
runuser -u starwoven-build -- git ls-remote --exit-code git@github.com:starwoven-studio/starwoven-content.git refs/heads/main

# 2. 驗證 build 以公開 HTTPS 存取網站 repo（不使用內容 deploy key）
runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-website ls-remote --exit-code origin refs/heads/main

# 3. 維持 /srv/starwoven-workspace 為 root:starwoven-build 0750（build 不可刪換 repo 目錄項），
#    由 root 預建空的 starwoven-content 目錄（owner 為 starwoven-build），再交由 build clone 填入
test ! -e /srv/starwoven-workspace/starwoven-content
install -d -o starwoven-build -g starwoven-build -m 0750 /srv/starwoven-workspace/starwoven-content
runuser -u starwoven-build -- git clone --branch main git@github.com:starwoven-studio/starwoven-content.git /srv/starwoven-workspace/starwoven-content

# 4. 設定權限（不 follow symlink）
find -P /srv/starwoven-workspace/starwoven-content -type d -exec chmod 0750 {} +
find -P /srv/starwoven-workspace/starwoven-content -type f ! -perm /111 -exec chmod 0640 {} +
find -P /srv/starwoven-workspace/starwoven-content -type f -perm /111 -exec chmod 0750 {} +

# 5. 檢查 HEAD、無 symlink、只計算 blog/**/*.md（排除根目錄 README.md）
runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-content rev-parse HEAD
SYMLINKS="$(find -P /srv/starwoven-workspace/starwoven-content -path /srv/starwoven-workspace/starwoven-content/.git -prune -o -type l -print)"
if [ -n "$SYMLINKS" ]; then
  printf 'FAIL: symlinks found in content repo:\n%s\n' "$SYMLINKS" >&2
  exit 1
fi
echo "PASS: no symlinks in content repo"
ARTICLE_COUNT="$(find /srv/starwoven-workspace/starwoven-content/blog -type f -name '*.md' -print0 | tr -dc '\0' | wc -c | tr -d '[:space:]')"
echo "BLOG_ARTICLE_COUNT=$ARTICLE_COUNT"
test "${ARTICLE_COUNT:-0}" -gt 0

# 6. 驗證 AI 與 nginx 帳號不可讀私有內容 repo（先確認目標存在，避免假 PASS）
test -d /srv/starwoven-workspace/starwoven-content/blog
for u in starwoven www-data; do
  runuser -u "$u" -- /bin/sh -c 'if [ -r "$1" ]; then echo "FAIL: $2 can read $1"; exit 1; else echo "PASS: $2 cannot read $1"; fi' _ /srv/starwoven-workspace/starwoven-content/blog "$u"
done

# 7. 非破壞性 push dry-run（對不存在的測試 ref 送出 dry-run，避免剛 clone 時 origin main 成為 no-op；
#    僅當回傳非零且輸出含明確唯讀／權限拒絕字樣才判定 PASS，避免把網路或本地錯誤當成 PASS；
#    GitHub C2 畫面 read-only 仍為主要權限依據，不建測試 commit）
PUSH_OUT=""
PUSH_RC=0
PUSH_OUT="$(runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-content push --dry-run origin HEAD:refs/heads/starwoven-deploy-key-write-test 2>&1)" || PUSH_RC=$?
printf '%s\n' "$PUSH_OUT"
if [ "$PUSH_RC" -eq 0 ]; then
  echo "FAIL: deploy key unexpectedly allowed push" >&2
  exit 1
elif printf '%s\n' "$PUSH_OUT" | grep -qiE 'read[- ]only|permission.*denied|write access|denied to'; then
  echo "PASS: deploy key rejected push with auth error (read-only confirmed)"
else
  echo "INCONCLUSIVE: push failed with non-auth error (exit=$PUSH_RC); inspect output and verify GitHub C2 read-only screen" >&2
  exit 1
fi
)
```

### 預期結果

- 兩次 `git ls-remote --exit-code` 皆回傳 0。
- `starwoven-content` HEAD 與人類 C2 提供版本一致；無任何 symlink；`BLOG_ARTICLE_COUNT` 等於人類確認篇數（目前 5 篇，不含根目錄 `README.md`）。
- `starwoven` 與 `www-data` 皆顯示 `PASS`（不可讀）。
- `push --dry-run` 遭拒絕並顯示 `PASS`。

### 原始輸出回貼欄位

請完整貼出 C3 原始終端輸出。

### 停止條件

- `ls-remote` 或 `clone` 失敗、HEAD 與預期不符、`BLOG_ARTICLE_COUNT` 為 0 或不符、發現任何 symlink、或 `push --dry-run` 未被拒絕。

### Rollback

若 C1 失敗：刪除新產生且尚未註冊的 key（`rm -f /home/starwoven-build/.ssh/id_ed25519_starwoven_content /home/starwoven-build/.ssh/id_ed25519_starwoven_content.pub`）。
若 C3 失敗：刪除未使用的 `/srv/starwoven-workspace/starwoven-content` 並排查 SSH／GitHub 設定；現站未動。

> **⛔ 段 C 結束：VPS agent 立即停止並回貼 C3 原始輸出。此時仍不得合併、不得啟用 timer。**

---

## 【人類／Orchestrator 閘門】合併 website `main`（對應 S5-T1）

> 本節非 VPS agent 操作。須確認以下前置全數成立，由人類授權 Orchestrator 執行 push 與合併：
> 1. 功能分支 `feat/cms-content-source` 已含 `2a74ef5`，S2／S3 本機測試與審查全過。
> 2. 若段 A 後人類核准調整 journald 數值（D03），開發端已更新 `deploy/journald-starwoven.conf` 並重跑 S2-T3；否則已明確決定段 D 不安裝 drop-in。
> 3. VPS 段 A～C 全部通過且 timer 尚未安裝／啟用。
>
> 合併完成後，請將目標 **`<MERGE_SHA>`**（40 碼完整 commit SHA）與 **D03 journald 核准決議（安裝／跳過）**提供給段 D。

---

## 段 D：合併後 Pull 與安裝固定副本（timer 保持停用）（對應 S5-T2）

- **目的**：將 `/srv/starwoven-workspace/starwoven-website` 更新至指定 `<MERGE_SHA>`，安裝三支 root 固定程式、sudoers、systemd service／timer（以及條件式 journald drop-in），並驗證語法、權限、sudo 負向測試與 cgroup 資源上限。**本段嚴禁啟用或啟動 timer。**
- **前置條件**：人類／Orchestrator 已完成 `main` 合併並提供 `<MERGE_SHA>` 與 D03 決議。

### 指令（逐字複製執行；先將 `<MERGE_SHA>` 替換為實際 SHA）

#### D1. 以 `starwoven-build` 拉取 website `main` 並核對精確 SHA

```bash
EXPECTED_SHA="<MERGE_SHA>"
runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-website pull --ff-only origin main
ACTUAL_SHA="$(runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-website rev-parse HEAD)"
echo "EXPECTED_SHA=$EXPECTED_SHA"
echo "ACTUAL_SHA=$ACTUAL_SHA"
test "$ACTUAL_SHA" = "$EXPECTED_SHA"
```

#### D2. 以 `root` 安裝三支固定程式並比對 `sha256sum`

```bash
WEBSITE_DIR="/srv/starwoven-workspace/starwoven-website"

install -o root -g root -m 0755 "$WEBSITE_DIR/scripts/deploy.sh" /usr/local/sbin/starwoven-program-deploy
install -o root -g root -m 0755 "$WEBSITE_DIR/scripts/publish-static.sh" /usr/local/sbin/starwoven-publish-static
install -o root -g root -m 0755 "$WEBSITE_DIR/scripts/publish-app.sh" /usr/local/sbin/starwoven-publish-app

sha256sum \
  "$WEBSITE_DIR/scripts/deploy.sh" /usr/local/sbin/starwoven-program-deploy \
  "$WEBSITE_DIR/scripts/publish-static.sh" /usr/local/sbin/starwoven-publish-static \
  "$WEBSITE_DIR/scripts/publish-app.sh" /usr/local/sbin/starwoven-publish-app
```

#### D3. 安裝 sudoers（**檔名固定無點** `/etc/sudoers.d/starwoven-build`）並驗證

```bash
WEBSITE_DIR="/srv/starwoven-workspace/starwoven-website"

install -o root -g root -m 0440 "$WEBSITE_DIR/deploy/starwoven-build.sudoers" /etc/sudoers.d/starwoven-build
visudo -cf /etc/sudoers.d/starwoven-build
stat -c '%U:%G %a %n' /etc/sudoers.d/starwoven-build
```

#### D4. 安裝 systemd service 與 timer（**嚴禁 enable／start**）

```bash
WEBSITE_DIR="/srv/starwoven-workspace/starwoven-website"

install -o root -g root -m 0644 "$WEBSITE_DIR/systemd/starwoven-content-deploy.service" /etc/systemd/system/starwoven-content-deploy.service
install -o root -g root -m 0644 "$WEBSITE_DIR/systemd/starwoven-content-deploy.timer" /etc/systemd/system/starwoven-content-deploy.timer
systemctl daemon-reload
```

#### D5. （條件式，預設跳過，D03／P14）journald drop-in

> ⚠️ **預設跳過本步！** 僅在人類於段 A 後明確裁示「安裝」且開發端已將核准數值填入 repo `deploy/journald-starwoven.conf`（含未註解 `[Journal]`）時，才複製執行以下區塊；若未填入核准數值，區塊內 `set -euo pipefail` 與 `grep` 閘門會立即中止，**不會安裝檔案亦不會重啟 `systemd-journald`**。

```bash
(
set -euo pipefail
WEBSITE_DIR="/srv/starwoven-workspace/starwoven-website"
if ! grep -q '^\[Journal\]' "$WEBSITE_DIR/deploy/journald-starwoven.conf"; then
  echo "ABORT: deploy/journald-starwoven.conf 仍為未核准註解範本，禁止安裝與重啟 systemd-journald" >&2
  exit 1
fi
install -d -o root -g root -m 0755 /etc/systemd/journald.conf.d
install -o root -g root -m 0644 "$WEBSITE_DIR/deploy/journald-starwoven.conf" /etc/systemd/journald.conf.d/starwoven.conf
systemctl restart systemd-journald
systemctl --failed --no-pager
systemd-analyze cat-config systemd/journald.conf | tail -n 20
)
```

#### D6. 驗證 unit、排程、cgroup 資源上限、PATH 與 sudo 負向邊界（P05、P06、P08、P11、P16）

```bash
(
set -euo pipefail
systemd-analyze verify /etc/systemd/system/starwoven-content-deploy.service /etc/systemd/system/starwoven-content-deploy.timer
systemd-analyze calendar '*:0/5'

systemctl show starwoven-content-deploy.service \
  -p Type -p User -p Group -p WorkingDirectory -p Environment \
  -p MemoryMax -p MemorySwapMax -p TimeoutStartUSec

echo "timer_enabled=$(systemctl is-enabled starwoven-content-deploy.timer 2>&1 || true)"
echo "timer_active=$(systemctl is-active starwoven-content-deploy.timer 2>&1 || true)"

# 驗證 transient unit（與 deploy.sh 相同資源限制與執行身分參數：MemoryMax=3G / MemorySwapMax=0 / NODE_OPTIONS / PATH）
systemd-run --wait --pipe --collect \
  --uid=starwoven-build --gid=starwoven-build \
  --working-directory=/srv/starwoven-workspace/starwoven-website \
  -p Type=oneshot \
  -p Environment=PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
  -p Environment=NODE_OPTIONS=--max-old-space-size=2048 \
  -p MemoryMax=3G \
  -p MemorySwapMax=0 \
  -- /usr/bin/env node -e 'console.log("heap_limit_mib=" + Math.round(require("v8").getHeapStatistics().heap_size_limit / 1024 / 1024))'

# 驗證 sudo 授權清單與負向拒絕測試（正向無參數測試留待段 F1，於段 E 備妥產物後執行）
runuser -u starwoven-build -- sudo -n -l

for cmd in \
  "/usr/local/sbin/starwoven-publish-static extra-arg" \
  "/usr/local/sbin/starwoven-publish-app" \
  "/usr/bin/rsync --version" \
  "/usr/bin/systemctl status starwoven-app"; do
  # shellcheck disable=SC2086
  if runuser -u starwoven-build -- sudo -n $cmd >/dev/null 2>&1; then
    echo "FAIL: sudo unexpectedly allowed: $cmd" >&2
    exit 1
  else
    echo "PASS: sudo denied: $cmd"
  fi
done
)
```

### 預期結果

- `ACTUAL_SHA` 與 `EXPECTED_SHA` 完全一致；三組 `sha256sum` 兩兩相同。
- `visudo -cf` 顯示 parsed OK；`systemd-analyze verify` 無錯誤。
- `systemctl show` 顯示 `MemoryMax=3221225472`（3G）、`MemorySwapMax=0`、`Environment` 含 `/usr/local/bin` 與 `NODE_OPTIONS=--max-old-space-size=2048`、`TimeoutStartUSec=infinity`（無自訂啟動逾時）。
- `timer_enabled=disabled`、`timer_active=inactive`。
- transient `systemd-run` 成功印出 `heap_limit_mib`（約 2240，對應 Node 24 的 `old-space 2048`＋young generation；不設旗標時約 4288）。
- `sudo -n -l` 只列 `(root) NOPASSWD: /usr/local/sbin/starwoven-publish-static ""`，四項負向測試皆為 `PASS`。

### 原始輸出回貼欄位

請完整貼出 D1～D6（含 D5 若有執行）的原始終端輸出。

### 停止條件

- SHA 不符、hash 不一致、`visudo` 或 `systemd-analyze verify` 失敗、`MemorySwapMax` 未為 `0`、timer 意外啟用、或任一負向 sudo 測試顯示 `FAIL`。

### Rollback

移除本段新增檔案並重載 systemd（現行網站與 AI 服務全程未動）：

```bash
rm -f /usr/local/sbin/starwoven-program-deploy
rm -f /usr/local/sbin/starwoven-publish-static
rm -f /usr/local/sbin/starwoven-publish-app
rm -f /etc/sudoers.d/starwoven-build
rm -f /etc/systemd/system/starwoven-content-deploy.service
rm -f /etc/systemd/system/starwoven-content-deploy.timer
# 若 D5 曾安裝 journald drop-in 才執行以下兩行：
# rm -f /etc/systemd/journald.conf.d/starwoven.conf
# systemctl restart systemd-journald
systemctl daemon-reload
```

> **⛔ 段 D 結束：VPS agent 立即停止並回貼 D1～D6 原始輸出，等待人類核准後再執行段 E。**

---

## 段 E：一次性手動備份與首次完整程式部署（對應 S5-T3）

- **目的**：確認磁碟與記憶體空間足夠，建立 root-only 一次性完整手動備份（static 含 `.well-known`、app 全量），執行第一次完整程式部署 `/usr/local/sbin/starwoven-program-deploy`，並驗證網站、AI API、三個 `PUBLIC_*_API_URL` 產物、權限與同機他站狀態。
- **前置條件**：段 D 通過並核准；timer 維持停用。

### 指令（逐字複製執行）

#### E1. 部署前空間與資源快照（P07、P15）

```bash
free -h
swapon --show
df -h / /srv /var /opt
du -sh /var/www/starwoven /opt/starwoven-app /srv/starwoven-workspace/starwoven-website
```

> 確認可用空間足以同時容納：一次性備份（`/var/www/starwoven`＋`/opt/starwoven-app`）、工作樹全量 `node_modules`、`.deploy-app/`，以及 `/var/lib/starwoven-deploy/.publish-{static,app}.XXXXXX` 暫存快照（建議可用空間 ≥ 3 GiB；不足即停止）。

#### E2. 建立一次性 root-only 切換前手動備份與還原 dry-run（P15）

```bash
(
set -euo pipefail
BACKUP_DIR="/var/lib/starwoven-deploy/pre-step3-backup-$(date -u +%Y%m%dT%H%M%SZ)"
install -d -o root -g root -m 0700 "$BACKUP_DIR"

# 記錄切換前 .well-known 基準狀態（certbot webroot 驗證後常自動移除空目錄；若原本存在則必須完整備份並在部署後保留）
if [ -d /var/www/starwoven/.well-known ]; then
  echo "present" > "$BACKUP_DIR/well-known.pre-state"
else
  echo "absent" > "$BACKUP_DIR/well-known.pre-state"
fi

cp -a /var/www/starwoven "$BACKUP_DIR/www-starwoven"
cp -a /opt/starwoven-app "$BACKUP_DIR/opt-starwoven-app"

# 驗證備份完整性（任一檢查失敗即中止，絕不建立 BACKUP_COMPLETE 標記）
test -f "$BACKUP_DIR/www-starwoven/index.html"
test -f "$BACKUP_DIR/opt-starwoven-app/dist/server/entry.mjs"
if [ "$(cat "$BACKUP_DIR/well-known.pre-state")" = "present" ]; then
  test -d "$BACKUP_DIR/www-starwoven/.well-known"
  ls -la "$BACKUP_DIR/www-starwoven/.well-known"
else
  echo "NOTE: /var/www/starwoven/.well-known 切換前不存在（certbot webroot 清理空目錄屬常見行為，請人類核對段 A8 基準）"
fi

# 還原指令 dry-run（先存暫存檔再取前 20 行，避免管線接 head 觸發 SIGPIPE 非零退出）
DRY_TMP="$(mktemp)"
trap 'rm -f "$DRY_TMP"' EXIT
echo "=== DRY-RUN RESTORE STATIC (first 20 lines) ==="
rsync -a --dry-run --delete --exclude=.well-known "$BACKUP_DIR/www-starwoven/" /var/www/starwoven/ > "$DRY_TMP"
head -n 20 "$DRY_TMP"
echo "=== DRY-RUN RESTORE APP (first 20 lines) ==="
rsync -a --dry-run --delete --safe-links "$BACKUP_DIR/opt-starwoven-app/" /opt/starwoven-app/ > "$DRY_TMP"
head -n 20 "$DRY_TMP"

date -u '+%Y-%m-%dT%H:%M:%SZ' > "$BACKUP_DIR/BACKUP_COMPLETE"
echo "BACKUP_DIR=$BACKUP_DIR"
echo "WELL_KNOWN_PRE=$(cat "$BACKUP_DIR/well-known.pre-state")"
stat -c '%U:%G %a %n' "$BACKUP_DIR" "$BACKUP_DIR/BACKUP_COMPLETE" "$BACKUP_DIR/www-starwoven" "$BACKUP_DIR/opt-starwoven-app"
du -sh "$BACKUP_DIR/www-starwoven" "$BACKUP_DIR/opt-starwoven-app"
echo "PASS: pre-step3 backup verified and marked BACKUP_COMPLETE"
)
```

> **⛔ 暫停點（段 E 中段）**：VPS agent 貼出 E1～E2 原始輸出並**立即停止**，等待人類／開發端核對可用空間足夠、備份完整（`PASS: pre-step3 backup verified and marked BACKUP_COMPLETE`）且記下 `BACKUP_DIR` 後，才可繼續執行 E3～E4。

---

#### E3. 執行首次完整程式部署（P07、P09、P13、P18）

> 僅在人類／開發端核對 E1～E2 輸出並指示繼續後執行；若尚未完成有效備份（缺 `BACKUP_COMPLETE` 標記），區塊會直接中止而不碰線上。

```bash
(
set -euo pipefail
WEBSITE_DIR="/srv/starwoven-workspace/starwoven-website"
BACKUP_DIR="$(ls -1dt /var/lib/starwoven-deploy/pre-step3-backup-* 2>/dev/null | head -n 1 || true)"
if [ -z "$BACKUP_DIR" ] || [ ! -f "$BACKUP_DIR/BACKUP_COMPLETE" ]; then
  echo "ABORT: 找不到有效的切換前備份（缺 BACKUP_COMPLETE），禁止執行程式部署" >&2
  exit 1
fi
echo "VERIFIED_BACKUP_DIR=$BACKUP_DIR"

# 再次確認安裝副本 hash 與 repo 正本一致
sha256sum \
  "$WEBSITE_DIR/scripts/deploy.sh" /usr/local/sbin/starwoven-program-deploy \
  "$WEBSITE_DIR/scripts/publish-static.sh" /usr/local/sbin/starwoven-publish-static \
  "$WEBSITE_DIR/scripts/publish-app.sh" /usr/local/sbin/starwoven-publish-app

/usr/local/sbin/starwoven-program-deploy
)
```

#### E4. 部署後全面驗證（P07、P13、P17、P18）

```bash
(
set -euo pipefail
# 1. 記憶體、swap、OOM 與服務狀態
free -h
swapon --show
dmesg -T | grep -iE 'oom|killed process' | tail -n 20 || true
systemctl --failed --no-pager
systemctl is-active nginx starwoven-app
systemctl list-units --type=service --state=running --no-pager | grep -E 'starwoven|astroplate|exopolitics|openai|nginx' || true
nginx -t

# 2. 權限與跨帳號可讀性驗證（含 .well-known 基準對照；任一失敗明確印出 FAIL 並退出）
for item in \
  "www-data:/var/www/starwoven/index.html" \
  "www-data:/var/www/starwoven/404.html" \
  "starwoven:/opt/starwoven-app/dist/server/entry.mjs"; do
  u="${item%%:*}"
  p="${item#*:}"
  runuser -u "$u" -- /bin/sh -c 'if [ -r "$1" ]; then echo "PASS: $2 reads $1"; else echo "FAIL: $2 cannot read $1" >&2; exit 1; fi' _ "$p" "$u"
done
stat -c '%U:%G %a %n' /var/www/starwoven /opt/starwoven-app /opt/starwoven-app/dist/server/entry.mjs

BACKUP_DIR="$(ls -1dt /var/lib/starwoven-deploy/pre-step3-backup-* 2>/dev/null | head -n 1 || true)"
test -n "$BACKUP_DIR" && test -f "$BACKUP_DIR/well-known.pre-state"
WELL_KNOWN_PRE="$(cat "$BACKUP_DIR/well-known.pre-state")"
if [ "$WELL_KNOWN_PRE" = "present" ]; then
  test -d /var/www/starwoven/.well-known || { echo "FAIL: .well-known missing after deploy" >&2; exit 1; }
  runuser -u www-data -- /bin/sh -c 'if [ -r "$1" ] && [ -x "$1" ]; then echo "PASS: .well-known preserved and readable by www-data"; else echo "FAIL: www-data cannot access $1" >&2; exit 1; fi' _ /var/www/starwoven/.well-known
  stat -c '%U:%G %a %n' /var/www/starwoven/.well-known
else
  echo "INFO: .well-known was absent before deploy (matches pre-deploy baseline; if unexpected, human may approve certbot renew --dry-run)"
fi

# 3. 公開頁面與兩個 AI 端點冒煙原始輸出
curl -sS -o /dev/null -w 'home=%{http_code}\n' https://starwoven.xyz/
curl -sS -o /dev/null -w 'blog=%{http_code}\n' https://starwoven.xyz/blog/
curl -sS -o /dev/null -w 'notfound=%{http_code}\n' https://starwoven.xyz/nonexistent-check-404
for p in /api/tarot/reading /api/astro-cards/reading; do
  printf '=== SMOKE %s ===\n' "$p"
  curl -sS -i -X POST "http://127.0.0.1:4321$p" \
    -H 'Origin: https://starwoven.xyz' -H 'Content-Type: application/json' -d '{}'
  printf '\n'
done

# 4. 三個 PUBLIC_*_API_URL 產物驗收（零洩漏，僅輸出 PASS/FAIL）
runuser -u starwoven-build -- node /srv/starwoven-workspace/starwoven-website/scripts/check-public-env.mjs

# 5. 共用狀態檔檢查
stat -c '%U:%G %a %n' /var/lib/starwoven-content-deploy/state /var/lib/starwoven-content-deploy/.state.lock
cat /var/lib/starwoven-content-deploy/state
)
```

### 預期結果

- E3 完整成功，結束行顯示正確的 `website=<MERGE_SHA>`、`content=<CONTENT_SHA>`、`articles=5`（或人類確認數）、`build_seconds`、`peak_rss_kib`、`smoke=2`。
- `dmesg` 無本次建置 OOM kill；同機他站與 `starwoven-app` 皆 active；`nginx -t` 通過；若切換前 `.well-known` 存在，部署後仍存在且 `www-data` 可讀可進入（若切換前本不存在，則回報符合基準交人類核對）。
- `home=200`、`blog=200`、`notfound=404`；兩個 AI 端點皆回 `HTTP/1.1 400` 且 body 含 `"INVALID_REQUEST"`。
- `check-public-env.mjs` 三行皆 `PASS`。
- `state` 顯示 `result=success` 與正確的 `last_success_sha`。

### 原始輸出回貼欄位

請完整貼出 E1～E4 的原始終端輸出（包含 `BACKUP_DIR` 路徑）。

### 停止條件

- 磁碟空間不足、備份失敗、切換前存在 `.well-known` 但備份遺失或部署後消失／`www-data` 不可讀、`starwoven-program-deploy` 非零退出、任一 `PUBLIC_*_API_URL` 為 `FAIL`、AI 冒煙失敗、或他站異常。

### Rollback（嚴格區分 rsync 前後）

**先做客觀判別（不單靠終端是否印出「未觸碰線上目錄」字樣）**：若 E3 失敗，先以唯讀指令比對線上目錄與切換前備份是否完全一致：

```bash
(
set -euo pipefail
BACKUP_DIR="<BACKUP_DIR>"
STATIC_DIFF="$(rsync -ani --delete --exclude=.well-known "$BACKUP_DIR/www-starwoven/" /var/www/starwoven/)"
APP_DIFF="$(rsync -ani --delete --safe-links "$BACKUP_DIR/opt-starwoven-app/" /opt/starwoven-app/)"
echo "STATIC_DIFF_LINES=$(printf '%s' "$STATIC_DIFF" | grep -c . || true)"
echo "APP_DIFF_LINES=$(printf '%s' "$APP_DIFF" | grep -c . || true)"
)
```

- **情況 1：在任何 rsync 開始前失敗**（例如缺少鎖／目錄、`program-build.sh`、`check-public-env.mjs`、或 `publish-static` 的事前檢查失敗，且上述 `STATIC_DIFF_LINES=0`、`APP_DIFF_LINES=0`、服務未重啟）
  → **不得執行還原**；現站維持切換前原貌，保留 `$BACKUP_DIR`，停止並回貼輸出交開發端排查。
- **情況 2：static／app rsync 已開始（任一 `*_DIFF_LINES > 0`），或重啟／冒煙顯示線上已改變**
  → 由 `root` 依以下指令**整套還原** static 與 app 至切換前一致版本（將 `<BACKUP_DIR>` 換成 E2 記錄的實際路徑），重啟並重跑冒煙；**timer 必須維持停用**。日後要重新上線新 `main`，必須重新執行完整程式部署並驗收，不可直接啟用內容 timer：

```bash
(
set -euo pipefail
BACKUP_DIR="<BACKUP_DIR>"
test -f "$BACKUP_DIR/BACKUP_COMPLETE"

rsync -a --delete --delete-after --delay-updates --exclude=.well-known "$BACKUP_DIR/www-starwoven/" /var/www/starwoven/
chown -R www-data:www-data /var/www/starwoven
chmod -R u=rwX,go=rX /var/www/starwoven

rsync -a --delete --safe-links "$BACKUP_DIR/opt-starwoven-app/" /opt/starwoven-app/
chown -R root:root /opt/starwoven-app
chmod -R u=rwX,go=rX /opt/starwoven-app

systemctl restart starwoven-app
for p in /api/tarot/reading /api/astro-cards/reading; do
  curl -sS -i -X POST "http://127.0.0.1:4321$p" \
    -H 'Origin: https://starwoven.xyz' -H 'Content-Type: application/json' -d '{}'
  printf '\n'
done
)
```

> 若 `.well-known` 本身受損，才另行從 `"$BACKUP_DIR/www-starwoven/.well-known"` 人工比對取回，絕不用 `--delete` 清掉現有 `.well-known`。

> **⛔ 段 E 結束：VPS agent 立即停止並回貼 E1～E4 原始輸出，等待人類核對（含檢視首次 build 記憶體峰值）後再執行段 F。**

---

## 段 F：內容部署實測、鎖競態驗證、啟用 Timer 與人類正式站驗收（對應 S5-T4～T5）

- **目的**：驗證 build 無參數 sudo 靜態上架、手動觸發一次真實內容 build 與一次 no-op、在真實 Linux 環境驗證 flock 鎖競態與 inode 不變（P10），再啟用 5 分鐘 timer，最後由人類目視驗收正式站。
- **前置條件**：段 E 全部通過並核准；timer 尚未啟用。

### 指令（逐字複製執行）

#### F1. 正向 sudo 無參數驗證（P11）

```bash
(
set -euo pipefail
runuser -u starwoven-build -- sudo -n /usr/local/sbin/starwoven-publish-static
runuser -u www-data -- /bin/sh -c 'if [ -r "$1" ]; then echo "PASS: www-data reads $1 after sudo publish"; else echo "FAIL: www-data cannot read $1" >&2; exit 1; fi' _ /var/www/starwoven/index.html
)
```

#### F2. 備份 state、清空測試欄位並執行第一次真實內容 build（S5-T4，P07、P09、P16）

> 註：
> - `content-deploy.sh` 在建置開始前會先預寫 `attempted_sha` 與 `result=failed`（防 OOM 未記失敗導致重試），建置與上架成功後才改寫為 `result=success`；建置進行期間看到 `result=failed` 屬正常行為。
> - `content-deploy.sh` 有 60 秒新鮮窗：若內容 repo 最新 commit 距離當下未滿 60 秒，會記 `result=skipped_fresh` 跳過（不建置）；須確認最新 commit 已滿 60 秒再執行 F2。

```bash
(
set -euo pipefail
cp -a /var/lib/starwoven-content-deploy/state /var/lib/starwoven-content-deploy/state.pre-content-test
stat -c '%U:%G %a %n' /var/lib/starwoven-content-deploy/state.pre-content-test

# 清空 last_success_sha / attempted_sha / pending_sha / failure_since 以驗證空 last_success 必建置路徑
runuser -u starwoven-build -- /bin/bash -c '
  set -euo pipefail
  umask 027
  exec 8>/var/lib/starwoven-content-deploy/.state.lock
  flock -x 8
  tmp="$(mktemp /var/lib/starwoven-content-deploy/.state.tmp.XXXXXX)"
  printf "last_check_at= last_build_at= last_build_seconds= remote_sha= pending_sha= attempted_sha= last_success_sha= result= failure_since= peak_rss_kib= article_count=\n" > "$tmp"
  chmod 0640 "$tmp"
  mv -f "$tmp" /var/lib/starwoven-content-deploy/state
'

SINCE_F2="$(date '+%Y-%m-%d %H:%M:%S')"
systemctl start starwoven-content-deploy.service
echo "=== F2 JOURNAL ==="
journalctl -u starwoven-content-deploy.service --since "$SINCE_F2" --no-pager
echo "=== F2 STATE ==="
cat /var/lib/starwoven-content-deploy/state
grep -q 'result=success' /var/lib/starwoven-content-deploy/state || { echo "FAIL: F2 did not end with result=success" >&2; exit 1; }
free -h
dmesg -T | grep -iE 'oom|killed process' | tail -n 10 || true
)
```

#### F3. 第二次內容部署驗證 no-op

```bash
(
set -euo pipefail
SINCE_F3="$(date '+%Y-%m-%d %H:%M:%S')"
systemctl start starwoven-content-deploy.service
echo "=== F3 JOURNAL (should have no custom build log; systemd Started/Finished metadata is expected) ==="
journalctl -u starwoven-content-deploy.service --since "$SINCE_F3" --no-pager
echo "=== F3 STATE ==="
cat /var/lib/starwoven-content-deploy/state
grep -q 'result=no_change' /var/lib/starwoven-content-deploy/state || { echo "FAIL: F3 did not end with result=no_change" >&2; exit 1; }
)
```

#### F4. 真實 flock 競態與 inode 不變測試（P10）

```bash
(
set -euo pipefail
echo "=== LOCK BEFORE ==="
LOCK_INODE_BEFORE="$(stat -c '%i' /var/lib/starwoven-deploy/deploy.lock)"
stat -c '%i %U:%G %a %n' /var/lib/starwoven-deploy/deploy.lock

# 方向 1：root 持鎖 20 秒，立即 start content service → 應不阻塞、記 result=locked、無 build/publish
SINCE_LOCK1="$(date '+%Y-%m-%d %H:%M:%S')"
flock -x /var/lib/starwoven-deploy/deploy.lock -c 'sleep 20' &
HOLDER_PID=$!
sleep 1
systemctl start starwoven-content-deploy.service
echo "=== LOCK1 STATE (expect result=locked) ==="
cat /var/lib/starwoven-content-deploy/state
grep -q 'result=locked' /var/lib/starwoven-content-deploy/state || { wait "$HOLDER_PID" || true; echo "FAIL: LOCK1 did not record result=locked" >&2; exit 1; }
echo "=== LOCK1 JOURNAL (expect no build/publish) ==="
journalctl -u starwoven-content-deploy.service --since "$SINCE_LOCK1" --no-pager
wait "$HOLDER_PID"

# 方向 2：build 持鎖 10 秒，立即啟動程式部署 → 應阻塞等待至 build 釋放鎖（約 10 秒）後才進入 program-build.sh 並跑完整套部署
START_EPOCH="$(date +%s)"
runuser -u starwoven-build -- flock -x /var/lib/starwoven-deploy/deploy.lock -c 'echo "build_lock_acquired=$(date +%s)"; sleep 10; echo "build_lock_releasing=$(date +%s)"' &
BUILD_HOLDER_PID=$!
sleep 1
echo "program_deploy_invoked=$(date +%s)"
/usr/local/sbin/starwoven-program-deploy
END_EPOCH="$(date +%s)"
wait "$BUILD_HOLDER_PID"
echo "LOCK2_TOTAL_SECONDS=$(( END_EPOCH - START_EPOCH ))"

echo "=== LOCK AFTER (inode must be identical to BEFORE) ==="
LOCK_INODE_AFTER="$(stat -c '%i' /var/lib/starwoven-deploy/deploy.lock)"
stat -c '%i %U:%G %a %n' /var/lib/starwoven-deploy/deploy.lock
test "$LOCK_INODE_BEFORE" = "$LOCK_INODE_AFTER" || { echo "FAIL: deploy.lock inode changed" >&2; exit 1; }

# 再次確認三個 PUBLIC 產物檢查仍 PASS
runuser -u starwoven-build -- node /srv/starwoven-workspace/starwoven-website/scripts/check-public-env.mjs
cat /var/lib/starwoven-content-deploy/state
)
```

> **⛔ 暫停點（段 F 中段）**：VPS agent 貼出 F1～F4 原始輸出並**立即停止**。**F1～F4 任一項失敗絕不得執行 F5 啟用 timer！** 須待人類／開發端核對 F1～F4 全綠並指示繼續後，才執行 F5。

---

#### F5. 啟用 5 分鐘 timer（僅於人類／開發端核對 F1～F4 全綠後執行）

```bash
(
set -euo pipefail
systemctl enable --now starwoven-content-deploy.timer
systemctl status starwoven-content-deploy.timer --no-pager
systemctl list-timers --all starwoven-content-deploy.timer --no-pager
)
```

### 預期結果

- F1 成功同步，無需密碼，www-data 可讀。
- F2 有完整 build 與 `publish-static` journal，`state` 為 `result=success`、`last_success_sha` 填入、`peak_rss_kib` 與 `article_count` 有值。
- F3 僅更新 `last_check_at`、`result=no_change`，journal 無自訂 build log（僅 systemd Started／Finished metadata）。
- F4 方向 1 快速完成並記 `result=locked`、無上架；方向 2 `starwoven-program-deploy` 等待至 `build_lock_releasing`（約 10 秒）後才進入 `program-build.sh` 並跑完整套部署（`LOCK2_TOTAL_SECONDS` 包含等鎖 10 秒＋完整 `npm ci`／build／上架／重啟，通常為數十秒至數分鐘）；`deploy.lock` 前後 inode 完全相同；`check-public-env.mjs` 三項 `PASS`。
- F5 timer 為 `enabled`／`active (waiting)`，`list-timers` 顯示每 5 分鐘觸發。

### 原始輸出回貼欄位

請完整貼出 F1～F5 的原始終端輸出。

### 停止條件

- F1 遭拒、F2 build／上架失敗或 OOM、F3 重複 build、F4 鎖未互斥或 inode 改變、或 `check-public-env.mjs` 出現 `FAIL`。

### Rollback

- **內容 build／檢查在任何 rsync 前失敗**：停用 timer 並還原狀態檔，**不還原現站**：
  ```bash
  systemctl disable --now starwoven-content-deploy.timer || true
  cp -a /var/lib/starwoven-content-deploy/state.pre-content-test /var/lib/starwoven-content-deploy/state
  ```
- **若靜態同步已開始或線上結果異常**：先 `systemctl disable --now starwoven-content-deploy.timer`，再以段 E 的一次性手動備份整套還原 static＋app 並重啟冒煙（同段 E Rollback 情況 2）；timer 維持停用，後續須重新完整程式部署新 `main` 並驗收，不得直接啟用 timer。

### 【人類步驟】F6. 正式站人類目視驗收（S5-T5，P18）

> 請人類於瀏覽器實際開啟 `https://starwoven.xyz/` 逐項確認並回報結果：
> 1. 首頁、部落格列表（`/blog`）、文章內頁與圖片、404 頁顯示正常。
> 2. 兩個 AI 抽卡功能基本行為正常（`/astro-cards`、`/tarot`）。
> 3. 正式網域 `/admin/` 可登入並讀取內容；確認後台「已發布」與 15 分鐘內網站更新的教學提示。
> 4. 目視三個 `PUBLIC_*_API_URL` 功能皆顯示正式 live 資料、**不是 demo 提示**：
>    - 課程許願池（`/wishlist`）
>    - 首頁星靈出攤區塊
>    - 星靈扭蛋（`/gacha`，確認為正式服務非 Demo 狀態即可，不實際兌換）
> 5. （選用）若要做真實發布測試，由人類發布一篇實際要上架的內容，不建立無意義測試 commit。

> **⛔ 段 F 結束：VPS agent 立即停止並回貼 F1～F5 原始輸出，等待人類完成 F6 目視驗收並核准進入段 G。**

---

## 段 G：不可逆清理、VPS Agent Skill 糾錯與最終結案（對應 S6-T1～T3）

- **目的**：在全部上線與人類驗收通過後，經人類逐項核准，以完整路徑精準清理舊殘留與舊備份，更正 VPS agent 的 `git-site-deploy` skill，並回貼最終系統狀態。
- **前置條件**：段 A～F（含人類 F6 驗收）全部通過。**本段清理皆為不可逆操作，未經人類逐項核准不得刪除任何檔案。**

### 指令（先執行 G1 盤點停下，待人類 G2 逐項核准後再執行 G3～G5）

#### G1. 清理對象唯讀盤點（**嚴禁輸出 `app.env.bak-*` 或私鑰內容**）

```bash
echo "=== 1. OLD WORKSPACE PARENT DIR ==="
ls -la /root/.openclaw/workspace/starwoven-workspace 2>&1 || true

echo "=== 2. OLD ROOT SSH KEY & CONFIG HEADERS ==="
stat -c '%U:%G %a %s %n' \
  /root/.ssh/id_ed25519_starwoven_content \
  /root/.ssh/id_ed25519_starwoven_content.pub \
  /root/.ssh/config 2>&1 || true
if [ -f /root/.ssh/config ]; then
  grep -nE '^[[:space:]]*Host[[:space:]]' /root/.ssh/config || true
fi

echo "=== 3. TRASH RESIDUE ==="
stat -c '%U:%G %a %s %n' \
  /root/.local/share/Trash/files/starwoven-content-deploy.sh \
  /root/.local/share/Trash/info/starwoven-content-deploy.sh.trashinfo 2>&1 || true

echo "=== 4. OLD BACKUPS (stat & du only) ==="
for p in \
  /opt/starwoven-app.bak-20261114 \
  /opt/starwoven-app.bak-20261123 \
  /var/www/starwoven.bak-20261123 \
  /var/www/starwoven.bak-20261123-2 \
  /var/www/starwoven.bak-20261130 \
  /etc/starwoven/app.env.bak-20261028-commentfix \
  /var/lib/starwoven-content-deploy/state.pre-content-test; do
  if [ -e "$p" ]; then
    stat -c '%U:%G %a %n' "$p"
    du -sh "$p"
  else
    echo "NOT_FOUND: $p"
  fi
done
```

> **⛔ 暫停點（段 G 中段）**：VPS agent 貼出 G1 原始輸出並停止，等待人類逐項核准。

---

#### 【人類步驟】G2. 逐項核准清理清單、撤銷舊 Deploy Key 與整理 `/root/.ssh/config`（D08、D09）

1. 若段 C2 核對確認舊 root key 曾登記在 GitHub `starwoven-studio/starwoven-content` Deploy keys，請先於 GitHub 網頁**撤銷該舊 key**。
2. **【人類親自處理 `/root/.ssh/config`】**：若 G1 顯示 `/root/.ssh/config` 含 `starwoven-content` 專用 `Host` 區塊，由人類親自 SSH 檢查並僅移除該專用區塊、保留其他 `Host`（**不交由 VPS agent 編輯或 `cat` 全檔**，避免誤刪或洩漏其他 Host 設定）。
3. 檢視 G1 輸出，以**明確編號（`G3-1`～`G3-10`）逐項核准**允許 VPS agent 刪除的路徑（段 E 建立的 `/var/lib/starwoven-deploy/pre-step3-backup-<TIMESTAMP>` 保留至最終穩定確認後另案核准，不在本步自動刪除）。
4. 確認 OpenClaw 是否仍依賴舊路徑 `/root/.openclaw/workspace/starwoven-workspace`（若仍依賴，由人類決定是否更新設定，不讓 VPS agent 擅改）。

---

#### G3. 執行經人類逐項點名核准的精準清理（S6-T1、S6-T2；**每項獨立區塊、全完整路徑、零萬用字元**）

> ⚠️ **嚴禁整批複製貼上！** VPS agent **僅可執行人類於 G2 明確點名核准的編號子區塊**；未核准的編號完全跳過。任一子區塊失敗立即停止回報。

- **`[G3-1]` 舊空工作區父目錄**（僅在確認完全為空時以 `rmdir` 移除；非空即非零停止，嚴禁 `rm -rf`）：
  ```bash
  ( set -euo pipefail; rmdir /root/.openclaw/workspace/starwoven-workspace && echo "REMOVED: /root/.openclaw/workspace/starwoven-workspace" )
  ```

- **`[G3-2]` 舊 root deploy key**（須先確認人類已於 GitHub 撤銷舊 key）：
  ```bash
  ( set -euo pipefail; rm -f /root/.ssh/id_ed25519_starwoven_content /root/.ssh/id_ed25519_starwoven_content.pub && echo "REMOVED: old root deploy key pair" )
  ```

- **`[G3-3]` Trash 指定殘留**（不得清空整個 Trash）：
  ```bash
  ( set -euo pipefail; rm -f /root/.local/share/Trash/files/starwoven-content-deploy.sh /root/.local/share/Trash/info/starwoven-content-deploy.sh.trashinfo && echo "REMOVED: Trash residue" )
  ```

- **`[G3-4]` 舊備份 `/opt/starwoven-app.bak-20261114`**：
  ```bash
  ( set -euo pipefail; rm -rf /opt/starwoven-app.bak-20261114 && echo "REMOVED: /opt/starwoven-app.bak-20261114" )
  ```

- **`[G3-5]` 舊備份 `/opt/starwoven-app.bak-20261123`**：
  ```bash
  ( set -euo pipefail; rm -rf /opt/starwoven-app.bak-20261123 && echo "REMOVED: /opt/starwoven-app.bak-20261123" )
  ```

- **`[G3-6]` 舊備份 `/var/www/starwoven.bak-20261123`**：
  ```bash
  ( set -euo pipefail; rm -rf /var/www/starwoven.bak-20261123 && echo "REMOVED: /var/www/starwoven.bak-20261123" )
  ```

- **`[G3-7]` 舊備份 `/var/www/starwoven.bak-20261123-2`**：
  ```bash
  ( set -euo pipefail; rm -rf /var/www/starwoven.bak-20261123-2 && echo "REMOVED: /var/www/starwoven.bak-20261123-2" )
  ```

- **`[G3-8]` 舊備份 `/var/www/starwoven.bak-20261130`**：
  ```bash
  ( set -euo pipefail; rm -rf /var/www/starwoven.bak-20261130 && echo "REMOVED: /var/www/starwoven.bak-20261130" )
  ```

- **`[G3-9]` 舊備份 `/etc/starwoven/app.env.bak-20261028-commentfix`**：
  ```bash
  ( set -euo pipefail; rm -f /etc/starwoven/app.env.bak-20261028-commentfix && echo "REMOVED: /etc/starwoven/app.env.bak-20261028-commentfix" )
  ```

- **`[G3-10]` 段 F 測試備份狀態檔 `/var/lib/starwoven-content-deploy/state.pre-content-test`**：
  ```bash
  ( set -euo pipefail; rm -f /var/lib/starwoven-content-deploy/state.pre-content-test && echo "REMOVED: /var/lib/starwoven-content-deploy/state.pre-content-test" )
  ```

#### G4. 更正 VPS Agent `git-site-deploy` Skill（S6-T3）

- 對象：VPS agent 本機的 `git-site-deploy` skill（位於 repo 外，不得修改 repo 內任何檔案）。
- 修改內容：
  1. 移除錯誤陳述「Astro 失敗時 npm 回 0」。
  2. 改為：「以本次 `npm run build` exit status 判定成功與否（`set -e`／`pipefail` 保留非零退出碼）；星靈織語程式部署一律依 `/srv/starwoven-workspace/starwoven-website/docs/cms-step3-vps-sop.md` 附錄與 `/usr/local/sbin/starwoven-program-deploy` 執行，內容自動部署由 `starwoven-content-deploy.timer` 負責。」
  3. 不得新增 cron、不得另寫部署腳本、不得修改 repo。
- 回貼修改前後該段的原文對照。

#### G5. 最終系統狀態總檢與回報（S6-T3）

```bash
echo "=== REPO STATUS & HEAD ==="
runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-website status --short
runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-website rev-parse HEAD
runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-content status --short
runuser -u starwoven-build -- git -C /srv/starwoven-workspace/starwoven-content rev-parse HEAD

echo "=== UNITS & TIMER ==="
systemctl status starwoven-app --no-pager
systemctl status starwoven-content-deploy.timer --no-pager
systemctl list-timers --all starwoven-content-deploy.timer --no-pager

echo "=== LAST CONTENT DEPLOY JOURNAL ==="
journalctl -u starwoven-content-deploy.service -n 50 --no-pager

echo "=== STATE FILE ==="
cat /var/lib/starwoven-content-deploy/state

echo "=== FAILED SERVICES & DISK ==="
systemctl --failed --no-pager
df -h / /srv /var /opt
```

### 預期結果

- 經核准的殘留與備份已移除，未核准的項目（含段 E 一次性切換備份）完整保留。
- 兩個 repo 工作樹皆乾淨，`starwoven-app` 與 `starwoven-content-deploy.timer` 正常運行，`state` 為 `result=success` 或 `no_change`。
- `git-site-deploy` skill 已更正並貼出修改前後對照。

### 原始輸出回貼欄位

請完整貼出 G3 執行結果（含實際刪除清單）、G4 skill 修改前後對照、以及 G5 原始終端輸出。

### 停止條件

- `/root/.openclaw/workspace/starwoven-workspace` 非空（`rmdir` 失敗）→ 立即停止並回報內容，不得遞迴刪除。
- `/root/.ssh/config` 結構不明無法安全只移除單一區塊 → 立即停止交人類處理。
- 任一未預期服務異常。

### Rollback

本段為不可逆清理，刪除後無 rollback；因此僅能在段 A～F 全綠且人類逐項核准後執行，遇任何疑問即停止。

> **⛔ 段 G 結束：VPS agent 停止並回貼最終原始輸出，交開發端完成 S6-T4 文件勾項結案。**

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
