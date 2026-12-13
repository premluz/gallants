#!/usr/bin/env bash
# One command from a clean host with Docker to a working Keep with TLS (REQ-055):
#   KEEP_ROOT=<root public key> KEEP_SITE=<domain or localhost:PORT> \
#   BACKUP_RECIPIENT=<age public key> [KEEP_HTTPS_PORT=443] \
#   [BACKUP_AT_UTC=02:30] [BACKUP_KEEP_DAYS=30] \
#   [BACKUP_S3_BUCKET=<bucket> BACKUP_S3_ENDPOINT=<https address> BACKUP_S3_REGION=<region> \
#    BACKUP_S3_ACCESS_KEY_ID=<id> BACKUP_S3_SECRET_ACCESS_KEY=<secret>] infra/keep/up.sh
# A backup is then taken every day at BACKUP_AT_UTC, copied to the bucket, and kept
# BACKUP_KEEP_DAYS days in both places. The bucket's settings are kept in offsite.env.
# Safe to run again: secrets are written once, everything else converges.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
cd "$here"

OBJECTS_CAPACITY="${OBJECTS_CAPACITY:-10G}"
# shellcheck source=env.sh
. ./env.sh

docker compose up -d --build --wait

garage() { docker compose exec -T objects /garage "$@"; }
# A fresh Garage has no layout; give this one node the store, once.
if ! garage bucket info media >/dev/null 2>&1; then
  node="$(garage node id -q | cut -d@ -f1)"
  garage layout assign -z keep -c "$OBJECTS_CAPACITY" "$node"
  garage layout apply --version 1
  garage bucket create media
fi

echo "Keep ready at https://$KEEP_SITE"
