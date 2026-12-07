#!/usr/bin/env bash
#
# Consistent TaskMan backup (PLAN.md §13).
#
# Attachment rows and their files are deleted in separate steps, so the dump
# and the file copy must not interleave with writes. The default mode
# quiesces writes by stopping the api container while the db stays up:
#
#   1. Stop the api container (expected downtime: dump + copy duration).
#   2. pg_dump the database to database.sql.
#   3. Copy the attachments volume to attachments.tar.gz.
#   4. Copy the keys volume to keys.tar.gz unless --no-keys is given
#      (sessions then survive a restore; without it users simply log in
#      again).
#   5. Restart the api and verify /health.
#
# A trap restarts the api even when a step fails, so a broken backup never
# leaves the stack paused. The copy may contain pre-existing orphan files,
# which are harmless.
#
# Usage:
#   scripts/backup.sh [--no-keys] [output-dir]
#
# Defaults to backups/<UTC timestamp> under the repository root. Requires a
# running stack (docker compose up -d) and the postgres:17-alpine image the
# stack already pulled, used as a tar helper for the volumes.
#
# Restore is documented in README.md ("Backups and restores") and runs in
# reverse order: restore the dump into an empty database, unpack the
# attachments (and keys) volumes, then start the api.

set -euo pipefail

cd "$(dirname "$0")/.."

PROJECT="${TASKMAN_PROJECT:-taskman}"
DB_IMAGE="${TASKMAN_DB_IMAGE:-postgres:17-alpine}"
WITH_KEYS=1
OUT_DIR=""

for arg in "$@"; do
    case "$arg" in
        --no-keys) WITH_KEYS=0 ;;
        -h | --help)
            awk '/^set -euo pipefail/{exit} /^#/{sub(/^# ?/, ""); print}' "$0"
            exit 0
            ;;
        *) OUT_DIR="$arg" ;;
    esac
done

TIMESTAMP="$(date -u +%Y%m%d-%H%M%S)"
BACKUP_DIR="${OUT_DIR:-backups/$TIMESTAMP}"

# Docker bind mounts require absolute paths.
case "$BACKUP_DIR" in
    /*) ;;
    *) BACKUP_DIR="$(cd . && pwd)/$BACKUP_DIR" ;;
esac

compose() {
    docker compose "$@"
}

API_STOPPED=0

restart_api() {
    if [ "$API_STOPPED" -eq 1 ]; then
        echo "==> Restarting the api container…"
        compose start api
        API_STOPPED=0
    fi
}

verify_health() {
    # Poll through the web proxy so the whole request path is exercised.
    for _ in $(seq 1 15); do
        if compose exec -T web wget -qO- http://api:8080/health >/dev/null 2>&1; then
            return 0
        fi
        sleep 2
    done

    echo "ERROR: the api did not become healthy after restart." >&2
    return 1
}

trap 'rc=$?; restart_api; exit $rc' EXIT

mkdir -p "$BACKUP_DIR"

echo "==> Backing up TaskMan into $BACKUP_DIR"

echo "==> Stopping the api to quiesce writes…"
compose stop api
API_STOPPED=1

echo "==> Dumping the database…"
compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' \
    >"$BACKUP_DIR/database.sql"

echo "==> Copying the attachments volume…"
docker run --rm --entrypoint tar \
    -v "${PROJECT}_attachments:/src:ro" \
    -v "${BACKUP_DIR}:/dst" \
    "$DB_IMAGE" \
    czf /dst/attachments.tar.gz -C /src .

if [ "$WITH_KEYS" -eq 1 ]; then
    echo "==> Copying the keys volume…"
    docker run --rm --entrypoint tar \
        -v "${PROJECT}_keys:/src:ro" \
        -v "${BACKUP_DIR}:/dst" \
        "$DB_IMAGE" \
        czf /dst/keys.tar.gz -C /src .
else
    echo "==> Skipping the keys volume (--no-keys)."
fi

restart_api
verify_health

echo "==> Backup complete:"
ls -lh "$BACKUP_DIR"