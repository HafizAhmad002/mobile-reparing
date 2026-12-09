#!/bin/bash
# Run ON THE SERVER, as root. Creates everything FixZeno needs (safe to run again):
#   user, folders, python environment, settings file, systemd service, release + backup scripts.
#
#   ./setup-app.sh <domain>  [admin-email]
#
# Layout (every app on this VPS follows the same pattern, replacing "fixzeno"):
#   /srv/apps/fixzeno/releases/<time>/{backend,frontend}   one folder per deploy
#   /srv/apps/fixzeno/current  -> releases/<time>          the live one (switched in one step)
#   /srv/apps/fixzeno/venv                                 python packages
#   /etc/fixzeno/fixzeno.env                               settings + secrets (root + the app only)
#   /var/lib/fixzeno/uploads                               customer photos/videos (survives deploys)
#   /var/backups/{mongodb,fixzeno}                         nightly backups
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }

DOMAIN="${1:?usage: setup-app.sh <domain> [admin-email]}"
ADMIN_EMAIL="${2:-}"
APP=fixzeno
HERE="$(cd "$(dirname "$0")" && pwd)"
. /root/.secrets/mongodb.env

# --- user + folders ---
id -u $APP >/dev/null 2>&1 || useradd --system --home-dir /srv/apps/$APP --shell /usr/sbin/nologin $APP
install -d -o root   -g root   -m 755 /srv /srv/apps /srv/apps/$APP /srv/apps/$APP/releases
install -d -o $APP   -g $APP   -m 750 /var/lib/$APP /var/lib/$APP/uploads
install -d -o root   -g $APP   -m 750 /etc/$APP
install -d -o root   -g root   -m 755 /var/www/letsencrypt

# --- python environment (shared by all releases) ---
[ -x /srv/apps/$APP/venv/bin/python ] || python3 -m venv /srv/apps/$APP/venv
/srv/apps/$APP/venv/bin/pip install --quiet --upgrade pip

# --- settings file: created once, never overwritten (edit it by hand later) ---
ENV=/etc/$APP/$APP.env
if [ ! -f "$ENV" ]; then
  SECRET=$(python3 -c "import secrets; print(secrets.token_urlsafe(64))")
  cat > "$ENV" <<E
# FixZeno API settings. Read by the systemd service. Keep private (root + fixzeno only).
# After editing:  systemctl restart fixzeno-api
MONGODB_URL=mongodb://${FIXZENO_DB_USER}:${FIXZENO_DB_PASSWORD}@127.0.0.1:27017/fixpoint?replicaSet=rs0&authSource=fixpoint
DB_NAME=fixpoint
SECRET_KEY=${SECRET}

ADMIN_EMAIL=${ADMIN_EMAIL}
ADMIN_PASSWORD=
ADMIN_AUTO_LOGIN=false
SHOW_DOCS=false

CORS_ORIGINS=https://www.${DOMAIN},https://admin.${DOMAIN}
FRONTEND_URL=https://www.${DOMAIN}
ADMIN_URL=https://admin.${DOMAIN}
BACKEND_URL=https://api.${DOMAIN}
UPLOAD_DIR=/var/lib/${APP}/uploads

# Email (see docs/EMAIL_SETUP.md). Empty = emails are off.
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=
MAIL_FROM=
E
  chown root:$APP "$ENV"; chmod 640 "$ENV"
  echo "created $ENV"
else
  echo "$ENV already exists: left unchanged"
fi

# --- scripts + service ---
install -m 755 "$HERE/release.sh" /usr/local/sbin/fixzeno-release
install -m 755 "$HERE/backup.sh"  /usr/local/sbin/vps-backup
install -m 755 "$HERE/admin.sh"   /usr/local/sbin/fixzeno-admin
install -m 644 "$HERE/systemd/fixzeno-api.service" /etc/systemd/system/fixzeno-api.service
install -m 644 "$HERE/logrotate-mongod" /etc/logrotate.d/mongod
echo '15 3 * * * root /usr/local/sbin/vps-backup >> /var/log/vps-backup.log 2>&1' > /etc/cron.d/vps-backup
chmod 644 /etc/cron.d/vps-backup
# --- auto-deploy: the server checks GitHub every minute and deploys new commits of main ---
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq git nodejs npm >/dev/null
id -u fixzeno-deploy >/dev/null 2>&1 || useradd --system --home-dir /var/lib/fixzeno-deploy --shell /usr/sbin/nologin fixzeno-deploy
install -d -o fixzeno-deploy -g fixzeno-deploy -m 750 /var/lib/fixzeno-deploy
if [ ! -f /etc/$APP/autodeploy.env ]; then
  cat > /etc/$APP/autodeploy.env <<E
REPO_URL=https://github.com/HafizAhmad002/mobile-reparing.git
BRANCH=main
DOMAIN=${DOMAIN}
E
  chown root:root /etc/$APP/autodeploy.env; chmod 640 /etc/$APP/autodeploy.env
fi
install -m 755 "$HERE/autodeploy.sh" /usr/local/sbin/fixzeno-autodeploy
install -m 644 "$HERE/systemd/fixzeno-autodeploy.service" /etc/systemd/system/fixzeno-autodeploy.service
install -m 644 "$HERE/systemd/fixzeno-autodeploy.timer"   /etc/systemd/system/fixzeno-autodeploy.timer
systemctl daemon-reload
systemctl enable fixzeno-api >/dev/null 2>&1
# (the timer is switched on by hand once, see deploy/README.md, so a first deploy can't surprise you)

# --- port registry: one line per app, so two apps never fight over a port ---
touch /srv/PORTS.md
grep -q "fixzeno-api" /srv/PORTS.md || echo "- 8000  fixzeno-api  (FastAPI, 127.0.0.1)  ->  api.${DOMAIN}" >> /srv/PORTS.md
echo "setup done"
