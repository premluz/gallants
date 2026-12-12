#!/usr/bin/env bash
# The stack's standing backup service (REQ-056): one backup a day at BACKUP_AT_UTC.
# A failed backup is reported and the next day's is still tried; the Keep console shows
# the time of the last one that succeeded, which is how a silent gap is noticed.
set -euo pipefail
at="${BACKUP_AT_UTC:-02:30}"
[[ "$at" =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ ]] || { echo "BACKUP_AT_UTC must be HH:MM, not '$at'" >&2; exit 1; }

seconds_until_next() {
  local now next
  now="$(date -u +%s)"
  next="$(date -u -d "today $at" +%s)"
  [ "$next" -gt "$now" ] || next="$(date -u -d "tomorrow $at" +%s)"
  echo $((next - now))
}

while true; do
  sleep "$(seconds_until_next)"
  if stamp="$(keep-backup)"; then
    echo "backup ${stamp##*$'\n'} written"
  else
    echo "backup failed at $(date -u +%Y-%m-%dT%H:%M:%SZ); the next is tried tomorrow" >&2
  fi
done
