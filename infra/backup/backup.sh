#!/usr/bin/env bash
# Runs inside the backup container: one encrypted database dump and one encrypted
# copy of the object store, named by the same UTC time. Nothing unencrypted is written.
# Both are copied to the off-site bucket when one is set; a copy that fails fails the
# backup. The time is then recorded for the Keep console, and backups past their keeping
# time are removed, here and off-site (REQ-056). The last line printed is the stamp.
set -euo pipefail
: "${BACKUP_RECIPIENT:?an age public key is required}"
keep_days="${BACKUP_KEEP_DAYS:-30}"
[[ "$keep_days" =~ ^[1-9][0-9]*$ ]] || { echo "BACKUP_KEEP_DAYS must be a whole number of days, not '$keep_days'" >&2; exit 1; }
started_ms="$(date -u +%s)000"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
pg_dump -h db -U postgres -d keep --format=custom \
  | age -r "$BACKUP_RECIPIENT" > "/backups/keep-$stamp.pgdump.age"
tar -C /objects -c meta data \
  | age -r "$BACKUP_RECIPIENT" > "/backups/objects-$stamp.tar.age"
if [ -n "${BACKUP_S3_BUCKET:-}" ]; then
  keep-offsite send "$stamp" "$keep_days" >&2
else
  echo "no off-site copy: BACKUP_S3_BUCKET is not set, so this backup stays on this host" >&2
fi
# Only a backup that was written whole is recorded; the Keep's status reads this row.
psql -h db -U postgres -d keep -q -v ON_ERROR_STOP=1 -v at="$started_ms" >/dev/null <<'SQL'
insert into keep_meta (key, value) values ('last_backup', :'at')
  on conflict (key) do update set value = excluded.value;
SQL
find /backups -maxdepth 1 -type f -name '*.age' -mtime "+$keep_days" -delete
echo "$stamp"
