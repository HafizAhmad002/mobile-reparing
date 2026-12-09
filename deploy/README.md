# Deploying FixZeno to the VPS

Server: Ubuntu 26.04 · nginx · MongoDB 8 (on the same server) · FastAPI (systemd) · Let's Encrypt SSL

```
Internet ──► nginx (80/443) ──┬─► www.fixzeno.co.uk    static website   /srv/apps/fixzeno/current/frontend
                              ├─► admin.fixzeno.co.uk  same website (admin panel; hidden from Google)
                              └─► api.fixzeno.co.uk    FastAPI on 127.0.0.1:8000 ──► MongoDB 127.0.0.1:27017
```

MongoDB and the API only listen on `127.0.0.1`; the firewall only opens ports 22, 80 and 443.

## 1. DNS (at your domain provider)

Add these records, and **delete** any existing `@` / `www` records that point somewhere else
(they currently point to a parking page):

| Type | Name (Host) | Value             | TTL  |
|------|-------------|-------------------|------|
| A    | `@`         | `191.215.35.134`  | 300  |
| A    | `www`       | `191.215.35.134`  | 300  |
| A    | `admin`     | `191.215.35.134`  | 300  |
| A    | `api`       | `191.215.35.134`  | 300  |

* If you use Cloudflare, set all four to **DNS only** (grey cloud) until SSL is working.
* Do **not** add AAAA (IPv6) records unless you also want IPv6; if the domain already has AAAA
  records pointing elsewhere, delete them.
* Check from your computer: `nslookup api.fixzeno.co.uk` must show `191.215.35.134`.
* Email records (SPF/DKIM/MX) are separate: add them later from your mail provider
  (see `docs/EMAIL_SETUP.md`). They do not affect the website.

## 2. SSL certificate (once DNS has spread, usually 5-30 minutes)

```bash
bash deploy/deploy.sh server
```

This re-runs the server setup. nginx checks that all four names point at this server, gets one
Let's Encrypt certificate for them (`certbot`, HTTP-01), and switches the site to HTTPS.
Renewal is automatic (`systemctl list-timers | grep certbot`) and nginx reloads by itself.
If a name is wrong, it tells you which and changes nothing.

## 3. Create the admin login (once)

```bash
ssh root@191.215.35.134
fixzeno-admin you@example.com "Your Name"      # asks you to type a password (10+ characters)
```
The API refuses admin passwords shorter than 10 characters (`backend/app/admins.py`).

Log in at `https://admin.fixzeno.co.uk/admin`. Re-running the same command resets that password.

## 4. Email (optional but recommended)

Edit `/etc/fixzeno/fixzeno.env` on the server (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`,
`MAIL_FROM`), then `systemctl restart fixzeno-api`, then press "Send me a test email" in
Admin → Settings. Steps: `docs/EMAIL_SETUP.md`.

## Automatic deploys (push = live)

Every minute the server asks GitHub whether `main` has a new commit. If it does, it builds the
website and the API from that exact commit, switches to it, health-checks it, and goes back to the
previous version if the new one is not healthy. You do nothing except `git push`: the live site is
updated about 1-2 minutes later.

* A commit that fails to build never touches the live site. It is remembered as failed and not
  retried every minute; the next push is tried again.
* Watch it: `journalctl -u fixzeno-autodeploy -f` · what is live: `cat /var/lib/fixzeno-deploy/deployed`
* Pause it: `systemctl stop fixzeno-autodeploy.timer` · resume: `systemctl start fixzeno-autodeploy.timer`
* Only app code is deployed this way. Server config (nginx, systemd, scripts under `deploy/server/`)
  is applied with `bash deploy/deploy.sh server`.
* The repository must stay public (or the server needs a read-only deploy key) for the server to read it.

## Everyday use

| Task | Command |
|------|---------|
| Deploy new code | `git push` (automatic, see above) — or by hand: `bash deploy/deploy.sh` |
| If the new version is unhealthy | it goes back to the previous release by itself |
| Go back by hand | `ln -sfn /srv/apps/fixzeno/releases/<older> /srv/apps/fixzeno/current && systemctl restart fixzeno-api` |
| API logs | `journalctl -u fixzeno-api -f` |
| Website / API access logs | `/var/log/nginx/fixzeno-web.access.log`, `fixzeno-api.access.log` (+ `.error.log`) |
| Restart API | `systemctl restart fixzeno-api` |
| Change settings | edit `/etc/fixzeno/fixzeno.env`, then restart the API |
| Test nginx before reloading | `nginx -t && systemctl reload nginx` |
| Open the database | `source /root/.secrets/mongodb.env; mongosh "mongodb://$MONGO_ADMIN_USER:$MONGO_ADMIN_PASSWORD@127.0.0.1/?authSource=admin&replicaSet=rs0"` |

The last 5 releases are kept in `/srv/apps/fixzeno/releases/`. Uploaded photos/videos are in
`/var/lib/fixzeno/uploads` (outside the code, so a deploy never touches them).

## Backups

`/usr/local/sbin/vps-backup` runs every night at 03:15 (UTC), keeps 14 days:

* MongoDB (all databases) → `/var/backups/mongodb/mongodb-<date>.archive.gz`
* Uploaded files → `/var/backups/fixzeno/uploads-<date>.tar.gz`

**These are on the same disk as the data.** Copy them off the server regularly (your computer,
or object storage), otherwise a lost server loses the backups too:

```bash
scp -r root@191.215.35.134:/var/backups ./fixzeno-backups
```

Restore the database: `mongorestore --uri="<admin uri>" --gzip --archive=<file> --drop`.

## Folder layout (the pattern for every app on this VPS)

```
/srv/apps/<app>/releases/<time>/   code, one folder per deploy
/srv/apps/<app>/current            symlink to the live release
/srv/apps/<app>/venv               python packages (for Python apps)
/etc/<app>/<app>.env               settings + secrets (root and the app's user only)
/var/lib/<app>/                    data the app writes (uploads)
/etc/nginx/sites-available/<app>.conf  one nginx file per site  (symlinked into sites-enabled)
/etc/systemd/system/<app>-api.service  one service per backend
/srv/PORTS.md                      which local port each app uses (FixZeno API = 8000)
/root/.secrets/mongodb.env         database admin + per-app database passwords
```

## Adding another website or app later

1. Pick the next free local port and write it in `/srv/PORTS.md` (FixZeno uses 8000).
2. Make `/srv/apps/<newapp>/...` and a system user, a systemd service, and a settings file in
   `/etc/<newapp>/` (copy `deploy/server/systemd/fixzeno-api.service` and `setup-app.sh`).
3. Database: create its own MongoDB user, never reuse FixZeno's:
   `db.getSiblingDB('<newapp>').createUser({user:'<newapp>_app',pwd:'...',roles:[{role:'readWrite',db:'<newapp>'}]})`
4. nginx: copy `deploy/server/nginx/sites/fixzeno.conf.template` to a new file, change the names, paths,
   upstream port and certificate name. Shared pieces (`ssl-params`, `proxy-api`, `security-headers`,
   rate-limit zones) are already installed for all sites.
5. DNS: add A records pointing at `191.215.35.134`, then
   `certbot certonly --webroot -w /var/www/letsencrypt --cert-name <newapp> -d <names>` and reload nginx.

## Security notes

* **Change the root password** (it was typed into a chat): `passwd`. Better: log in with an SSH key
  (`ssh-copy-id root@191.215.35.134`), test it, then set `PasswordAuthentication no` in
  `/etc/ssh/sshd_config.d/` and `systemctl reload ssh`. Keep a second session open while testing.
* fail2ban bans IPs after 5 failed SSH logins; ufw allows only 22, 80, 443; unattended-upgrades
  installs security updates. MongoDB packages are held (`apt-mark hold`) so a routine update can never
  upgrade the database by surprise; upgrade it on purpose, after a backup.
* MongoDB 8.0 is installed from MongoDB's Ubuntu 24.04 repository: they don't publish a 26.04 build yet.
  Move to the 26.04 repository when it appears.
* The API runs as the unprivileged `fixzeno` user in a systemd sandbox and can only write to its
  upload folder. Keep **one** API worker (its login-attempt limits live in memory).
