#!/bin/bash
# Deploy FixZeno to the VPS. Run from Git Bash / Linux / macOS, anywhere in the project:
#
#   deploy/deploy.sh            build the website, upload website + API, switch over
#   deploy/deploy.sh server     first-time / re-install of the server scripts and nginx config
#
# Settings are in deploy/deploy.conf. It asks for the server password unless you have
# set up an SSH key (recommended: ssh-copy-id root@<server-ip>).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
. "$ROOT/deploy/deploy.conf"
SSH_TARGET="${SSH_USER}@${SERVER_IP}"
SSH_OPTS=(-o StrictHostKeyChecking=accept-new -o ServerAliveInterval=20)
run()  { ssh "${SSH_OPTS[@]}" "$SSH_TARGET" "$@"; }
push() { scp "${SSH_OPTS[@]}" -r "$1" "$SSH_TARGET:$2"; }

TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT

if [ "${1:-}" = "server" ]; then
  echo "==> uploading server scripts"
  tar -C "$ROOT/deploy" -czf "$TMP/server.tgz" server
  push "$TMP/server.tgz" /root/fixzeno-server.tgz
  run "rm -rf /root/fixzeno-server && mkdir -p /root/fixzeno-server && tar -xzf /root/fixzeno-server.tgz -C /root/fixzeno-server && chmod +x /root/fixzeno-server/server/*.sh && /root/fixzeno-server/server/setup-app.sh '$DOMAIN' '${ADMIN_EMAIL:-}' && /root/fixzeno-server/server/setup-nginx.sh '$DOMAIN' '${SSL_EMAIL:-}'"
  exit 0
fi

echo "==> building the website for https://www.${DOMAIN}"
cd "$ROOT/frontend"
[ -d node_modules ] || npm ci
VITE_API_URL="https://api.${DOMAIN}" \
VITE_SITE_URL="https://www.${DOMAIN}" \
VITE_ADMIN_HOST="admin.${DOMAIN}" \
  npm run build
tar -C dist -czf "$TMP/frontend.tgz" .

echo "==> packaging the API"
cd "$ROOT/backend"
tar -czf "$TMP/backend.tgz" \
  --exclude='.venv' --exclude='__pycache__' --exclude='.pytest_cache' --exclude='.ruff_cache' \
  --exclude='.env' --exclude='uploads' --exclude='tests' --exclude='requirements-dev.txt' .

echo "==> uploading"
STAMP="$(date +%s)"
push "$TMP/backend.tgz"  "/tmp/fixzeno-backend-$STAMP.tgz"
push "$TMP/frontend.tgz" "/tmp/fixzeno-frontend-$STAMP.tgz"

echo "==> switching over"
run "/usr/local/sbin/fixzeno-release /tmp/fixzeno-backend-$STAMP.tgz /tmp/fixzeno-frontend-$STAMP.tgz"
echo "==> done: https://www.${DOMAIN}"
