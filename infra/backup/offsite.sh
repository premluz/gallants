#!/usr/bin/env bash
# The off-site copy of the backups (REQ-056): any S3-compatible bucket at another
# company, reached with rclone (FACT-076). Runs inside the backup container.
#   keep-offsite send <stamp> <keep days>   copy one backup, then remove old ones
#   keep-offsite fetch <stamp>              bring one backup back into /backups
#   keep-offsite list                       the files the bucket holds
# The bucket holds only what age encrypted; its keys can read and delete, not decrypt.
set -euo pipefail
: "${BACKUP_S3_BUCKET:?set BACKUP_S3_BUCKET to the off-site bucket}"
: "${BACKUP_S3_ENDPOINT:?set BACKUP_S3_ENDPOINT to the S3 address of the bucket provider}"
: "${BACKUP_S3_ACCESS_KEY_ID:?set BACKUP_S3_ACCESS_KEY_ID}"
: "${BACKUP_S3_SECRET_ACCESS_KEY:?set BACKUP_S3_SECRET_ACCESS_KEY}"
export RCLONE_CONFIG_OFFSITE_TYPE=s3
export RCLONE_CONFIG_OFFSITE_PROVIDER=Other
export RCLONE_CONFIG_OFFSITE_ENDPOINT="$BACKUP_S3_ENDPOINT"
export RCLONE_CONFIG_OFFSITE_REGION="${BACKUP_S3_REGION:-}"
export RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID="$BACKUP_S3_ACCESS_KEY_ID"
export RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY="$BACKUP_S3_SECRET_ACCESS_KEY"
# The bucket is the owner's to make; these keys need not be allowed to create one.
export RCLONE_CONFIG_OFFSITE_NO_CHECK_BUCKET=true
remote="offsite:$BACKUP_S3_BUCKET"
parts() { printf '%s\n' "keep-$1.pgdump.age" "objects-$1.tar.age"; }

case "${1:-}" in
  send)
    stamp="${2:?usage: keep-offsite send <stamp> <keep days>}"
    keep_days="${3:?usage: keep-offsite send <stamp> <keep days>}"
    rclone copy /backups "$remote" --files-from <(parts "$stamp")
    # Both parts must be there whole before anything older is removed.
    for part in $(parts "$stamp"); do
      rclone lsf "$remote/$part" | grep -qx "$part" \
        || { echo "the off-site bucket does not hold $part" >&2; exit 1; }
    done
    rclone delete "$remote" --include '*.age' --min-age "${keep_days}d"
    ;;
  fetch)
    stamp="${2:?usage: keep-offsite fetch <stamp>}"
    rclone copy "$remote" /backups --files-from <(parts "$stamp")
    for part in $(parts "$stamp"); do
      [ -s "/backups/$part" ] \
        || { echo "the off-site bucket holds no $part" >&2; exit 1; }
    done
    ;;
  list)
    rclone lsf "$remote" --include '*.age'
    ;;
  *)
    echo "usage: keep-offsite send <stamp> <keep days> | fetch <stamp> | list" >&2
    exit 1
    ;;
esac
