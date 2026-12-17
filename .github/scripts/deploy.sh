#!/usr/bin/env bash
set -euo pipefail
umask 077
install -d -m 700 /opt/geodiscover
cd /opt/geodiscover
export APP_HOST="${APP_URL#*://}"
export DOCKER_CONFIG="$(mktemp -d)"
trap 'rm -rf -- "$DOCKER_CONFIG"' EXIT
printf '%s' "${GHCR_TOKEN:?}" | docker login ghcr.io -u "$REGISTRY_USER" --password-stdin
unset GHCR_TOKEN

if [[ ! -e .env ]]; then
    if docker volume inspect geodiscover_mysql-data >/dev/null 2>&1; then
        echo 'Existing database detected. Restore /opt/geodiscover/.env before deploying.' >&2
        exit 1
    fi
    key=$(openssl rand -base64 32)
    password=$(openssl rand -hex 32)
    root_password=$(openssl rand -hex 32)
    printf 'APP_KEY=base64:%s\nGEO_MYSQL_PASSWORD=%s\nGEO_MYSQL_ROOT_PASSWORD=%s\n' \
        "$key" "$password" "$root_password" > .env.new
    mv .env.new .env
fi
printf '%s' "$COMPOSE_DATA" | base64 -d > compose.next.yaml
# A changed bind path makes Compose recreate Caddy when its configuration changes.
printf '%s' "${CADDY_DATA:?}" | base64 -d > Caddyfile.next
CADDY_FILE="./Caddyfile.$(sha256sum Caddyfile.next | cut -d' ' -f1)"
mv Caddyfile.next "$CADDY_FILE"
printf 'CADDY_FILE=%s\nREGISTRY=%s\nIMAGE_TAG=%s\nAPP_URL=%s\nAPP_HOST=%s\n' \
    "$CADDY_FILE" "$REGISTRY" "$IMAGE_TAG" "$APP_URL" "$APP_HOST" > release.next.env
compose=(docker compose --env-file .env --env-file release.next.env -f compose.next.yaml)
"${compose[@]}" config --quiet
"${compose[@]}" pull --quiet
"${compose[@]}" up -d --wait --wait-timeout 240
# Allow time for certificate issuance and verify the hostname even over loopback.
curl -fsS --resolve "$APP_HOST:443:127.0.0.1" --retry 40 --retry-all-errors \
    --retry-delay 3 --max-time 8 "$APP_URL/up" -o /dev/null
mv compose.next.yaml compose.yaml
mv release.next.env release.env
