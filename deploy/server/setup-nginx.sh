#!/bin/bash
# Run ON THE SERVER, as root. Safe to run again.
#
#   ./setup-nginx.sh <domain> [email-for-ssl-expiry-warnings]
#
# 1. installs the shared nginx settings (applies to every site on this VPS)
# 2. installs the FixZeno site on port 80 and checks your DNS records point here
# 3. gets the Let's Encrypt certificate (free, renews itself) and switches the site to HTTPS
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "run as root"; exit 1; }

DOMAIN="${1:?usage: setup-nginx.sh <domain> [email]}"
EMAIL="${2:-}"
HERE="$(cd "$(dirname "$0")" && pwd)/nginx"
NAMES=("$DOMAIN" "www.$DOMAIN" "admin.$DOMAIN" "api.$DOMAIN")

render() { sed "s/{{DOMAIN}}/$DOMAIN/g" "$1" > "$2"; }

# ---- 1. shared settings ----
install -d /etc/nginx/snippets /etc/nginx/conf.d /etc/nginx/sites-available /etc/nginx/sites-enabled /var/www/letsencrypt
[ -f /etc/nginx/nginx.conf.original ] || cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.original
install -m 644 "$HERE/nginx.conf" /etc/nginx/nginx.conf
install -m 644 "$HERE"/conf.d/*.conf /etc/nginx/conf.d/
install -m 644 "$HERE"/snippets/*.conf /etc/nginx/snippets/
rm -f /etc/nginx/sites-enabled/default

# ---- 2. the site on port 80 + DNS check ----
CERT=/etc/letsencrypt/live/fixzeno/fullchain.pem
if [ ! -f "$CERT" ]; then
  render "$HERE/sites/fixzeno-bootstrap.conf.template" /etc/nginx/sites-available/fixzeno.conf
  ln -sfn /etc/nginx/sites-available/fixzeno.conf /etc/nginx/sites-enabled/fixzeno.conf
  nginx -t && systemctl reload nginx

  MYIPS=" $(hostname -I) "
  bad=0
  for n in "${NAMES[@]}"; do
    ip=$(dig +short +time=3 @1.1.1.1 A "$n" 2>/dev/null | grep -E '^[0-9.]+$' | head -1 || true)   # public resolver: not fooled by the VPS's cached answers
    if [ -n "$ip" ] && [[ "$MYIPS" == *" $ip "* ]]; then echo "DNS ok:      $n -> $ip"; else echo "DNS MISSING: $n -> ${ip:-nothing}"; bad=1; fi
  done
  [ "$bad" = 0 ] || { echo "Fix the DNS records above, wait a few minutes, then run this script again."; exit 2; }

  # ---- 3. certificate ----
  args=(); for n in "${NAMES[@]}"; do args+=(-d "$n"); done
  if [ -n "$EMAIL" ]; then contact=(-m "$EMAIL"); else contact=(--register-unsafely-without-email); fi
  certbot certonly --webroot -w /var/www/letsencrypt --cert-name fixzeno "${args[@]}" \
    --non-interactive --agree-tos "${contact[@]}" --no-eff-email \
    --deploy-hook "systemctl reload nginx"
fi

# ---- the real site (HTTPS) ----
SITE=/etc/nginx/sites-available/fixzeno.conf
if [ -f "$SITE" ]; then cp -p "$SITE" "$SITE.bak"; fi   # keep the config that works
render "$HERE/sites/fixzeno.conf.template" "$SITE"
ln -sfn "$SITE" /etc/nginx/sites-enabled/fixzeno.conf
if ! nginx -t; then
  if [ -f "$SITE.bak" ]; then mv -f "$SITE.bak" "$SITE"; fi
  echo "nginx config test FAILED: the old config was put back and nginx was NOT reloaded." >&2
  exit 1
fi
systemctl reload nginx
systemctl enable nginx >/dev/null 2>&1
echo "nginx ready"
certbot certificates 2>/dev/null | grep -E "Certificate Name|Domains|Expiry" || true
