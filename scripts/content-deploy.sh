#!/usr/bin/env bash
# ==========================================
# 星靈織語 Starwoven — 內容自動部署腳本（CMS 第 3 步）
# 由 systemd timer（starwoven-content-deploy.service）以 starwoven-build 身分執行。
#
# 安全與流程邊界（對照 plan 第 2.2／2.3／7 節）：
#   - 僅接受非 root 執行、拒絕任何參數
#   - 父行程以 non-blocking 開啟共用 flock（fd 9），全程持有至 build、sudo 靜態上架與 state 寫入結束
#   - 不拉取 website repo、不執行 npm ci；僅透過 build_and_verify 檢查內容、建置與檢查產物
#   - 僅透過 sudo -n /usr/local/sbin/starwoven-publish-static（無參數）觸發靜態上架
#   - 無新內容／跳過時不輸出自訂 log；錯誤完整輸出至 stdout／stderr（進 unit journal）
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

export GIT_TERMINAL_PROMPT=0

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=scripts/deploy-common.sh
source "$SCRIPT_DIR/deploy-common.sh"

PUBLISH_STATIC_BIN="${STARWOVEN_PUBLISH_STATIC_BIN:-/usr/local/sbin/starwoven-publish-static}"
FRESH_WINDOW_SECONDS="${STARWOVEN_FRESH_WINDOW_SECONDS:-60}"

is_valid_sha() {
  [[ "$1" =~ ^[0-9a-fA-F]{7,64}$ ]]
}

is_failed_attempted() {
  local sha="$1"
  [ -n "$sha" ] && [ "$sha" = "$STATE_ATTEMPTED_SHA" ] || return 1
  if [ "$STATE_RESULT" = "failed" ]; then
    return 0
  fi
  # 上一輪若因網路或鎖暫時記為 check_failed / locked，但該 SHA 已失敗且尚未成功，仍維持不重試
  if { [ "$STATE_RESULT" = "check_failed" ] || [ "$STATE_RESULT" = "locked" ]; } \
     && [ -n "$STATE_FAILURE_SINCE" ] && [ "$sha" != "$STATE_LAST_SUCCESS_SHA" ]; then
    return 0
  fi
  return 1
}

record_check_failed_and_exit() {
  local msg="$1"
  local ts
  ts="$(deploy_now_utc)"
  deploy_log "ERROR: content-deploy: $msg" >&2
  STATE_LAST_CHECK_AT="$ts"
  STATE_RESULT="check_failed"
  state_write
  exit 1
}

record_failure_and_exit() {
  local candidate_sha="$1"
  local msg="$2"
  local ts
  ts="$(deploy_now_utc)"

  deploy_log "ERROR: content-deploy: $msg" >&2

  STATE_LAST_CHECK_AT="$ts"
  if [ -n "$DEPLOY_BUILD_SECONDS" ]; then
    STATE_LAST_BUILD_AT="$ts"
    STATE_LAST_BUILD_SECONDS="$DEPLOY_BUILD_SECONDS"
  fi
  [ -n "$DEPLOY_PEAK_RSS_KIB" ] && STATE_PEAK_RSS_KIB="$DEPLOY_PEAK_RSS_KIB"
  [ -n "$DEPLOY_ARTICLE_COUNT" ] && STATE_ARTICLE_COUNT="$DEPLOY_ARTICLE_COUNT"
  STATE_REMOTE_SHA="$candidate_sha"
  STATE_PENDING_SHA=""
  STATE_ATTEMPTED_SHA="$candidate_sha"
  STATE_RESULT="failed"

  if [ "$PREV_RESULT" = "failed" ] && [ "$PREV_ATTEMPTED_SHA" = "$candidate_sha" ] && [ -n "$PREV_FAILURE_SINCE" ]; then
    STATE_FAILURE_SINCE="$PREV_FAILURE_SINCE"
  else
    STATE_FAILURE_SINCE="$ts"
  fi

  state_write
  exit 1
}

handle_skip_if_failed_or_unchanged() {
  local sha="$1"

  # 先判斷同 SHA 失敗，再判斷 last_success／pending
  if is_failed_attempted "$sha"; then
    STATE_LAST_CHECK_AT="$NOW_UTC"
    STATE_REMOTE_SHA="$sha"
    STATE_PENDING_SHA=""
    STATE_RESULT="failed"
    [ -z "$STATE_FAILURE_SINCE" ] && STATE_FAILURE_SINCE="$NOW_UTC"
    state_write
    exit 0
  fi

  # 空的 last_success_sha 絕不可視為 no_change
  if [ -n "$STATE_LAST_SUCCESS_SHA" ] && [ "$sha" = "$STATE_LAST_SUCCESS_SHA" ]; then
    STATE_LAST_CHECK_AT="$NOW_UTC"
    STATE_REMOTE_SHA="$sha"
    STATE_PENDING_SHA=""
    STATE_RESULT="no_change"
    state_write
    exit 0
  fi
}

# 1. 父行程以 non-blocking 開啟共用 flock（fd 9 持續持有至全部結束）
if [ -L "$DEPLOY_LOCK_FILE" ] || [ ! -f "$DEPLOY_LOCK_FILE" ]; then
  deploy_log "ERROR: content-deploy: lock file missing or is a symlink: $DEPLOY_LOCK_FILE" >&2
  exit 1
fi

exec 9<>"$DEPLOY_LOCK_FILE"
if ! flock -n 9; then
  # 取得短暫的 .state.lock（與 deploy.sh／deploy-common.sh 的 state_write 互斥），
  # 再確認一次部署鎖：若仍忙碌才以最新 state 寫入 locked 與 last_check_at，避免以過期快照覆寫持鎖者狀態。
  LOCKED_STATE_DIR="$(dirname "$DEPLOY_STATE_FILE")"
  if [ ! -d "$LOCKED_STATE_DIR" ]; then
    deploy_log "ERROR: content-deploy: state directory does not exist: $LOCKED_STATE_DIR" >&2
    exit 1
  fi
  OLD_UMASK="$(umask)"
  umask 027
  exec 8>"$LOCKED_STATE_DIR/.state.lock"
  umask "$OLD_UMASK"
  flock -x 8
  if ! flock -n 9; then
    state_read
    STATE_LAST_CHECK_AT="$(deploy_now_utc)"
    STATE_RESULT="locked"
    _state_write_unlocked "$DEPLOY_STATE_FILE"
    exec 8>&-
    exit 0
  fi
  exec 8>&-
fi

NOW_UTC="$(deploy_now_utc)"
state_read
PREV_RESULT="$STATE_RESULT"
PREV_ATTEMPTED_SHA="$STATE_ATTEMPTED_SHA"
PREV_FAILURE_SINCE="$STATE_FAILURE_SINCE"

# 2. 以 git ls-remote --exit-code 取得遠端 main observed SHA（exit 2 與網路錯誤皆記 check_failed，不標 attempted）
if [ -L "$CONTENT_DIR" ] || [ ! -d "$CONTENT_DIR/.git" ]; then
  record_check_failed_and_exit "content repo missing or invalid: $CONTENT_DIR"
fi

LS_REMOTE_OUT=""
LS_REMOTE_RC=0
LS_REMOTE_OUT="$(git -C "$CONTENT_DIR" ls-remote --exit-code origin refs/heads/main)" || LS_REMOTE_RC=$?
if [ "$LS_REMOTE_RC" -ne 0 ]; then
  record_check_failed_and_exit "git ls-remote failed (exit=$LS_REMOTE_RC)"
fi

OBSERVED_SHA="$(printf '%s\n' "$LS_REMOTE_OUT" | awk '$2 == "refs/heads/main" { print $1; exit }')"
if ! is_valid_sha "$OBSERVED_SHA"; then
  record_check_failed_and_exit "invalid SHA from git ls-remote: '$OBSERVED_SHA'"
fi

# 3. 先判斷同 SHA 失敗，再判斷非空 last_success_sha
handle_skip_if_failed_or_unchanged "$OBSERVED_SHA"

# 4. 決定當輪 candidate SHA：pending 同 SHA 且物件已在本機則不重 fetch（亦不讀舊 FETCH_HEAD）
CANDIDATE_SHA="$OBSERVED_SHA"
NEED_FETCH=1

if [ -n "$STATE_PENDING_SHA" ] && [ "$OBSERVED_SHA" = "$STATE_PENDING_SHA" ]; then
  if git -C "$CONTENT_DIR" cat-file -e "${OBSERVED_SHA}^{commit}" 2>/dev/null; then
    NEED_FETCH=0
  fi
fi

if [ "$NEED_FETCH" -eq 1 ]; then
  FETCH_RC=0
  git -C "$CONTENT_DIR" fetch origin refs/heads/main || FETCH_RC=$?
  if [ "$FETCH_RC" -ne 0 ]; then
    record_check_failed_and_exit "git fetch origin refs/heads/main failed (exit=$FETCH_RC)"
  fi

  FETCHED_SHA=""
  FETCH_HEAD_RC=0
  FETCHED_SHA="$(git -C "$CONTENT_DIR" rev-parse --verify FETCH_HEAD)" || FETCH_HEAD_RC=$?
  if [ "$FETCH_HEAD_RC" -ne 0 ] || ! is_valid_sha "$FETCHED_SHA"; then
    record_check_failed_and_exit "failed to resolve FETCH_HEAD after fetch"
  fi

  # fetch 後若出現新 tip，改以該新 tip 重新決定 candidate（取代舊 pending、不 merge observed 舊值）
  if [ "$FETCHED_SHA" != "$OBSERVED_SHA" ]; then
    CANDIDATE_SHA="$FETCHED_SHA"
    handle_skip_if_failed_or_unchanged "$CANDIDATE_SHA"
  fi
fi

# 5. 以 git show -s --format=%ct <candidate> 判斷 committer 時間是否已滿 60 秒
COMMIT_EPOCH=""
SHOW_RC=0
COMMIT_EPOCH="$(git -C "$CONTENT_DIR" show -s --format=%ct "$CANDIDATE_SHA")" || SHOW_RC=$?
if [ "$SHOW_RC" -ne 0 ] || ! [[ "$COMMIT_EPOCH" =~ ^[0-9]+$ ]]; then
  record_check_failed_and_exit "failed to read committer timestamp for $CANDIDATE_SHA"
fi

NOW_EPOCH="${STARWOVEN_NOW_EPOCH:-$(date +%s)}"
COMMIT_AGE=$(( NOW_EPOCH - COMMIT_EPOCH ))
if [ "$COMMIT_AGE" -lt "$FRESH_WINDOW_SECONDS" ]; then
  STATE_LAST_CHECK_AT="$NOW_UTC"
  STATE_REMOTE_SHA="$CANDIDATE_SHA"
  STATE_PENDING_SHA="$CANDIDATE_SHA"
  STATE_RESULT="skipped_fresh"
  state_write
  exit 0
fi

# 已滿 60 秒：確認內容 repo 在乾淨 main 且可 fast-forward，再 merge 精確 candidate
CONTENT_BRANCH="$(git -C "$CONTENT_DIR" rev-parse --abbrev-ref HEAD 2>/dev/null || true)"
if [ "$CONTENT_BRANCH" != "main" ]; then
  record_failure_and_exit "$CANDIDATE_SHA" "content repo is on branch '$CONTENT_BRANCH', expected 'main'"
fi

CONTENT_DIRTY=""
STATUS_RC=0
CONTENT_DIRTY="$(git -C "$CONTENT_DIR" status --porcelain)" || STATUS_RC=$?
if [ "$STATUS_RC" -ne 0 ] || [ -n "$CONTENT_DIRTY" ]; then
  record_failure_and_exit "$CANDIDATE_SHA" "content repo status check failed or has uncommitted changes; aborting without modifying working tree"
fi

if ! git -C "$CONTENT_DIR" merge-base --is-ancestor HEAD "$CANDIDATE_SHA"; then
  record_failure_and_exit "$CANDIDATE_SHA" "content repo cannot fast-forward HEAD to $CANDIDATE_SHA"
fi

if ! git -C "$CONTENT_DIR" merge --ff-only "$CANDIDATE_SHA"; then
  record_failure_and_exit "$CANDIDATE_SHA" "git merge --ff-only $CANDIDATE_SHA failed"
fi

# 6. 不拉 website、不跑 npm ci；共用內容檢查、build、產物檢查，成功後以無參數 sudo 上架靜態站
if [ -L "$WEBSITE_DIR" ] || [ ! -d "$WEBSITE_DIR" ]; then
  record_failure_and_exit "$CANDIDATE_SHA" "website directory missing or is a symlink: $WEBSITE_DIR"
fi

deploy_log "content-deploy: building candidate=$CANDIDATE_SHA"

# 建置開始前先預寫 attempted_sha 與 result=failed（並清 pending、依同 SHA 規則保留首次 failure_since）：
# 若建置途中因 cgroup MemoryMax 觸發 OOM（systemd 預設 OOMPolicy=stop）或訊號終止而走不到收尾，
# state 仍已標記該 SHA 失敗，避免 5 分鐘後重複觸發同版本 OOM；建置與上架全部成功後再改寫為 success。
BUILD_START_UTC="$(deploy_now_utc)"
STATE_LAST_CHECK_AT="$BUILD_START_UTC"
STATE_LAST_BUILD_AT="$BUILD_START_UTC"
STATE_REMOTE_SHA="$CANDIDATE_SHA"
STATE_PENDING_SHA=""
STATE_ATTEMPTED_SHA="$CANDIDATE_SHA"
STATE_RESULT="failed"
if [ "$PREV_RESULT" = "failed" ] && [ "$PREV_ATTEMPTED_SHA" = "$CANDIDATE_SHA" ] && [ -n "$PREV_FAILURE_SINCE" ]; then
  STATE_FAILURE_SINCE="$PREV_FAILURE_SINCE"
else
  STATE_FAILURE_SINCE="$BUILD_START_UTC"
fi
state_write

if ! build_and_verify "$WEBSITE_DIR" "$CONTENT_DIR"; then
  record_failure_and_exit "$CANDIDATE_SHA" "build_and_verify failed for $CANDIDATE_SHA"
fi

if ! sudo -n "$PUBLISH_STATIC_BIN"; then
  record_failure_and_exit "$CANDIDATE_SHA" "publish-static failed for $CANDIDATE_SHA"
fi

FINISH_UTC="$(deploy_now_utc)"
STATE_LAST_CHECK_AT="$FINISH_UTC"
STATE_LAST_BUILD_AT="$FINISH_UTC"
STATE_LAST_BUILD_SECONDS="$DEPLOY_BUILD_SECONDS"
STATE_REMOTE_SHA="$CANDIDATE_SHA"
STATE_PENDING_SHA=""
STATE_ATTEMPTED_SHA="$CANDIDATE_SHA"
STATE_LAST_SUCCESS_SHA="$CANDIDATE_SHA"
STATE_RESULT="success"
STATE_FAILURE_SINCE=""
STATE_PEAK_RSS_KIB="$DEPLOY_PEAK_RSS_KIB"
STATE_ARTICLE_COUNT="$DEPLOY_ARTICLE_COUNT"
state_write

deploy_log "content-deploy: succeeded candidate=$CANDIDATE_SHA build_seconds=$DEPLOY_BUILD_SECONDS peak_rss_kib=$DEPLOY_PEAK_RSS_KIB article_count=$DEPLOY_ARTICLE_COUNT"
