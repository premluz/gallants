#!/usr/bin/env bash
# Restores a Keep on this host from encrypted backups, then starts it (REQ-057):
#   AGE_IDENTITY=<age secret key file> PAYLOAD_KEY=<payload key file> \
#   <the up.sh variables> infra/keep/restore.sh <stamp>
# Run on a host with no Keep yet. The backups are taken from infra/keep/backups/, or
# from the off-site bucket when they are not there and its settings are given as for
# up.sh (REQ-056). The
# restored database gets a new lineage, so devices re-push what the backup missed.
# The backup holds sealed payloads and not their key (ADR-031): that comes from outside.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"
stamp="${1:?usage: restore.sh <backup stamp>}"
: "${AGE_IDENTITY:?set AGE_IDENTITY to the age secret key file; it is not kept on the Keep}"
: "${PAYLOAD_KEY:?set PAYLOAD_KEY to the payload key file of the lost Keep; no backup holds it}"
[ -f "$PAYLOAD_KEY" ] || { echo "no payload key at $PAYLOAD_KEY" >&2; exit 1; }
if [ -f payload.key ] && ! cmp -s "$PAYLOAD_KEY" payload.key; then
  echo "another payload.key is already here; move it away before restoring" >&2
  exit 1
fi
( umask 077; cp "$PAYLOAD_KEY" payload.key )
# shellcheck source=env.sh
. ./env.sh

if docker compose ps -q keep | grep -q .; then
  echo "a Keep already runs here; restore only onto an empty host" >&2
  exit 1
fi

docker compose --profile backup build backup
has_parts() { [ -f "backups/keep-$stamp.pgdump.age" ] && [ -f "backups/objects-$stamp.tar.age" ]; }
if ! has_parts; then
  [ -f offsite.env ] || { echo "backup $stamp is not in backups/ and no off-site bucket is set" >&2; exit 1; }
  docker compose --profile backup run --rm -T --no-deps \
    --entrypoint keep-offsite backup fetch "$stamp"
  has_parts || { echo "backup $stamp did not arrive from the off-site bucket" >&2; exit 1; }
fi

decrypt() {
  docker compose --profile backup run --rm -T --no-deps \
    -v "$AGE_IDENTITY:/identity:ro" "$@"
}

docker compose up -d --build --wait db
decrypt --entrypoint age backup -d -i /identity "/backups/keep-$stamp.pgdump.age" \
  | docker compose exec -T db pg_restore -U postgres -d keep --no-owner --exit-on-error
changed="$(docker compose exec -T db psql -U postgres -d keep -qtA -v ON_ERROR_STOP=1 \
  -c "update keep_meta set value = gen_random_uuid()::text where key = 'lineage' returning 1")"
[ "$changed" = "1" ] || { echo "the restored database has no lineage" >&2; exit 1; }

# Object store volumes are filled before Garage first starts on them.
docker compose create objects
decrypt -v gallants-keep_objects-meta:/restore/meta -v gallants-keep_objects-data:/restore/data \
  --entrypoint bash backup -c \
  "set -euo pipefail; age -d -i /identity /backups/objects-$stamp.tar.age | tar -C /restore -x"

exec ./up.sh
