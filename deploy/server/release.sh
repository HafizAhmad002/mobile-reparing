#!/bin/bash
# /usr/local/sbin/fixzeno-release <backend.tar.gz> <frontend.tar.gz>
# Run ON THE SERVER (deploy.sh calls it). Installs a new release, switches to it in one step,
# checks the API is healthy, and goes back to the previous release if it is not.
set -euo pipefail

APP=fixzeno
BASE=/srv/apps/$APP
KEEP=5
BACKEND_TGZ="${1:?backend tarball}"
FRONTEND_TGZ="${2:?frontend tarball}"

REL="$BASE/releases/$(date +%Y%m%d-%H%M%S)"
PREVIOUS=$(readlink -f "$BASE/current" 2>/dev/null || true)

mkdir -p "$REL/backend" "$REL/frontend"
tar -xzf "$BACKEND_TGZ"  -C "$REL/backend"
tar -xzf "$FRONTEND_TGZ" -C "$REL/frontend"
echo "release: $REL"

# Python packages (fast when nothing changed)
"$BASE/venv/bin/pip" install --quiet -r "$REL/backend/requirements.txt"

# the web server (www-data) must be able to read the website; the app user the backend
chown -R root:root "$REL"
chmod -R u=rwX,go=rX "$REL"

# switch, atomically
ln -sfn "$REL" "$BASE/current.new"
mv -T "$BASE/current.new" "$BASE/current"
systemctl restart ${APP}-api

# health check (up to ~30 s)
ok=0
for i in $(seq 1 30); do
  if curl -fsS http://127.0.0.1:8000/health >/dev/null 2>&1; then ok=1; break; fi
  sleep 1
done
if [ "$ok" != 1 ]; then
  echo "!! the new release is not healthy; going back to: ${PREVIOUS:-nothing}"
  journalctl -u ${APP}-api -n 25 --no-pager || true
  if [ -n "$PREVIOUS" ]; then
    ln -sfn "$PREVIOUS" "$BASE/current.new"; mv -T "$BASE/current.new" "$BASE/current"
    systemctl restart ${APP}-api
  fi
  exit 1
fi
echo "healthy: $(curl -s http://127.0.0.1:8000/health)"

# keep the newest $KEEP releases
ls -1dt "$BASE"/releases/*/ | tail -n +$((KEEP + 1)) | xargs -r rm -rf
rm -f "$BACKEND_TGZ" "$FRONTEND_TGZ"
echo "deployed"
