#!/usr/bin/env bash
# ==========================================
# 星靈織語 Starwoven — 內容部署狀態機暫存測試（CMS 第 3 步 S1-T3）
# 只在 OS 暫存目錄建立 fake repo 與 fake git／npm／sudo／flock；
# 不讀寫正式內容 repo、不發布線上目錄、不模擬 root publisher 或完整程式部署。
# 執行：bash scripts/test-deploy.sh
# ==========================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONTENT_DEPLOY_SCRIPT="$SCRIPT_DIR/content-deploy.sh"

if [ ! -f "$CONTENT_DEPLOY_SCRIPT" ]; then
  printf 'ERROR: missing %s\n' "$CONTENT_DEPLOY_SCRIPT" >&2
  exit 1
fi

REAL_GIT="$(command -v git)"
HAS_REAL_FLOCK=0
if command -v flock >/dev/null 2>&1; then
  HAS_REAL_FLOCK=1
fi

TMP_ROOT="$(mktemp -d)"
trap 'rm -rf "$TMP_ROOT"' EXIT

PASS_COUNT=0
FAIL_COUNT=0

fail_test() {
  local msg="$1"
  printf '  ASSERTION FAILED: %s\n' "$msg" >&2
  exit 1
}

assert_eq() {
  local actual="$1" expected="$2" label="$3"
  if [ "$actual" != "$expected" ]; then
    fail_test "$label: expected='$expected' actual='$actual'"
  fi
}

assert_ne() {
  local actual="$1" unexpected="$2" label="$3"
  if [ "$actual" = "$unexpected" ]; then
    fail_test "$label: expected != '$unexpected' but got same value"
  fi
}

assert_nonempty() {
  local actual="$1" label="$2"
  if [ -z "$actual" ]; then
    fail_test "$label: expected non-empty value"
  fi
}

assert_contains() {
  local file="$1" pattern="$2" label="$3"
  if ! grep -Fq -- "$pattern" "$file"; then
    fail_test "$label: pattern '$pattern' not found in $file"
  fi
}

assert_not_contains() {
  local file="$1" pattern="$2" label="$3"
  if grep -Fq -- "$pattern" "$file"; then
    fail_test "$label: unexpected pattern '$pattern' found in $file"
  fi
}

assert_file_empty() {
  local file="$1" label="$2"
  if [ -s "$file" ]; then
    fail_test "$label: expected empty file $file, got: $(cat "$file")"
  fi
}

read_state_field() {
  local state_file="$1" target_key="$2"
  local line token key val
  if [ ! -f "$state_file" ]; then
    printf ''
    return 0
  fi
  IFS= read -r line < "$state_file" || true
  for token in $line; do
    key="${token%%=*}"
    val="${token#*=}"
    if [ "$key" = "$target_key" ]; then
      printf '%s' "$val"
      return 0
    fi
  done
  printf ''
}

write_raw_state() {
  local state_file="$1"
  local last_check_at="$2" last_build_at="$3" last_build_seconds="$4"
  local remote_sha="$5" pending_sha="$6" attempted_sha="$7"
  local last_success_sha="$8" result="$9" failure_since="${10}"
  local peak_rss_kib="${11}" article_count="${12}"
  printf 'last_check_at=%s last_build_at=%s last_build_seconds=%s remote_sha=%s pending_sha=%s attempted_sha=%s last_success_sha=%s result=%s failure_since=%s peak_rss_kib=%s article_count=%s\n' \
    "$last_check_at" "$last_build_at" "$last_build_seconds" \
    "$remote_sha" "$pending_sha" "$attempted_sha" \
    "$last_success_sha" "$result" "$failure_since" \
    "$peak_rss_kib" "$article_count" > "$state_file"
}

# 建立獨立測試沙盒（含 bare remote、content clone、editor clone、website repo、fake bin）
setup_sandbox() {
  local name="$1"
  ENV_DIR="$TMP_ROOT/$name"
  mkdir -p "$ENV_DIR/bin" "$ENV_DIR/state" "$ENV_DIR/logs"
  : > "$ENV_DIR/deploy.lock"

  FAKE_GIT_LOG="$ENV_DIR/logs/git.log"
  FAKE_NPM_LOG="$ENV_DIR/logs/npm.log"
  FAKE_SUDO_LOG="$ENV_DIR/logs/sudo.log"
  reset_logs

  # Fake git wrapper：記錄所有呼叫，必要時攔截 ls-remote，其餘委派給真實 git
  cat > "$ENV_DIR/bin/git" <<EOF
#!/usr/bin/env bash
printf '%s\n' "\$*" >> "\$FAKE_GIT_LOG"
for arg in "\$@"; do
  if [ "\$arg" = "ls-remote" ]; then
    if [ -n "\${FAKE_LS_REMOTE_EXIT:-}" ]; then
      printf 'fake ls-remote failure (exit=%s)\n' "\$FAKE_LS_REMOTE_EXIT" >&2
      exit "\$FAKE_LS_REMOTE_EXIT"
    fi
    if [ -n "\${FAKE_LS_REMOTE_OVERRIDE_SHA:-}" ]; then
      printf '%s\trefs/heads/main\n' "\$FAKE_LS_REMOTE_OVERRIDE_SHA"
      exit 0
    fi
    break
  fi
done
exec "$REAL_GIT" "\$@"
EOF
  chmod +x "$ENV_DIR/bin/git"

  # Fake npm wrapper：禁止 npm ci；支援 FAKE_KILL_PID_FILE 模擬 cgroup OOM/SIGKILL；run build 依 FAKE_NPM_RC 決定成敗
  cat > "$ENV_DIR/bin/npm" <<'EOF'
#!/usr/bin/env bash
printf '%s | CONTENT_DIR=%s\n' "$*" "${CONTENT_DIR:-}" >> "$FAKE_NPM_LOG"
if [ "${1:-}" = "ci" ]; then
  printf 'ERROR: npm ci must not be called by content-deploy\n' >&2
  exit 98
fi
if [ -n "${FAKE_KILL_PID_FILE:-}" ] && [ -f "$FAKE_KILL_PID_FILE" ]; then
  target_pid="$(cat "$FAKE_KILL_PID_FILE")"
  printf 'fake OOM/SIGKILL killing deploy pid=%s\n' "$target_pid" >&2
  kill -KILL "$target_pid" 2>/dev/null || true
  exit 137
fi
if [ "${FAKE_NPM_RC:-0}" -ne 0 ]; then
  printf 'fake astro build failed\n' >&2
  exit "$FAKE_NPM_RC"
fi
mkdir -p dist/client dist/server
printf '<!doctype html><title>ok</title>\n' > dist/client/index.html
printf '<!doctype html><title>404</title>\n' > dist/client/404.html
printf 'export const handler = () => {};\n' > dist/server/entry.mjs
EOF
  chmod +x "$ENV_DIR/bin/npm"

  # Fake sudo wrapper：嚴格驗證 sudo -n /usr/local/sbin/starwoven-publish-static（無額外參數）
  cat > "$ENV_DIR/bin/sudo" <<'EOF'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$FAKE_SUDO_LOG"
if [ "$#" -ne 2 ] || [ "$1" != "-n" ] || [ "$2" != "/usr/local/sbin/starwoven-publish-static" ]; then
  printf 'ERROR: unexpected sudo invocation: %s\n' "$*" >&2
  exit 99
fi
if [ "${FAKE_SUDO_RC:-0}" -ne 0 ]; then
  printf 'fake publish-static failed\n' >&2
  exit "$FAKE_SUDO_RC"
fi
EOF
  chmod +x "$ENV_DIR/bin/sudo"

  # Windows Git Bash 無 flock 時安裝 fake flock；Linux 有真實 flock 時由真實 flock 執行
  if [ "$HAS_REAL_FLOCK" -eq 0 ]; then
    cat > "$ENV_DIR/bin/flock" <<'EOF'
#!/usr/bin/env bash
if [ "${1:-}" = "-n" ] && [ "${FAKE_LOCK_BUSY:-0}" -eq 1 ]; then
  exit 1
fi
exit 0
EOF
    chmod +x "$ENV_DIR/bin/flock"
  fi

  # 初始化內容 bare remote、local content clone、editor clone
  "$REAL_GIT" init --bare -b main "$ENV_DIR/remote.git" >/dev/null 2>&1
  "$REAL_GIT" clone "$ENV_DIR/remote.git" "$ENV_DIR/content" >/dev/null 2>&1
  "$REAL_GIT" -C "$ENV_DIR/content" config core.autocrlf false
  "$REAL_GIT" -C "$ENV_DIR/content" config user.name "Test"
  "$REAL_GIT" -C "$ENV_DIR/content" config user.email "test@example.com"
  mkdir -p "$ENV_DIR/content/blog"
  printf '# Post 1\n' > "$ENV_DIR/content/blog/post-1.md"
  "$REAL_GIT" -C "$ENV_DIR/content" add .
  GIT_COMMITTER_DATE="2026-12-01T00:00:00Z" "$REAL_GIT" -C "$ENV_DIR/content" commit -m "init post 1" >/dev/null
  "$REAL_GIT" -C "$ENV_DIR/content" push -u origin main >/dev/null 2>&1
  INIT_SHA="$("$REAL_GIT" -C "$ENV_DIR/content" rev-parse HEAD)"

  "$REAL_GIT" clone "$ENV_DIR/remote.git" "$ENV_DIR/editor" >/dev/null 2>&1
  "$REAL_GIT" -C "$ENV_DIR/editor" config core.autocrlf false
  "$REAL_GIT" -C "$ENV_DIR/editor" config user.name "Editor"
  "$REAL_GIT" -C "$ENV_DIR/editor" config user.email "editor@example.com"

  # 初始化獨立 website repo（遠端領先 1 個 commit，驗證內容部署絕不拉取 website）
  "$REAL_GIT" init --bare -b main "$ENV_DIR/website-remote.git" >/dev/null 2>&1
  "$REAL_GIT" clone "$ENV_DIR/website-remote.git" "$ENV_DIR/website" >/dev/null 2>&1
  "$REAL_GIT" -C "$ENV_DIR/website" config core.autocrlf false
  "$REAL_GIT" -C "$ENV_DIR/website" config user.name "Dev"
  "$REAL_GIT" -C "$ENV_DIR/website" config user.email "dev@example.com"
  printf '{"name":"fake-website"}\n' > "$ENV_DIR/website/package.json"
  "$REAL_GIT" -C "$ENV_DIR/website" add .
  "$REAL_GIT" -C "$ENV_DIR/website" commit -m "website v1" >/dev/null
  "$REAL_GIT" -C "$ENV_DIR/website" push -u origin main >/dev/null 2>&1
  WEBSITE_INIT_SHA="$("$REAL_GIT" -C "$ENV_DIR/website" rev-parse HEAD)"

  "$REAL_GIT" clone "$ENV_DIR/website-remote.git" "$ENV_DIR/website-dev" >/dev/null 2>&1
  "$REAL_GIT" -C "$ENV_DIR/website-dev" config core.autocrlf false
  "$REAL_GIT" -C "$ENV_DIR/website-dev" config user.name "Dev"
  "$REAL_GIT" -C "$ENV_DIR/website-dev" config user.email "dev@example.com"
  printf 'unpulled change\n' > "$ENV_DIR/website-dev/next.txt"
  "$REAL_GIT" -C "$ENV_DIR/website-dev" add .
  "$REAL_GIT" -C "$ENV_DIR/website-dev" commit -m "website v2 unpulled" >/dev/null
  "$REAL_GIT" -C "$ENV_DIR/website-dev" push origin main >/dev/null 2>&1

  STATE_FILE="$ENV_DIR/state/state"
  LOCK_FILE="$ENV_DIR/deploy.lock"
}

reset_logs() {
  : > "$FAKE_GIT_LOG"
  : > "$FAKE_NPM_LOG"
  : > "$FAKE_SUDO_LOG"
}

push_content_commit() {
  local commit_date="$1" msg="$2" rel_path="$3" body="$4"
  mkdir -p "$ENV_DIR/editor/$(dirname "$rel_path")"
  printf '%s\n' "$body" > "$ENV_DIR/editor/$rel_path"
  "$REAL_GIT" -C "$ENV_DIR/editor" add -A
  GIT_COMMITTER_DATE="$commit_date" "$REAL_GIT" -C "$ENV_DIR/editor" commit -m "$msg" >/dev/null
  "$REAL_GIT" -C "$ENV_DIR/editor" push origin main >/dev/null 2>&1
  "$REAL_GIT" -C "$ENV_DIR/editor" rev-parse HEAD
}

run_deploy() {
  local now_epoch="$1"
  shift || true
  RUN_OUT=""
  RUN_RC=0
  RUN_OUT="$(
    env \
      PATH="$ENV_DIR/bin:$PATH" \
      STARWOVEN_WEBSITE_DIR="$ENV_DIR/website" \
      STARWOVEN_CONTENT_DIR="$ENV_DIR/content" \
      STARWOVEN_STATE_DIR="$ENV_DIR/state" \
      STARWOVEN_STATE_FILE="$STATE_FILE" \
      STARWOVEN_LOCK_FILE="$LOCK_FILE" \
      STARWOVEN_TIME_BIN="/nonexistent/gnu-time" \
      STARWOVEN_NOW_EPOCH="$now_epoch" \
      FAKE_GIT_LOG="$FAKE_GIT_LOG" \
      FAKE_NPM_LOG="$FAKE_NPM_LOG" \
      FAKE_SUDO_LOG="$FAKE_SUDO_LOG" \
      "$@" \
      bash "$CONTENT_DEPLOY_SCRIPT" 2>&1
  )" || RUN_RC=$?
}

run_case() {
  local name="$1"
  local rc=0
  # 不把測試函式放在 if / || 條件中，避免 Bash 抑制 errexit；
  # 獨立子 shell 啟用 set -euo pipefail，且 fail_test 以 exit 1 立即中止當案。
  set +e
  (
    set -euo pipefail
    "$name"
  )
  rc=$?
  set -e
  if [ "$rc" -eq 0 ]; then
    printf 'PASS: %s\n' "$name"
    PASS_COUNT=$(( PASS_COUNT + 1 ))
  else
    printf 'FAIL: %s (exit=%d)\n' "$name" "$rc" >&2
    FAIL_COUNT=$(( FAIL_COUNT + 1 ))
  fi
}

# ==========================================
# 測試案例
# ==========================================

# 1. 空 last_success_sha 必建置；且不拉 website、不跑 npm ci、CONTENT_DIR 正確傳遞
test_01_empty_last_success_must_build() {
  setup_sandbox "case01"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "" "" "" "" "" "" "no_change" "" "" ""

  local t_now
  t_now="$(date -u -d '2026-12-01T00:05:00Z' +%s)"
  run_deploy "$t_now"

  assert_eq "$RUN_RC" "0" "exit code"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "success" "result"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$INIT_SHA" "last_success_sha"
  assert_eq "$(read_state_field "$STATE_FILE" attempted_sha)" "$INIT_SHA" "attempted_sha"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "pending_sha cleared"
  assert_eq "$(read_state_field "$STATE_FILE" failure_since)" "" "failure_since cleared"
  assert_eq "$(read_state_field "$STATE_FILE" article_count)" "1" "article_count"
  assert_contains "$FAKE_NPM_LOG" "run build | CONTENT_DIR=$ENV_DIR/content" "npm run build with CONTENT_DIR"
  assert_not_contains "$FAKE_NPM_LOG" "ci |" "must not run npm ci"
  assert_contains "$FAKE_SUDO_LOG" "-n /usr/local/sbin/starwoven-publish-static" "sudo publish-static called"
  assert_not_contains "$FAKE_GIT_LOG" "$ENV_DIR/website" "must not run git on website"
  assert_eq "$("$REAL_GIT" -C "$ENV_DIR/website" rev-parse HEAD)" "$WEBSITE_INIT_SHA" "website HEAD unchanged"
}

# 2. 無更新（observed == 非空 last_success_sha）：no_change、清過期 pending、無自訂 log、不 fetch/build/publish
test_02_no_change_silent_clears_stale_pending() {
  setup_sandbox "case02"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "deadbeef1234" "$INIT_SHA" "$INIT_SHA" "success" "" "1234" "1"

  local t_now
  t_now="$(date -u -d '2026-12-01T00:10:00Z' +%s)"
  run_deploy "$t_now"

  assert_eq "$RUN_RC" "0" "exit code"
  assert_eq "${#RUN_OUT}" "0" "no custom stdout/stderr on no_change"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "no_change" "result"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "stale pending cleared"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$INIT_SHA" "last_success_sha preserved"
  assert_ne "$(read_state_field "$STATE_FILE" last_check_at)" "2026-12-01T00:00:00Z" "last_check_at updated"
  assert_not_contains "$FAKE_GIT_LOG" "fetch" "no fetch on no_change"
  assert_not_contains "$FAKE_GIT_LOG" "merge" "no merge on no_change"
  assert_file_empty "$FAKE_NPM_LOG" "no npm on no_change"
  assert_file_empty "$FAKE_SUDO_LOG" "no sudo on no_change"
}

# 3. fresh commit（未滿 60 秒）→ skipped_fresh、寫 pending_sha、不 merge/build/publish
test_03_fresh_commit_skipped_as_pending() {
  setup_sandbox "case03"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "" "$INIT_SHA" "$INIT_SHA" "success" "" "1234" "1"

  local sha2 t_fresh
  sha2="$(push_content_commit "2026-12-01T00:10:00Z" "post 2" "blog/post-2.md" "# Post 2")"
  t_fresh="$(date -u -d '2026-12-01T00:10:30Z' +%s)"
  run_deploy "$t_fresh"

  assert_eq "$RUN_RC" "0" "exit code"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "skipped_fresh" "result"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "$sha2" "pending_sha set"
  assert_eq "$(read_state_field "$STATE_FILE" remote_sha)" "$sha2" "remote_sha updated"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$INIT_SHA" "last_success_sha unchanged"
  assert_contains "$FAKE_GIT_LOG" "fetch origin refs/heads/main" "fetched candidate"
  assert_not_contains "$FAKE_GIT_LOG" "merge" "must not merge fresh commit"
  assert_eq "$("$REAL_GIT" -C "$ENV_DIR/content" rev-parse HEAD)" "$INIT_SHA" "content HEAD unchanged"
  assert_file_empty "$FAKE_NPM_LOG" "no npm on fresh skip"
  assert_file_empty "$FAKE_SUDO_LOG" "no sudo on fresh skip"
}

# 4. 下一輪 pending 滿 60 秒：不重新 fetch、不重用舊 FETCH_HEAD，merge 精確 pending SHA
test_04_pending_mature_no_refetch_ignores_stale_fetch_head() {
  setup_sandbox "case04"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "" "$INIT_SHA" "$INIT_SHA" "success" "" "1234" "1"

  local sha2 t_fresh t_mature
  sha2="$(push_content_commit "2026-12-01T00:10:00Z" "post 2" "blog/post-2.md" "# Post 2")"
  t_fresh="$(date -u -d '2026-12-01T00:10:30Z' +%s)"
  run_deploy "$t_fresh"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "$sha2" "round 1 pending_sha"

  # 蓄意污染 FETCH_HEAD 為舊 INIT_SHA，驗證下一輪不讀舊 FETCH_HEAD
  printf '%s\t\tbranch '\''main'\'' of %s/remote.git\n' "$INIT_SHA" "$ENV_DIR" > "$ENV_DIR/content/.git/FETCH_HEAD"
  reset_logs

  t_mature="$(date -u -d '2026-12-01T00:11:05Z' +%s)"
  run_deploy "$t_mature"

  assert_eq "$RUN_RC" "0" "exit code"
  assert_not_contains "$FAKE_GIT_LOG" "fetch" "must not re-fetch existing pending object"
  assert_contains "$FAKE_GIT_LOG" "merge --ff-only $sha2" "must merge exact pending SHA"
  assert_not_contains "$FAKE_GIT_LOG" "FETCH_HEAD" "must not touch FETCH_HEAD"
  assert_eq "$("$REAL_GIT" -C "$ENV_DIR/content" rev-parse HEAD)" "$sha2" "content HEAD merged to sha2"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "success" "result"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$sha2" "last_success_sha"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "pending_sha cleared"
  assert_eq "$(read_state_field "$STATE_FILE" article_count)" "2" "article_count"
  assert_contains "$FAKE_SUDO_LOG" "-n /usr/local/sbin/starwoven-publish-static" "publish-static called"
}

# 5. fetch 後出現新 tip：改以新 tip 判斷 committer 時間、取代舊 pending、不 merge observed 舊值
test_05_fetch_advances_to_new_tip_rechecks_freshness() {
  setup_sandbox "case05"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "oldpending123" "$INIT_SHA" "$INIT_SHA" "success" "" "1234" "1"

  local sha_old sha_new t_now
  sha_old="$(push_content_commit "2026-12-01T00:10:00Z" "post old" "blog/post-old.md" "# Old")"
  sha_new="$(push_content_commit "2026-12-01T00:11:40Z" "post new" "blog/post-new.md" "# New")"
  # 在 00:12:00 時：sha_old 已滿 120 秒，但 fetch 取到的 sha_new 只過 20 秒（未滿 60 秒）
  t_now="$(date -u -d '2026-12-01T00:12:00Z' +%s)"

  run_deploy "$t_now" FAKE_LS_REMOTE_OVERRIDE_SHA="$sha_old"

  assert_eq "$RUN_RC" "0" "exit code"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "skipped_fresh" "new tip must be skipped_fresh"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "$sha_new" "pending replaced with new tip"
  assert_eq "$(read_state_field "$STATE_FILE" remote_sha)" "$sha_new" "remote_sha updated to new tip"
  assert_not_contains "$FAKE_GIT_LOG" "merge" "must not merge old observed or fresh new tip"
  assert_eq "$("$REAL_GIT" -C "$ENV_DIR/content" rev-parse HEAD)" "$INIT_SHA" "content HEAD unchanged"
  assert_file_empty "$FAKE_NPM_LOG" "no build"
  assert_file_empty "$FAKE_SUDO_LOG" "no publish"
}

# 6. build 非零不上架、記 failed／attempted_sha、清 pending_sha、保留 last_success_sha
test_06_build_failure_no_publish_clears_pending() {
  setup_sandbox "case06"
  local sha_bad t_fresh t_mature
  sha_bad="$(push_content_commit "2026-12-01T00:10:00Z" "bad post" "blog/post-bad.md" "# Bad")"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "" "$INIT_SHA" "$INIT_SHA" "success" "" "1234" "1"

  # 先進 pending
  t_fresh="$(date -u -d '2026-12-01T00:10:20Z' +%s)"
  run_deploy "$t_fresh"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "$sha_bad" "seeded pending_sha"
  reset_logs

  # 滿 60 秒但 build 非零
  t_mature="$(date -u -d '2026-12-01T00:11:30Z' +%s)"
  run_deploy "$t_mature" FAKE_NPM_RC=1

  assert_eq "$RUN_RC" "1" "exit non-zero on build failure"
  assert_file_empty "$FAKE_SUDO_LOG" "must not publish on build failure"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "failed" "result=failed"
  assert_eq "$(read_state_field "$STATE_FILE" attempted_sha)" "$sha_bad" "attempted_sha set"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "pending_sha cleared on failure"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$INIT_SHA" "last_success_sha unchanged"
  assert_nonempty "$(read_state_field "$STATE_FILE" failure_since)" "failure_since recorded"
}

# 7. 同 SHA 失敗不重試（優先於 pending）、清同 SHA pending、保留首次 failure_since、無自訂 log
test_07_same_sha_failed_skip_preserves_failure_since() {
  setup_sandbox "case07"
  local sha_bad t_mature first_failure_since
  sha_bad="$(push_content_commit "2026-12-01T00:10:00Z" "bad post" "blog/post-bad.md" "# Bad")"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "" "$INIT_SHA" "$INIT_SHA" "success" "" "1234" "1"

  t_mature="$(date -u -d '2026-12-01T00:12:00Z' +%s)"
  run_deploy "$t_mature" FAKE_NPM_RC=1
  assert_eq "$RUN_RC" "1" "initial failure exit 1"
  first_failure_since="$(read_state_field "$STATE_FILE" failure_since)"
  assert_nonempty "$first_failure_since" "first failure_since"

  # 刻意再塞入同 SHA pending 與等待 1 秒，驗證先判失敗、清同 SHA pending 且保留首次 failure_since
  sleep 1
  write_raw_state "$STATE_FILE" "$first_failure_since" "$first_failure_since" "0" \
    "$sha_bad" "$sha_bad" "$sha_bad" "$INIT_SHA" "failed" "$first_failure_since" "unknown" "2"
  reset_logs

  run_deploy "$(( t_mature + 300 ))"

  assert_eq "$RUN_RC" "0" "skip exit 0"
  assert_eq "${#RUN_OUT}" "0" "silent on same-SHA failed skip"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "failed" "remains failed"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "same-SHA pending cleared"
  assert_eq "$(read_state_field "$STATE_FILE" failure_since)" "$first_failure_since" "first failure_since preserved"
  assert_ne "$(read_state_field "$STATE_FILE" last_check_at)" "$first_failure_since" "last_check_at advanced"
  assert_not_contains "$FAKE_GIT_LOG" "fetch" "no fetch on failed skip"
  assert_file_empty "$FAKE_NPM_LOG" "no build on failed skip"
  assert_file_empty "$FAKE_SUDO_LOG" "no publish on failed skip"
}

# 8. 新 SHA 重試成功：更新 last_success_sha、清空 failure_since
test_08_new_sha_retries_and_clears_failure_since() {
  setup_sandbox "case08"
  local sha_bad sha_fix t_mature
  sha_bad="$(push_content_commit "2026-12-01T00:10:00Z" "bad post" "blog/post-bad.md" "# Bad")"
  write_raw_state "$STATE_FILE" "2026-12-01T00:12:00Z" "2026-12-01T00:12:00Z" "1" \
    "$sha_bad" "" "$sha_bad" "$INIT_SHA" "failed" "2026-12-01T00:12:00Z" "unknown" "1"

  sha_fix="$(push_content_commit "2026-12-01T00:15:00Z" "fix post" "blog/post-fix.md" "# Fix")"
  t_mature="$(date -u -d '2026-12-01T00:17:00Z' +%s)"
  run_deploy "$t_mature"

  assert_eq "$RUN_RC" "0" "exit 0 on new SHA success"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "success" "result=success"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$sha_fix" "last_success_sha updated"
  assert_eq "$(read_state_field "$STATE_FILE" attempted_sha)" "$sha_fix" "attempted_sha updated"
  assert_eq "$(read_state_field "$STATE_FILE" failure_since)" "" "failure_since cleared"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "pending_sha empty"
  assert_contains "$FAKE_SUDO_LOG" "-n /usr/local/sbin/starwoven-publish-static" "publish-static called"
  assert_not_contains "$FAKE_NPM_LOG" "ci |" "must not run npm ci"
  assert_not_contains "$FAKE_GIT_LOG" "$ENV_DIR/website" "must not touch website git"
}

# 9. ls-remote exit 2：記 check_failed、保留 pending、不標 attempted
test_09_ls_remote_exit_2_check_failed() {
  setup_sandbox "case09"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "pendingkeep123" "$INIT_SHA" "$INIT_SHA" "skipped_fresh" "" "1234" "1"

  local t_now
  t_now="$(date -u -d '2026-12-01T00:05:00Z' +%s)"
  run_deploy "$t_now" FAKE_LS_REMOTE_EXIT=2

  assert_eq "$RUN_RC" "1" "exit 1 on ls-remote exit 2"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "check_failed" "result=check_failed"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "pendingkeep123" "pending_sha preserved"
  assert_eq "$(read_state_field "$STATE_FILE" attempted_sha)" "$INIT_SHA" "attempted_sha unchanged"
  assert_not_contains "$FAKE_GIT_LOG" "fetch" "no fetch"
  assert_file_empty "$FAKE_NPM_LOG" "no build"
  assert_file_empty "$FAKE_SUDO_LOG" "no publish"
}

# 10. ls-remote 網路錯誤（exit 128）：記 check_failed、保留 pending、不標 attempted
test_10_ls_remote_network_error_check_failed() {
  setup_sandbox "case10"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "pendingnet456" "$INIT_SHA" "$INIT_SHA" "skipped_fresh" "" "1234" "1"

  local t_now
  t_now="$(date -u -d '2026-12-01T00:05:00Z' +%s)"
  run_deploy "$t_now" FAKE_LS_REMOTE_EXIT=128

  assert_eq "$RUN_RC" "1" "exit 1 on network error"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "check_failed" "result=check_failed"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "pendingnet456" "pending_sha preserved"
  assert_eq "$(read_state_field "$STATE_FILE" attempted_sha)" "$INIT_SHA" "attempted_sha unchanged"
  assert_not_contains "$FAKE_GIT_LOG" "fetch" "no fetch"
  assert_file_empty "$FAKE_NPM_LOG" "no build"
  assert_file_empty "$FAKE_SUDO_LOG" "no publish"
}

# 11. lock busy：靜默更新 last_check_at 與 result=locked，保留既有欄位且不執行任何 git/npm/sudo
test_11_lock_busy_updates_locked_preserves_fields() {
  setup_sandbox "case11"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "" "failedsha999" "$INIT_SHA" "failed" "2026-12-01T00:01:00Z" "1234" "1"

  local t_now
  t_now="$(date -u -d '2026-12-01T00:05:00Z' +%s)"

  if [ "$HAS_REAL_FLOCK" -eq 1 ]; then
    local lock_ready="$ENV_DIR/lock.ready"
    (
      exec 9<>"$LOCK_FILE"
      flock -x 9
      : > "$lock_ready"
      sleep 5
    ) &
    local holder_pid=$!
    while [ ! -f "$lock_ready" ]; do sleep 0.05; done
    run_deploy "$t_now"
    kill "$holder_pid" 2>/dev/null || true
    wait "$holder_pid" 2>/dev/null || true
  else
    run_deploy "$t_now" FAKE_LOCK_BUSY=1
  fi

  assert_eq "$RUN_RC" "0" "exit 0 on lock busy"
  assert_eq "${#RUN_OUT}" "0" "silent on lock busy"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "locked" "result=locked"
  assert_ne "$(read_state_field "$STATE_FILE" last_check_at)" "2026-12-01T00:00:00Z" "last_check_at updated"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$INIT_SHA" "last_success_sha preserved"
  assert_eq "$(read_state_field "$STATE_FILE" attempted_sha)" "failedsha999" "attempted_sha preserved"
  assert_eq "$(read_state_field "$STATE_FILE" failure_since)" "2026-12-01T00:01:00Z" "failure_since preserved"
  assert_file_empty "$FAKE_GIT_LOG" "no git when locked"
  assert_file_empty "$FAKE_NPM_LOG" "no npm when locked"
  assert_file_empty "$FAKE_SUDO_LOG" "no sudo when locked"
}

# 12. 根目錄有 README.md 但 blog/**/*.md 為 0 仍失敗（不進 build／publish）
test_12_zero_blog_articles_with_root_readme_fails() {
  setup_sandbox "case12"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "" "$INIT_SHA" "$INIT_SHA" "success" "" "1234" "1"

  rm -f "$ENV_DIR/editor/blog/post-1.md"
  printf '# Repo README\n' > "$ENV_DIR/editor/README.md"
  "$REAL_GIT" -C "$ENV_DIR/editor" add -A
  GIT_COMMITTER_DATE="2026-12-01T00:10:00Z" "$REAL_GIT" -C "$ENV_DIR/editor" commit -m "remove blog posts keep readme" >/dev/null
  "$REAL_GIT" -C "$ENV_DIR/editor" push origin main >/dev/null 2>&1
  local sha_empty t_mature
  sha_empty="$("$REAL_GIT" -C "$ENV_DIR/editor" rev-parse HEAD)"

  t_mature="$(date -u -d '2026-12-01T00:12:00Z' +%s)"
  run_deploy "$t_mature"

  assert_eq "$RUN_RC" "1" "exit 1 when blog/**/*.md count is 0"
  assert_file_empty "$FAKE_NPM_LOG" "must fail before npm run build"
  assert_file_empty "$FAKE_SUDO_LOG" "must not publish"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "failed" "result=failed"
  assert_eq "$(read_state_field "$STATE_FILE" attempted_sha)" "$sha_empty" "attempted_sha set"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "pending_sha cleared"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$INIT_SHA" "last_success_sha unchanged"
}

# 13. 內容 repo 含 symlink 失敗（跨平台：Linux 原生 symlink、Git Bash 以 MSYS=winsymlinks:lnk 建立）
test_13_content_symlink_fails_before_build() {
  setup_sandbox "case13"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "" "$INIT_SHA" "$INIT_SHA" "success" "" "1234" "1"

  local sha_next t_mature
  sha_next="$(push_content_commit "2026-12-01T00:10:00Z" "normal post" "blog/post-2.md" "# Post 2")"

  # 在內容工作樹內放入 symlink 並加入 .git/info/exclude（保持工作樹乾淨，測試 check_content_repo 擋下）
  printf 'secret\n' > "$ENV_DIR/outside-secret.txt"
  printf 'bad-link\n' >> "$ENV_DIR/content/.git/info/exclude"
  MSYS=winsymlinks:lnk ln -s "$ENV_DIR/outside-secret.txt" "$ENV_DIR/content/bad-link"
  if [ ! -L "$ENV_DIR/content/bad-link" ]; then
    fail_test "unable to create test symlink in sandbox"
  fi

  t_mature="$(date -u -d '2026-12-01T00:12:00Z' +%s)"
  run_deploy "$t_mature"

  assert_eq "$RUN_RC" "1" "exit 1 on content symlink"
  assert_file_empty "$FAKE_NPM_LOG" "must fail before npm run build"
  assert_file_empty "$FAKE_SUDO_LOG" "must not publish"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "failed" "result=failed"
  assert_eq "$(read_state_field "$STATE_FILE" attempted_sha)" "$sha_next" "attempted_sha set"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "pending_sha cleared"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$INIT_SHA" "last_success_sha unchanged"
}

# 14. publish-static（sudo）失敗：記 failed／attempted_sha、不更新 last_success_sha、清 pending
test_14_publish_failure_marks_failed_keeps_last_success() {
  setup_sandbox "case14"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "" "$INIT_SHA" "$INIT_SHA" "success" "" "1234" "1"

  local sha_pub_fail t_mature
  sha_pub_fail="$(push_content_commit "2026-12-01T00:10:00Z" "pub fail post" "blog/post-pub.md" "# Pub")"
  t_mature="$(date -u -d '2026-12-01T00:12:00Z' +%s)"
  run_deploy "$t_mature" FAKE_SUDO_RC=1

  assert_eq "$RUN_RC" "1" "exit 1 on publish failure"
  assert_contains "$FAKE_SUDO_LOG" "-n /usr/local/sbin/starwoven-publish-static" "sudo attempted once"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "failed" "result=failed"
  assert_eq "$(read_state_field "$STATE_FILE" attempted_sha)" "$sha_pub_fail" "attempted_sha set"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$INIT_SHA" "last_success_sha unchanged"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "pending_sha cleared"
  assert_nonempty "$(read_state_field "$STATE_FILE" failure_since)" "failure_since recorded"
}

# 15. 建置中途遭 SIGKILL（模擬 cgroup OOM / systemd OOMPolicy=stop）：state 已記 failed，下一輪同 SHA 不重建
test_15_oom_or_signal_kill_mid_build_prevents_retry() {
  setup_sandbox "case15"
  local sha_oom t_mature pid_file first_failure_since
  sha_oom="$(push_content_commit "2026-12-01T00:10:00Z" "oom post" "blog/post-oom.md" "# OOM")"
  write_raw_state "$STATE_FILE" "2026-12-01T00:00:00Z" "2026-12-01T00:00:00Z" "3" \
    "$INIT_SHA" "$sha_oom" "$INIT_SHA" "$INIT_SHA" "skipped_fresh" "" "1234" "1"

  t_mature="$(date -u -d '2026-12-01T00:12:00Z' +%s)"
  pid_file="$ENV_DIR/deploy.pid"

  # 以 exec 啟動 content-deploy.sh 讓 pid_file 記錄其精確 PID，fake npm 於建置中途送出 SIGKILL
  RUN_RC=0
  env \
    PATH="$ENV_DIR/bin:$PATH" \
    STARWOVEN_WEBSITE_DIR="$ENV_DIR/website" \
    STARWOVEN_CONTENT_DIR="$ENV_DIR/content" \
    STARWOVEN_STATE_DIR="$ENV_DIR/state" \
    STARWOVEN_STATE_FILE="$STATE_FILE" \
    STARWOVEN_LOCK_FILE="$LOCK_FILE" \
    STARWOVEN_TIME_BIN="/nonexistent/gnu-time" \
    STARWOVEN_NOW_EPOCH="$t_mature" \
    FAKE_GIT_LOG="$FAKE_GIT_LOG" \
    FAKE_NPM_LOG="$FAKE_NPM_LOG" \
    FAKE_SUDO_LOG="$FAKE_SUDO_LOG" \
    FAKE_KILL_PID_FILE="$pid_file" \
    bash -c 'printf "%s\n" "$$" > "$1"; exec bash "$2"' _ "$pid_file" "$CONTENT_DEPLOY_SCRIPT" >/dev/null 2>&1 || RUN_RC=$?

  assert_ne "$RUN_RC" "0" "killed deploy must exit non-zero"
  assert_file_empty "$FAKE_SUDO_LOG" "must not publish when killed mid-build"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "failed" "pre-written result=failed survives SIGKILL"
  assert_eq "$(read_state_field "$STATE_FILE" attempted_sha)" "$sha_oom" "attempted_sha recorded before build"
  assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "pending_sha cleared before build"
  assert_eq "$(read_state_field "$STATE_FILE" last_success_sha)" "$INIT_SHA" "last_success_sha unchanged"
  first_failure_since="$(read_state_field "$STATE_FILE" failure_since)"
  assert_nonempty "$first_failure_since" "failure_since recorded before build"

  # 下一輪同 SHA：不得重新 fetch／build／publish，且保留首次 failure_since
  sleep 1
  reset_logs
  run_deploy "$(( t_mature + 300 ))"

  assert_eq "$RUN_RC" "0" "next round skip exit 0"
  assert_eq "${#RUN_OUT}" "0" "silent skip on next round"
  assert_eq "$(read_state_field "$STATE_FILE" result)" "failed" "remains failed"
  assert_eq "$(read_state_field "$STATE_FILE" failure_since)" "$first_failure_since" "first failure_since preserved"
  assert_not_contains "$FAKE_GIT_LOG" "fetch" "no fetch on next round"
  assert_file_empty "$FAKE_NPM_LOG" "no rebuild on next round"
  assert_file_empty "$FAKE_SUDO_LOG" "no publish on next round"
}

# 16. 已失敗 SHA 歷經暫時性 check_failed 或 locked 後，下一輪恢復仍不重試並還原 failed／保留 failure_since
test_16_failed_sha_not_retried_after_transient_check_failed_or_locked() {
  setup_sandbox "case16"
  local sha_bad t_now transient_res
  sha_bad="$(push_content_commit "2026-12-01T00:10:00Z" "bad post" "blog/post-bad.md" "# Bad")"
  t_now="$(date -u -d '2026-12-01T00:20:00Z' +%s)"

  for transient_res in check_failed locked; do
    write_raw_state "$STATE_FILE" "2026-12-01T00:15:00Z" "2026-12-01T00:12:00Z" "1" \
      "$sha_bad" "$sha_bad" "$sha_bad" "$INIT_SHA" "$transient_res" "2026-12-01T00:12:00Z" "unknown" "1"
    reset_logs

    run_deploy "$t_now"

    assert_eq "$RUN_RC" "0" "exit 0 after $transient_res"
    assert_eq "${#RUN_OUT}" "0" "silent skip after $transient_res"
    assert_eq "$(read_state_field "$STATE_FILE" result)" "failed" "result restored to failed after $transient_res"
    assert_eq "$(read_state_field "$STATE_FILE" pending_sha)" "" "pending cleared after $transient_res"
    assert_eq "$(read_state_field "$STATE_FILE" failure_since)" "2026-12-01T00:12:00Z" "failure_since preserved after $transient_res"
    assert_not_contains "$FAKE_GIT_LOG" "fetch" "no fetch after $transient_res"
    assert_file_empty "$FAKE_NPM_LOG" "no build after $transient_res"
    assert_file_empty "$FAKE_SUDO_LOG" "no publish after $transient_res"
  done
}

run_case test_01_empty_last_success_must_build
run_case test_02_no_change_silent_clears_stale_pending
run_case test_03_fresh_commit_skipped_as_pending
run_case test_04_pending_mature_no_refetch_ignores_stale_fetch_head
run_case test_05_fetch_advances_to_new_tip_rechecks_freshness
run_case test_06_build_failure_no_publish_clears_pending
run_case test_07_same_sha_failed_skip_preserves_failure_since
run_case test_08_new_sha_retries_and_clears_failure_since
run_case test_09_ls_remote_exit_2_check_failed
run_case test_10_ls_remote_network_error_check_failed
run_case test_11_lock_busy_updates_locked_preserves_fields
run_case test_12_zero_blog_articles_with_root_readme_fails
run_case test_13_content_symlink_fails_before_build
run_case test_14_publish_failure_marks_failed_keeps_last_success
run_case test_15_oom_or_signal_kill_mid_build_prevents_retry
run_case test_16_failed_sha_not_retried_after_transient_check_failed_or_locked

printf '\nSUMMARY: passed=%d failed=%d (flock_mode=%s)\n' \
  "$PASS_COUNT" "$FAIL_COUNT" "$([ "$HAS_REAL_FLOCK" -eq 1 ] && echo real || echo fake)"

if [ "$FAIL_COUNT" -ne 0 ]; then
  exit 1
fi
