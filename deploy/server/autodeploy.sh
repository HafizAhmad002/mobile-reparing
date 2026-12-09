#!/bin/bash
# /usr/local/sbin/fixzeno-autodeploy  -  run by fixzeno-autodeploy.timer every minute, as root.
#
# Looks at GitHub. If the branch has a commit that is not live yet, it builds the website and the
# API from that commit and installs it with fixzeno-release (which health-checks and rolls back).
#   - a build that fails never touches the live site; the commit is remembered as "failed" so it is
#     not retried every minute. The next push is tried again.
#   - one deploy at a time (lock), builds run as an unprivileged user.
set -uo pipefail

. "${AUTODEPLOY_ENV:-/etc/fixzeno/autodeploy.env}"        # REPO_URL, BRANCH, DOMAIN
STATE="${STATE_DIR:-/var/lib/fixzeno-deploy}"
WORK=$STATE/repo
BUILD_USER=fixzeno-deploy
log() { echo "[$(date -u +%FT%TZ)] $*"; }

exec 9>"$STATE/lock"
flock -n 9 || { log "another deploy is running"; exit 0; }

LATEST=$(git ls-remote "$REPO_URL" "refs/heads/$BRANCH" 2>/dev/null | cut -f1)
[ -n "$LATEST" ] || { log "cannot reach GitHub; will try again"; exit 0; }
[ "$LATEST" != "$(cat "$STATE/deployed" 2>/dev/null)" ] || exit 0          # already live
[ "$LATEST" != "$(cat "$STATE/failed" 2>/dev/null)" ]   || exit 0          # already tried, it failed

log "deploying ${LATEST:0:8} from $BRANCH"
fail() { log "FAILED: $1 (live site unchanged)"; echo "$LATEST" > "$STATE/failed"; exit 1; }

as_builder() { runuser -u "$BUILD_USER" -- env HOME="$STATE" "$@"; }

# 1. get exactly that commit
if [ ! -d "$WORK/.git" ]; then
  rm -rf "$WORK"; as_builder git clone --quiet "$REPO_URL" "$WORK" || fail "git clone"
fi
as_builder git -C "$WORK" fetch --quiet origin "$BRANCH" || fail "git fetch"
as_builder git -C "$WORK" checkout --quiet --force "$LATEST" 2>/dev/null \
  || as_builder git -C "$WORK" reset --quiet --hard "$LATEST" || fail "git checkout"
as_builder git -C "$WORK" clean -fdxq -e node_modules || true

# 2. build the website for this domain
cd "$WORK/frontend" || fail "no frontend folder"
as_builder env CI=1 npm ci --no-audit --no-fund --loglevel=error || fail "npm ci"
as_builder env VITE_API_URL="https://api.${DOMAIN}" VITE_SITE_URL="https://www.${DOMAIN}" \
  VITE_ADMIN_HOST="admin.${DOMAIN}" npm run build >/dev/null || fail "npm run build"
[ -f dist/index.html ] || fail "build made no index.html"

# 3. package both
STAMP=$(date +%s)
as_builder tar -C "$WORK/frontend/dist" -czf "$STATE/frontend-$STAMP.tgz" . || fail "tar frontend"
as_builder tar -C "$WORK/backend" -czf "$STATE/backend-$STAMP.tgz" \
  --exclude='.venv' --exclude='__pycache__' --exclude='.pytest_cache' --exclude='.ruff_cache' \
  --exclude='.env' --exclude='uploads' --exclude='tests' --exclude='requirements-dev.txt' . || fail "tar backend"

# 4. install (switch, health-check, roll back if unhealthy)
if /usr/local/sbin/fixzeno-release "$STATE/backend-$STAMP.tgz" "$STATE/frontend-$STAMP.tgz"; then
  echo "$LATEST" > "$STATE/deployed"; rm -f "$STATE/failed"
  log "LIVE: ${LATEST:0:8}"
else
  rm -f "$STATE/backend-$STAMP.tgz" "$STATE/frontend-$STAMP.tgz"
  fail "new version was not healthy; rolled back"
fi
