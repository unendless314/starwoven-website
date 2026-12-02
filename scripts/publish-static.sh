#!/usr/bin/env bash
# ==========================================
# 星靈織語 Starwoven — 固定靜態上架器（root 專用）
# VPS 安裝位置：/usr/local/sbin/starwoven-publish-static（root:root 0755）
# 安全邊界：
#   - 僅接受 root 執行（id -u = 0），拒絕任何參數
#   - 不 source 任何 repo 檔案、不執行 npm、固定安全 PATH 與固定絕對路徑
#   - 同步前重算 blog/**/*.md（排除根目錄 README.md）、拒絕內容與產物 symlink、確認必要產物存在
#   - 保留 .well-known，同步後設 www-data:www-data 與 u=rwX,go=rX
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
readonly CONTENT_DIR=/srv/starwoven-workspace/starwoven-content
readonly BLOG_DIR=/srv/starwoven-workspace/starwoven-content/blog
readonly DIST_DIR=/srv/starwoven-workspace/starwoven-website/dist
readonly DEPLOY_VAR_DIR=/var/lib/starwoven-deploy
readonly WEB_ROOT=/var/www/starwoven

id www-data >/dev/null 2>&1 || die "www-data user does not exist"

for dir in "$WORKSPACE_DIR" "$WEBSITE_DIR" "$CONTENT_DIR" "$BLOG_DIR" "$DIST_DIR" "$DEPLOY_VAR_DIR" "$WEB_ROOT"; do
  if [ -L "$dir" ] || [ ! -d "$dir" ]; then
    die "required directory missing or is a symlink: $dir"
  fi
done

content_symlinks="$(find "$CONTENT_DIR" -path "$CONTENT_DIR/.git" -prune -o -type l -print)"
if [ -n "$content_symlinks" ]; then
  printf 'ERROR: symlinks are not allowed in content repo:\n%s\n' "$content_symlinks" >&2
  exit 1
fi

article_count="$(find "$BLOG_DIR" -type f -name '*.md' -print0 | tr -dc '\0' | wc -c | tr -d '[:space:]')"
if [ "${article_count:-0}" -le 0 ]; then
  die "content repo has 0 blog/**/*.md articles (root README.md is excluded)"
fi

# 複製 dist/ 至磁碟上的 root-owned (0700) 暫存快照後再做檢查與上架，避免 TOCTOU 與 /tmp tmpfs 佔用記憶體
STAGE_DIR="$(mktemp -d "$DEPLOY_VAR_DIR/.publish-static.XXXXXX")"
trap 'rm -rf "$STAGE_DIR"' EXIT
chmod 0700 "$STAGE_DIR"

cp -a "$DIST_DIR" "$STAGE_DIR/dist"

readonly STAGE_DIST="$STAGE_DIR/dist"
readonly STAGE_CLIENT="$STAGE_DIST/client"
readonly STAGE_SERVER="$STAGE_DIST/server"

for dir in "$STAGE_DIST" "$STAGE_CLIENT" "$STAGE_SERVER"; do
  if [ -L "$dir" ] || [ ! -d "$dir" ]; then
    die "required staged build directory missing or is a symlink: $dir"
  fi
done

for req_file in "$STAGE_CLIENT/index.html" "$STAGE_CLIENT/404.html" "$STAGE_SERVER/entry.mjs"; do
  if [ -L "$req_file" ] || [ ! -f "$req_file" ]; then
    die "required staged build file missing or is a symlink: $req_file"
  fi
done

client_symlinks="$(find "$STAGE_CLIENT" -type l -print)"
if [ -n "$client_symlinks" ]; then
  printf 'ERROR: symlinks are not allowed in dist/client:\n%s\n' "$client_symlinks" >&2
  exit 1
fi

rsync -a --delete --delete-after --delay-updates --exclude=.well-known "$STAGE_CLIENT/" "$WEB_ROOT/"
chown -R www-data:www-data "$WEB_ROOT"
chmod -R u=rwX,go=rX "$WEB_ROOT"

printf 'publish-static: synced %s -> %s (article_count=%s)\n' "$DIST_DIR/client" "$WEB_ROOT" "$article_count"
