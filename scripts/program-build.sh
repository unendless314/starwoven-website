#!/usr/bin/env bash
# ==========================================
# 星靈織語 Starwoven — 程式部署建置腳本（由 starwoven-build 執行）
# 由 root orchestrator（/usr/local/sbin/starwoven-program-deploy）透過 systemd-run 啟動，
# 負責拉取 website/content main、npm ci、內容檢查、建置、結構檢查與 .deploy-app/ staging。
# 本腳本不碰線上目錄（/var/www/starwoven、/opt/starwoven-app）。
# ==========================================
set -euo pipefail

if [ "$#" -ne 0 ]; then
  printf 'ERROR: %s does not accept any arguments\n' "$0" >&2
  exit 2
fi

if [ "$(id -u)" -eq 0 ]; then
  printf 'ERROR: %s must not be run as root\n' "$0" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/deploy-common.sh
source "$SCRIPT_DIR/deploy-common.sh"

ensure_clean_main_repo() {
  local repo_dir="$1"
  local label="$2"

  if [ -L "$repo_dir" ] || [ ! -d "$repo_dir/.git" ]; then
    deploy_die "$label repo missing or invalid: $repo_dir"
  fi

  local branch
  branch="$(git -C "$repo_dir" rev-parse --abbrev-ref HEAD)"
  if [ "$branch" != "main" ]; then
    deploy_die "$label repo is on branch '$branch', expected 'main'"
  fi

  local dirty
  dirty="$(git -C "$repo_dir" status --porcelain)"
  if [ -n "$dirty" ]; then
    deploy_die "$label repo has uncommitted changes; aborting without modifying working tree"
  fi
}

deploy_log "program-build: verifying clean main branches"
ensure_clean_main_repo "$WEBSITE_DIR" "website"
ensure_clean_main_repo "$CONTENT_DIR" "content"

deploy_log "program-build: pulling website main (--ff-only)"
GIT_TERMINAL_PROMPT=0 git -C "$WEBSITE_DIR" pull --ff-only origin main

deploy_log "program-build: pulling content main (--ff-only)"
GIT_TERMINAL_PROMPT=0 git -C "$CONTENT_DIR" pull --ff-only origin main

WEBSITE_SHA="$(git -C "$WEBSITE_DIR" rev-parse HEAD)"
CONTENT_SHA="$(git -C "$CONTENT_DIR" rev-parse HEAD)"
deploy_log "program-build: website_sha=$WEBSITE_SHA content_sha=$CONTENT_SHA"

ensure_build_node_options

deploy_log "program-build: running npm ci"
(cd "$WEBSITE_DIR" && npm ci)

deploy_log "program-build: checking content, running build, verifying output"
build_and_verify "$WEBSITE_DIR" "$CONTENT_DIR"

deploy_log "program-build: preparing runtime staging at $DEPLOY_APP_STAGING_DIR"
if [ -L "$DEPLOY_APP_STAGING_DIR" ]; then
  deploy_die "staging path must not be a symlink: $DEPLOY_APP_STAGING_DIR"
fi
rm -rf "$DEPLOY_APP_STAGING_DIR"
mkdir -p "$DEPLOY_APP_STAGING_DIR"
cp -a "$WEBSITE_DIR/dist" "$DEPLOY_APP_STAGING_DIR/dist"
cp -p "$WEBSITE_DIR/package.json" "$WEBSITE_DIR/package-lock.json" "$DEPLOY_APP_STAGING_DIR/"
(cd "$DEPLOY_APP_STAGING_DIR" && npm ci --omit=dev)

if [ -L "$DEPLOY_APP_STAGING_DIR/dist/server/entry.mjs" ] || [ ! -f "$DEPLOY_APP_STAGING_DIR/dist/server/entry.mjs" ]; then
  deploy_die "staging server entry missing: $DEPLOY_APP_STAGING_DIR/dist/server/entry.mjs"
fi

METRICS_LINE="BUILD_METRICS website_sha=$WEBSITE_SHA content_sha=$CONTENT_SHA build_seconds=$DEPLOY_BUILD_SECONDS peak_rss_kib=$DEPLOY_PEAK_RSS_KIB article_count=$DEPLOY_ARTICLE_COUNT"
printf '%s\n' "$METRICS_LINE"

if [ -n "${STARWOVEN_METRICS_FILE:-}" ]; then
  printf '%s\n' "$METRICS_LINE" > "$STARWOVEN_METRICS_FILE"
fi

deploy_log "program-build: completed successfully"
