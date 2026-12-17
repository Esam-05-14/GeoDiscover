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
printf 'REGISTRY=%s\nIMAGE_TAG=%s\nAPP_URL=%s\nAPP_HOST=%s\n' \
    "$REGISTRY" "$IMAGE_TAG" "$APP_URL" "$APP_HOST" > release.next.env
compose=(docker compose --env-file .env --env-file release.next.env -f compose.next.yaml)
"${compose[@]}" config --quiet
"${compose[@]}" pull --quiet
"${compose[@]}" up -d --wait --wait-timeout 240
curl -fsS --retry 10 --retry-all-errors --retry-delay 2 --max-time 5 http://localhost/up -o /dev/null
mv compose.next.yaml compose.yaml
mv release.next.env release.env
