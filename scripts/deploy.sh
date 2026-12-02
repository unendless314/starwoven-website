#!/usr/bin/env bash
# ==========================================
# 星靈織語 Starwoven — 程式部署 root orchestrator（CMS 第 3 步）
# VPS 安裝位置：/usr/local/sbin/starwoven-program-deploy（root:root 0755）
#
# 安全邊界：
#   - 僅接受 root 執行（id -u = 0），拒絕任何參數
#   - 不 source 任何 repo 檔案、不以 root 執行 npm 或 repo 腳本
#   - 阻塞取得與內容部署共用的 exclusive flock，涵蓋建置、上架、重啟、冒煙與狀態寫入全程
#   - 透過 systemd-run 以 starwoven-build 執行 program-build.sh（2 GiB heap / 3 GiB MemoryMax / MemorySwapMax=0）
#   - 僅呼叫已安裝的 /usr/local/sbin/starwoven-publish-static 與 /usr/local/sbin/starwoven-publish-app
#   - 建置或檢查失敗時不碰線上；不加入常態自動備份／回滾（第一次切換由 SOP 手動備份）
#
# nginx 設定有變時另行手動處理：
#   cp nginx/starwoven.conf /etc/nginx/sites-available/starwoven && nginx -t && systemctl reload nginx
# ==========================================
set -euo pipefail

PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
export PATH
umask 022

step() { printf '\n==> %s\n' "$*"; }
die() { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

if [ "$#" -ne 0 ]; then
  printf 'ERROR: %s does not accept any arguments\n' "$0" >&2
  exit 2
fi

if [ "$(id -u)" -ne 0 ]; then
  die "請以 root 執行"
fi

readonly WORKSPACE_DIR=/srv/starwoven-workspace
readonly WEBSITE_DIR=/srv/starwoven-workspace/starwoven-website
readonly CONTENT_DIR=/srv/starwoven-workspace/starwoven-content
readonly PROGRAM_BUILD_SCRIPT=/srv/starwoven-workspace/starwoven-website/scripts/program-build.sh
readonly CHECK_PUBLIC_ENV_SCRIPT=/srv/starwoven-workspace/starwoven-website/scripts/check-public-env.mjs
readonly PUBLISH_STATIC_BIN=/usr/local/sbin/starwoven-publish-static
readonly PUBLISH_APP_BIN=/usr/local/sbin/starwoven-publish-app
readonly LOCK_FILE=/var/lib/starwoven-deploy/deploy.lock
readonly STATE_DIR=/var/lib/starwoven-content-deploy
readonly STATE_FILE=/var/lib/starwoven-content-deploy/state
readonly BUILD_USER=starwoven-build
readonly BUILD_GROUP=starwoven-build
readonly APP_USER=starwoven
readonly WEB_ROOT=/var/www/starwoven
readonly APP_DIR=/opt/starwoven-app
readonly APP_ENV=/etc/starwoven/app.env
readonly SERVICE=starwoven-app
readonly SMOKE_BASE=http://127.0.0.1:4321
# 全部 AI 端點：須與 nginx/starwoven.conf 之 AI location 清單一致（新增功能時加入）
readonly SMOKE_PATHS=(/api/tarot/reading /api/astro-cards/reading)
readonly SMOKE_ORIGIN=https://starwoven.xyz

id "$BUILD_USER" >/dev/null 2>&1 || die "建置帳號 $BUILD_USER 不存在"
id "$APP_USER" >/dev/null 2>&1 || die "服務帳號 $APP_USER 不存在"
[ ! -L "$WEB_ROOT" ] && [ -d "$WEB_ROOT" ] || die "$WEB_ROOT 不存在或為符號連結"
[ ! -L "$APP_ENV" ] && [ -f "$APP_ENV" ] || die "$APP_ENV 不存在或為符號連結"
[ ! -L "$WORKSPACE_DIR" ] && [ -d "$WORKSPACE_DIR" ] || die "$WORKSPACE_DIR 不存在或為符號連結"
[ ! -L "$WEBSITE_DIR" ] && [ -d "$WEBSITE_DIR" ] || die "$WEBSITE_DIR 不存在或為符號連結"
[ ! -L "$CONTENT_DIR" ] && [ -d "$CONTENT_DIR" ] || die "$CONTENT_DIR 不存在或為符號連結"
[ ! -L "$PROGRAM_BUILD_SCRIPT" ] && [ -f "$PROGRAM_BUILD_SCRIPT" ] || die "$PROGRAM_BUILD_SCRIPT 不存在或為符號連結"
[ ! -L "$CHECK_PUBLIC_ENV_SCRIPT" ] && [ -f "$CHECK_PUBLIC_ENV_SCRIPT" ] || die "$CHECK_PUBLIC_ENV_SCRIPT 不存在或為符號連結"
[ ! -L "$PUBLISH_STATIC_BIN" ] && [ -x "$PUBLISH_STATIC_BIN" ] || die "$PUBLISH_STATIC_BIN 不存在或不可執行"
[ ! -L "$PUBLISH_APP_BIN" ] && [ -x "$PUBLISH_APP_BIN" ] || die "$PUBLISH_APP_BIN 不存在或不可執行"
[ ! -L "$LOCK_FILE" ] && [ -f "$LOCK_FILE" ] || die "$LOCK_FILE 不存在或為符號連結"
[ ! -L "$STATE_DIR" ] && [ -d "$STATE_DIR" ] || die "$STATE_DIR 不存在或為符號連結"

# 共用狀態檔讀寫（與 deploy-common.sh 同結構；root 副本不 source repo）
STATE_LAST_CHECK_AT=""
STATE_LAST_BUILD_AT=""
STATE_LAST_BUILD_SECONDS=""
STATE_REMOTE_SHA=""
STATE_PENDING_SHA=""
STATE_ATTEMPTED_SHA=""
STATE_LAST_SUCCESS_SHA=""
STATE_RESULT=""
STATE_FAILURE_SINCE=""
STATE_PEAK_RSS_KIB=""
STATE_ARTICLE_COUNT=""

now_utc() {
  date -u '+%Y-%m-%dT%H:%M:%SZ'
}

state_read() {
  local line token key val
  line="$(runuser -u "$BUILD_USER" -- /bin/bash -c '
    [ -f "$1" ] && [ ! -L "$1" ] && IFS= read -r l < "$1" && printf "%s" "$l" || true
  ' _ "$STATE_FILE" 2>/dev/null || true)"
  for token in $line; do
    key="${token%%=*}"
    val="${token#*=}"
    case "$key" in
      last_check_at) STATE_LAST_CHECK_AT="$val" ;;
      last_build_at) STATE_LAST_BUILD_AT="$val" ;;
      last_build_seconds) STATE_LAST_BUILD_SECONDS="$val" ;;
      remote_sha) STATE_REMOTE_SHA="$val" ;;
      pending_sha) STATE_PENDING_SHA="$val" ;;
      attempted_sha) STATE_ATTEMPTED_SHA="$val" ;;
      last_success_sha) STATE_LAST_SUCCESS_SHA="$val" ;;
      result) STATE_RESULT="$val" ;;
      failure_since) STATE_FAILURE_SINCE="$val" ;;
      peak_rss_kib) STATE_PEAK_RSS_KIB="$val" ;;
      article_count) STATE_ARTICLE_COUNT="$val" ;;
    esac
  done
}

state_sanitize() {
  printf '%s' "$1" | tr -d '[:space:]'
}

state_write() {
  local payload
  payload="$(printf 'last_check_at=%s last_build_at=%s last_build_seconds=%s remote_sha=%s pending_sha=%s attempted_sha=%s last_success_sha=%s result=%s failure_since=%s peak_rss_kib=%s article_count=%s' \
    "$(state_sanitize "$STATE_LAST_CHECK_AT")" \
    "$(state_sanitize "$STATE_LAST_BUILD_AT")" \
    "$(state_sanitize "$STATE_LAST_BUILD_SECONDS")" \
    "$(state_sanitize "$STATE_REMOTE_SHA")" \
    "$(state_sanitize "$STATE_PENDING_SHA")" \
    "$(state_sanitize "$STATE_ATTEMPTED_SHA")" \
    "$(state_sanitize "$STATE_LAST_SUCCESS_SHA")" \
    "$(state_sanitize "$STATE_RESULT")" \
    "$(state_sanitize "$STATE_FAILURE_SINCE")" \
    "$(state_sanitize "$STATE_PEAK_RSS_KIB")" \
    "$(state_sanitize "$STATE_ARTICLE_COUNT")")"

  # 以建置帳號執行原子寫入（並持 .state.lock 與內容部署的 locked 寫入互斥），避免 root 在 build 可寫目錄內進行 chown/chmod/mv
  printf '%s\n' "$payload" | runuser -u "$BUILD_USER" -- /bin/bash -c '
    set -euo pipefail
    umask 027
    exec 8>"$1/.state.lock"
    flock -x 8
    tmp_file="$(mktemp "$1/.state.tmp.XXXXXX")"
    cat > "$tmp_file"
    chmod 0640 "$tmp_file"
    mv -f "$tmp_file" "$2"
  ' _ "$STATE_DIR" "$STATE_FILE"
}

METRICS_FILE=""
SMOKE_TMP=""
cleanup() {
  [ -n "$METRICS_FILE" ] && runuser -u "$BUILD_USER" -- rm -f "$METRICS_FILE" 2>/dev/null || true
  [ -n "$SMOKE_TMP" ] && rm -f "$SMOKE_TMP"
}
trap cleanup EXIT

# 1. 阻塞取得與內容部署共用之 exclusive flock（fd 9 持續持有至結束）
step "等待共用部署鎖 $LOCK_FILE"
exec 9<>"$LOCK_FILE"
flock -x 9

state_read
PREV_RESULT="$STATE_RESULT"
PREV_ATTEMPTED_SHA="$STATE_ATTEMPTED_SHA"
PREV_FAILURE_SINCE="$STATE_FAILURE_SINCE"

WEBSITE_SHA=""
CONTENT_SHA=""
BUILD_SECONDS=""
PEAK_RSS_KIB=""
ARTICLE_COUNT=""

record_failure_and_die() {
  local msg="$1"
  local ts
  ts="$(now_utc)"
  if [ -z "$CONTENT_SHA" ]; then
    CONTENT_SHA="$(runuser -u "$BUILD_USER" -- git -C "$CONTENT_DIR" rev-parse HEAD 2>/dev/null || true)"
  fi
  STATE_LAST_CHECK_AT="$ts"
  if [ -n "$BUILD_SECONDS" ]; then
    STATE_LAST_BUILD_AT="$ts"
    STATE_LAST_BUILD_SECONDS="$BUILD_SECONDS"
  fi
  [ -n "$PEAK_RSS_KIB" ] && STATE_PEAK_RSS_KIB="$PEAK_RSS_KIB"
  [ -n "$ARTICLE_COUNT" ] && STATE_ARTICLE_COUNT="$ARTICLE_COUNT"
  if [ -n "$CONTENT_SHA" ]; then
    STATE_REMOTE_SHA="$CONTENT_SHA"
    STATE_ATTEMPTED_SHA="$CONTENT_SHA"
  fi
  STATE_PENDING_SHA=""
  STATE_RESULT="failed"
  if [ "$PREV_RESULT" = "failed" ] && [ -n "$CONTENT_SHA" ] && [ "$PREV_ATTEMPTED_SHA" = "$CONTENT_SHA" ] && [ -n "$PREV_FAILURE_SINCE" ]; then
    STATE_FAILURE_SINCE="$PREV_FAILURE_SINCE"
  else
    STATE_FAILURE_SINCE="$ts"
  fi
  state_write
  die "$msg"
}

# 2-4. 以建置帳號執行 program-build.sh（pull、npm ci、內容檢查、build、結構檢查、.deploy-app/ staging）
step "以 $BUILD_USER 執行 program-build.sh（MemoryMax=3G / MemorySwapMax=0 / heap 2048）"
METRICS_FILE="$(runuser -u "$BUILD_USER" -- mktemp "$STATE_DIR/.program-metrics.XXXXXX")"

BUILD_RC=0
systemd-run \
  --wait \
  --pipe \
  --collect \
  --unit="starwoven-program-build-$(date +%s)" \
  --uid="$BUILD_USER" \
  --gid="$BUILD_GROUP" \
  --working-directory="$WEBSITE_DIR" \
  -p "Type=oneshot" \
  -p "Environment=PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \
  -p "Environment=NODE_OPTIONS=--max-old-space-size=2048" \
  -p "Environment=STARWOVEN_METRICS_FILE=$METRICS_FILE" \
  -p "MemoryMax=3G" \
  -p "MemorySwapMax=0" \
  -- /bin/bash "$PROGRAM_BUILD_SCRIPT" || BUILD_RC=$?

if [ "$BUILD_RC" -ne 0 ]; then
  record_failure_and_die "program-build.sh 失敗（exit=$BUILD_RC），未觸碰線上目錄"
fi

metrics_line="$(runuser -u "$BUILD_USER" -- /bin/bash -c '
  [ -f "$1" ] && [ ! -L "$1" ] && IFS= read -r l < "$1" && printf "%s" "$l" || true
' _ "$METRICS_FILE" 2>/dev/null || true)"
for token in $metrics_line; do
  key="${token%%=*}"
  val="${token#*=}"
  case "$key" in
    website_sha) WEBSITE_SHA="$val" ;;
    content_sha) CONTENT_SHA="$val" ;;
    build_seconds) BUILD_SECONDS="$val" ;;
    peak_rss_kib) PEAK_RSS_KIB="$val" ;;
    article_count) ARTICLE_COUNT="$val" ;;
  esac
done

if [ -z "$CONTENT_SHA" ]; then
  CONTENT_SHA="$(runuser -u "$BUILD_USER" -- git -C "$CONTENT_DIR" rev-parse HEAD 2>/dev/null || true)"
fi
if [ -z "$WEBSITE_SHA" ]; then
  WEBSITE_SHA="$(runuser -u "$BUILD_USER" -- git -C "$WEBSITE_DIR" rev-parse HEAD 2>/dev/null || true)"
fi

# 4.5. 在任何 rsync 前，以建置帳號驗證三個 PUBLIC_*_API_URL 已編入 dist/client（僅輸出 PASS/FAIL）
step "驗證 PUBLIC_*_API_URL 產物（$CHECK_PUBLIC_ENV_SCRIPT）"
runuser -u "$BUILD_USER" -- /usr/bin/env PATH="$PATH" node "$CHECK_PUBLIC_ENV_SCRIPT" \
  || record_failure_and_die "PUBLIC_*_API_URL 產物檢查失敗，未觸碰線上目錄"

# 5. 呼叫固定靜態與後端上架器（無參數）
step "同步靜態站 → $WEB_ROOT（$PUBLISH_STATIC_BIN）"
"$PUBLISH_STATIC_BIN" || record_failure_and_die "靜態上架失敗（$PUBLISH_STATIC_BIN）"

step "同步後端應用程式 → $APP_DIR（$PUBLISH_APP_BIN）"
"$PUBLISH_APP_BIN" || record_failure_and_die "後端上架失敗（$PUBLISH_APP_BIN）"

# 6. 重啟服務並執行 API 冒煙與本次 journal 檢查
step "重啟 $SERVICE"
SINCE="$(date '+%Y-%m-%d %H:%M:%S')"
systemctl restart "$SERVICE" || record_failure_and_die "systemctl restart $SERVICE 失敗"

SMOKE_TMP="$(mktemp /tmp/starwoven-smoke.XXXXXX)"
chmod 0600 "$SMOKE_TMP"

for path in "${SMOKE_PATHS[@]}"; do
  step "冒煙請求 $path"
  status=""
  for _ in $(seq 1 20); do
    status="$(curl -s -o "$SMOKE_TMP" -w '%{http_code}' -X POST "$SMOKE_BASE$path" \
      -H "Origin: $SMOKE_ORIGIN" -H 'Content-Type: application/json' -d '{}' || true)"
    [ "$status" != "000" ] && break
    sleep 0.5
  done
  body="$(cat "$SMOKE_TMP" 2>/dev/null || true)"
  if [ "$status" != "400" ] || [[ "$body" != *'"INVALID_REQUEST"'* ]]; then
    record_failure_and_die "冒煙請求失敗（$path，HTTP $status）：$body —— 請檢查 journalctl -u $SERVICE"
  fi
done

logs="$(journalctl -u "$SERVICE" --since "$SINCE" --no-pager)"
if grep -q 'AI_API_KEY missing' <<<"$logs"; then
  record_failure_and_die "AI_API_KEY 未設定，全部 AI 功能停用中（$APP_ENV）"
fi
if grep -qE '\[ERROR\]|EnvInvalidVariables' <<<"$logs"; then
  printf '%s\n' "$logs" | tail -20 >&2
  record_failure_and_die "服務 log 出現錯誤"
fi

# 持有鎖期間更新共用 state
NOW="$(now_utc)"
STATE_LAST_CHECK_AT="$NOW"
STATE_LAST_BUILD_AT="$NOW"
STATE_LAST_BUILD_SECONDS="$BUILD_SECONDS"
STATE_REMOTE_SHA="$CONTENT_SHA"
STATE_PENDING_SHA=""
STATE_ATTEMPTED_SHA="$CONTENT_SHA"
STATE_LAST_SUCCESS_SHA="$CONTENT_SHA"
STATE_RESULT="success"
STATE_FAILURE_SINCE=""
STATE_PEAK_RSS_KIB="$PEAK_RSS_KIB"
STATE_ARTICLE_COUNT="$ARTICLE_COUNT"
state_write

step "部署完成（website=$WEBSITE_SHA content=$CONTENT_SHA articles=$ARTICLE_COUNT build_seconds=$BUILD_SECONDS peak_rss_kib=$PEAK_RSS_KIB smoke=${#SMOKE_PATHS[@]}）"
