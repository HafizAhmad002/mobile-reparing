#!/bin/bash
# /usr/local/sbin/vps-backup  -  nightly backup of MongoDB and of the uploaded files.
# Run by /etc/cron.d/vps-backup. Keeps the last 14 days. Add more apps' uploads below.
set -euo pipefail

KEEP_DAYS=14
STAMP=$(date +%Y%m%d-%H%M)
. /root/.secrets/mongodb.env

# --- MongoDB (every database, one compressed file) ---
install -d -m 700 /var/backups/mongodb
mongodump --quiet --uri="mongodb://${MONGO_ADMIN_USER}:${MONGO_ADMIN_PASSWORD}@127.0.0.1:27017/?authSource=admin&replicaSet=rs0" \
  --gzip --archive="/var/backups/mongodb/mongodb-${STAMP}.archive.gz"
find /var/backups/mongodb -name 'mongodb-*.archive.gz' -mtime +"$KEEP_DAYS" -delete

# --- Uploaded files, per app ---
for app in fixzeno; do
  src="/var/lib/${app}/uploads"
  [ -d "$src" ] || continue
  install -d -m 700 "/var/backups/${app}"
  tar -C "/var/lib/${app}" -czf "/var/backups/${app}/uploads-${STAMP}.tar.gz" uploads
  find "/var/backups/${app}" -name 'uploads-*.tar.gz' -mtime +"$KEEP_DAYS" -delete
done

logger -t vps-backup "backup ${STAMP} finished"
