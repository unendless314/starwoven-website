#!/usr/bin/env bash
# ==========================================
# 星靈織語 Starwoven — 建置帳號共用函式庫（CMS 第 3 步）
# 僅供建置帳號（starwoven-build）腳本 source；root 固定上架副本嚴禁 source 本檔。
# ==========================================

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
  printf 'ERROR: %s is a library and must be sourced, not executed directly\n' "$0" >&2
  exit 2
fi

DEPLOY_COMMON_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WEBSITE_DIR="${STARWOVEN_WEBSITE_DIR:-$(cd "$DEPLOY_COMMON_DIR/.." && pwd)}"
CONTENT_DIR="${STARWOVEN_CONTENT_DIR:-$(dirname "$WEBSITE_DIR")/starwoven-content}"
DEPLOY_APP_STAGING_DIR="${STARWOVEN_APP_STAGING_DIR:-$WEBSITE_DIR/.deploy-app}"
DEPLOY_STATE_DIR="${STARWOVEN_STATE_DIR:-/var/lib/starwoven-content-deploy}"
DEPLOY_STATE_FILE="${STARWOVEN_STATE_FILE:-$DEPLOY_STATE_DIR/state}"
DEPLOY_LOCK_FILE="${STARWOVEN_LOCK_FILE:-/var/lib/starwoven-deploy/deploy.lock}"
GNU_TIME_BIN="${STARWOVEN_TIME_BIN:-/usr/bin/time}"

DEPLOY_ARTICLE_COUNT=""
DEPLOY_BUILD_SECONDS=""
DEPLOY_PEAK_RSS_KIB=""

deploy_now_utc() {
  date -u '+%Y-%m-%dT%H:%M:%SZ'
}

deploy_log() {
  printf '[%s] %s\n' "$(deploy_now_utc)" "$*"
}

deploy_die() {
  printf '[%s] ERROR: %s\n' "$(deploy_now_utc)" "$*" >&2
  exit 1
}

ensure_build_node_options() {
  if [[ "${NODE_OPTIONS:-}" != *--max-old-space-size=* ]]; then
    export NODE_OPTIONS="${NODE_OPTIONS:+${NODE_OPTIONS} }--max-old-space-size=2048"
  else
    export NODE_OPTIONS
  fi
}

# 只計算 <content_dir>/blog/**/*.md（根目錄 README.md 不得計入）
count_blog_articles() {
  local content_dir="${1:-$CONTENT_DIR}"
  local blog_dir="$content_dir/blog"
  if [ -L "$content_dir" ] || [ ! -d "$content_dir" ] || [ -L "$blog_dir" ] || [ ! -d "$blog_dir" ]; then
    printf '0\n'
    return 1
  fi
  local count
  count="$(find "$blog_dir" -type f -name '*.md' -print0 | tr -dc '\0' | wc -c | tr -d '[:space:]')"
  printf '%s\n' "${count:-0}"
}

check_content_repo() {
  local content_dir="${1:-$CONTENT_DIR}"
  local blog_dir="$content_dir/blog"

  if [ -L "$content_dir" ] || [ ! -d "$content_dir" ]; then
    printf 'ERROR: content directory missing or is a symlink: %s\n' "$content_dir" >&2
    return 1
  fi
  if [ -L "$blog_dir" ] || [ ! -d "$blog_dir" ]; then
    printf 'ERROR: blog directory missing or is a symlink: %s\n' "$blog_dir" >&2
    return 1
  fi

  local symlinks
  symlinks="$(find "$content_dir" -path "$content_dir/.git" -prune -o -type l -print)"
  if [ -n "$symlinks" ]; then
    printf 'ERROR: symlinks are not allowed in content repo:\n%s\n' "$symlinks" >&2
    return 1
  fi

  local article_count
  article_count="$(count_blog_articles "$content_dir")" || return 1
  if [ "${article_count:-0}" -le 0 ]; then
    printf 'ERROR: content repo has 0 blog/**/*.md articles (root README.md is excluded)\n' >&2
    return 1
  fi

  DEPLOY_ARTICLE_COUNT="$article_count"
  return 0
}

check_build_output() {
  local website_dir="${1:-$WEBSITE_DIR}"
  local dist_dir="$website_dir/dist"
  local client_dir="$dist_dir/client"
  local server_dir="$dist_dir/server"

  local dir
  for dir in "$dist_dir" "$client_dir" "$server_dir"; do
    if [ -L "$dir" ] || [ ! -d "$dir" ]; then
      printf 'ERROR: required build directory missing or is a symlink: %s\n' "$dir" >&2
      return 1
    fi
  done

  local req_file
  for req_file in "$client_dir/index.html" "$client_dir/404.html" "$server_dir/entry.mjs"; do
    if [ -L "$req_file" ] || [ ! -f "$req_file" ]; then
      printf 'ERROR: required build file missing or is a symlink: %s\n' "$req_file" >&2
      return 1
    fi
  done

  local client_symlinks
  client_symlinks="$(find "$client_dir" -type l -print)"
  if [ -n "$client_symlinks" ]; then
    printf 'ERROR: symlinks are not allowed in dist/client:\n%s\n' "$client_symlinks" >&2
    return 1
  fi

  return 0
}

run_site_build() {
  local website_dir="${1:-$WEBSITE_DIR}"
  ensure_build_node_options

  DEPLOY_BUILD_SECONDS=""
  DEPLOY_PEAK_RSS_KIB="unknown"

  local start_epoch end_epoch build_rc=0
  start_epoch="$(date +%s)"

  local use_gnu_time=0
  if [ -x "$GNU_TIME_BIN" ] && "$GNU_TIME_BIN" --version 2>&1 | grep -qi 'GNU'; then
    use_gnu_time=1
  fi

  if [ "$use_gnu_time" -eq 1 ]; then
    local time_tmp
    time_tmp="$(mktemp)"
    if [ -n "${STARWOVEN_CONTENT_DIR:-}" ]; then
      (cd "$website_dir" && LC_MESSAGES=C CONTENT_DIR="$CONTENT_DIR" "$GNU_TIME_BIN" -v -o "$time_tmp" npm run build) || build_rc=$?
    else
      (cd "$website_dir" && LC_MESSAGES=C "$GNU_TIME_BIN" -v -o "$time_tmp" npm run build) || build_rc=$?
    fi
    if [ -f "$time_tmp" ]; then
      local parsed_rss
      parsed_rss="$(awk -F': *' '/Maximum resident set size/ { print $2; exit }' "$time_tmp" | tr -d '[:space:]')"
      if [[ "$parsed_rss" =~ ^[0-9]+$ ]]; then
        DEPLOY_PEAK_RSS_KIB="$parsed_rss"
      fi
      rm -f "$time_tmp"
    fi
  else
    if [ -n "${STARWOVEN_CONTENT_DIR:-}" ]; then
      (cd "$website_dir" && CONTENT_DIR="$CONTENT_DIR" npm run build) || build_rc=$?
    else
      (cd "$website_dir" && npm run build) || build_rc=$?
    fi
  fi

  end_epoch="$(date +%s)"
  DEPLOY_BUILD_SECONDS=$(( end_epoch - start_epoch ))

  deploy_log "build finished: exit=$build_rc build_seconds=$DEPLOY_BUILD_SECONDS peak_rss_kib=$DEPLOY_PEAK_RSS_KIB article_count=${DEPLOY_ARTICLE_COUNT:-unknown}"
  return "$build_rc"
}

build_and_verify() {
  local website_dir="${1:-$WEBSITE_DIR}"
  local content_dir="${2:-$CONTENT_DIR}"

  check_content_repo "$content_dir" || return 1
  run_site_build "$website_dir" || return 1
  check_build_output "$website_dir" || return 1
  return 0
}

state_init_defaults() {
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
}

state_read() {
  local state_file="${1:-$DEPLOY_STATE_FILE}"
  state_init_defaults

  if [ ! -f "$state_file" ]; then
    return 0
  fi

  local line token key val
  IFS= read -r line < "$state_file" || true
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

_state_sanitize() {
  printf '%s' "$1" | tr -d '[:space:]'
}

_state_write_unlocked() {
  local state_file="${1:-$DEPLOY_STATE_FILE}"
  local state_dir
  state_dir="$(dirname "$state_file")"
  if [ ! -d "$state_dir" ]; then
    printf 'ERROR: state directory does not exist: %s\n' "$state_dir" >&2
    return 1
  fi

  local tmp_file
  tmp_file="$(mktemp "$state_dir/.state.tmp.XXXXXX")"
  printf 'last_check_at=%s last_build_at=%s last_build_seconds=%s remote_sha=%s pending_sha=%s attempted_sha=%s last_success_sha=%s result=%s failure_since=%s peak_rss_kib=%s article_count=%s\n' \
    "$(_state_sanitize "$STATE_LAST_CHECK_AT")" \
    "$(_state_sanitize "$STATE_LAST_BUILD_AT")" \
    "$(_state_sanitize "$STATE_LAST_BUILD_SECONDS")" \
    "$(_state_sanitize "$STATE_REMOTE_SHA")" \
    "$(_state_sanitize "$STATE_PENDING_SHA")" \
    "$(_state_sanitize "$STATE_ATTEMPTED_SHA")" \
    "$(_state_sanitize "$STATE_LAST_SUCCESS_SHA")" \
    "$(_state_sanitize "$STATE_RESULT")" \
    "$(_state_sanitize "$STATE_FAILURE_SINCE")" \
    "$(_state_sanitize "$STATE_PEAK_RSS_KIB")" \
    "$(_state_sanitize "$STATE_ARTICLE_COUNT")" \
    > "$tmp_file"

  chmod 0640 "$tmp_file" 2>/dev/null || true
  mv -f "$tmp_file" "$state_file"
}

state_write() {
  local state_file="${1:-$DEPLOY_STATE_FILE}"
  local state_dir
  state_dir="$(dirname "$state_file")"
  if [ ! -d "$state_dir" ]; then
    printf 'ERROR: state directory does not exist: %s\n' "$state_dir" >&2
    return 1
  fi

  (
    umask 027
    exec 8>"$state_dir/.state.lock"
    flock -x 8
    _state_write_unlocked "$state_file"
  )
}
