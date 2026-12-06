#!/usr/bin/env bash
# Runs inside the backup container: one encrypted database dump and one encrypted
# copy of the object store, named by the same UTC time. Nothing unencrypted is written.
set -euo pipefail
: "${BACKUP_RECIPIENT:?an age public key is required}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
pg_dump -h db -U postgres -d keep --format=custom \
  | age -r "$BACKUP_RECIPIENT" > "/backups/keep-$stamp.pgdump.age"
tar -C /objects -c meta data \
  | age -r "$BACKUP_RECIPIENT" > "/backups/objects-$stamp.tar.age"
echo "$stamp"
