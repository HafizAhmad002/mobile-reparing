#!/bin/bash
# /usr/local/sbin/fixzeno-admin <email> "<Full name>"
# Creates the admin login (or resets its password). You type the password; it is never saved
# in a file or in your shell history.
set -euo pipefail
[ $# -ge 1 ] || { echo 'usage: fixzeno-admin you@example.com "Your Name"'; exit 1; }
# read KEY=VALUE lines as they are (a URL with & in it would break `source`)
while IFS='=' read -r key value; do
  [[ "$key" =~ ^[A-Z_]+$ ]] && export "$key=$value"
done < /etc/fixzeno/fixzeno.env
# the password comes from ADMIN_PASSWORD if given, else it is typed (not the empty one in the file)
[ -n "${ADMIN_PASSWORD_INPUT:-}" ] && export ADMIN_PASSWORD="$ADMIN_PASSWORD_INPUT" || unset ADMIN_PASSWORD
cd /srv/apps/fixzeno/current/backend
exec /srv/apps/fixzeno/venv/bin/python create_admin.py "$@"
