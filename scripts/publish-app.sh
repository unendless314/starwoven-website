#!/usr/bin/env bash
# ==========================================
# 星靈織語 Starwoven — 固定後端上架器（root 專用）
# VPS 安裝位置：/usr/local/sbin/starwoven-publish-app（root:root 0755）
# 安全邊界：
#   - 僅接受 root 執行（id -u = 0），拒絕任何參數；build 帳號無權以 sudo 觸發
#   - 不 source 任何 repo 檔案、不執行 npm、固定安全 PATH 與固定絕對路徑
#   - 先複製 .deploy-app/ 至 root-owned (0700) 暫存快照消除 TOCTOU
#   - 事前掃描並拒絕任何絕對 symlink 與解析後跳出 staging 的 symlink（不依賴 --safe-links 掩蓋）
#   - 同步後設 root:root 與 u=rwX,go=rX，確保 AI 帳號 starwoven 唯讀可執行
# ==========================================
set -euo pipefail

PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
export PATH
umask 022

die() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

if [ "$#" -ne 0 ]; then
  printf 'ERROR: %s does not accept any arguments\n' "$0" >&2
  exit 2
fi

if [ "$(id -u)" -ne 0 ]; then
  die "must be run as root"
fi

readonly WORKSPACE_DIR=/srv/starwoven-workspace
readonly WEBSITE_DIR=/srv/starwoven-workspace/starwoven-website
readonly STAGING_SRC=/srv/starwoven-workspace/starwoven-website/.deploy-app
readonly DEPLOY_VAR_DIR=/var/lib/starwoven-deploy
readonly APP_DIR=/opt/starwoven-app

for dir in "$WORKSPACE_DIR" "$WEBSITE_DIR" "$STAGING_SRC" "$DEPLOY_VAR_DIR"; do
  if [ -L "$dir" ] || [ ! -d "$dir" ]; then
    die "required directory missing or is a symlink: $dir"
  fi
done

if [ -L "$APP_DIR" ]; then
  die "app directory must not be a symlink: $APP_DIR"
fi

# 複製 .deploy-app/ 至磁碟上的 root-owned (0700) 暫存快照後再掃描與上架，避免 TOCTOU 與 /tmp tmpfs 佔用記憶體
STAGE_DIR="$(mktemp -d "$DEPLOY_VAR_DIR/.publish-app.XXXXXX")"
trap 'rm -rf "$STAGE_DIR"' EXIT
chmod 0700 "$STAGE_DIR"

cp -a "$STAGING_SRC" "$STAGE_DIR/app"

readonly STAGE_APP="$STAGE_DIR/app"
for dir in "$STAGE_APP" "$STAGE_APP/dist" "$STAGE_APP/dist/server" "$STAGE_APP/node_modules"; do
  if [ -L "$dir" ] || [ ! -d "$dir" ]; then
    die "required staged app directory missing or is a symlink: $dir"
  fi
done

for req_file in "$STAGE_APP/dist/server/entry.mjs" "$STAGE_APP/package.json" "$STAGE_APP/package-lock.json"; do
  if [ -L "$req_file" ] || [ ! -f "$req_file" ]; then
    die "required staged app file missing or is a symlink: $req_file"
  fi
done

# 事前掃描：允許合法相對 symlink（如 node_modules/.bin/*），拒絕任何絕對連結或解析後跳出 staging 的連結
STAGE_APP_CANON="$(realpath -m -- "$STAGE_APP")"
while IFS= read -r -d '' link; do
  target="$(readlink -- "$link")" || die "failed to read symlink: $link"
  if [[ "$target" == /* ]]; then
    die "absolute symlink is not allowed in app staging: $link -> $target"
  fi

  resolved="$(realpath -m -- "$link")" || die "failed to resolve symlink (possible loop): $link -> $target"
  if [[ "$resolved" != "$STAGE_APP_CANON"/* ]]; then
    die "symlink escapes app staging root: $link -> $target (resolved: $resolved)"
  fi
done < <(find "$STAGE_APP" -type l -print0)

mkdir -p "$APP_DIR"
rsync -a --delete --safe-links "$STAGE_APP/" "$APP_DIR/"
chown -R root:root "$APP_DIR"
chmod -R u=rwX,go=rX "$APP_DIR"

printf 'publish-app: synced %s -> %s\n' "$STAGING_SRC" "$APP_DIR"
