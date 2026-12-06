#!/usr/bin/env bash
# Restores a Keep on this host from encrypted backups, then starts it (REQ-057):
#   AGE_IDENTITY=<age secret key file> <the up.sh variables> infra/keep/restore.sh <stamp>
# Run on a host with no Keep yet; the backups must be in infra/keep/backups/. The
# restored database gets a new lineage, so devices re-push what the backup missed.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"
stamp="${1:?usage: restore.sh <backup stamp>}"
: "${AGE_IDENTITY:?set AGE_IDENTITY to the age secret key file; it is not kept on the Keep}"
for part in "keep-$stamp.pgdump.age" "objects-$stamp.tar.age"; do
  [ -f "backups/$part" ] || { echo "missing backups/$part" >&2; exit 1; }
done
# shellcheck source=env.sh
. ./env.sh

if docker compose ps -q keep | grep -q .; then
  echo "a Keep already runs here; restore only onto an empty host" >&2
  exit 1
fi

decrypt() {
  docker compose --profile backup run --rm -T --no-deps \
    -v "$AGE_IDENTITY:/identity:ro" "$@"
}

docker compose --profile backup build backup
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
