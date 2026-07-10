#!/usr/bin/env bash
# Nightly SQLite backup. Add to crontab:  0 3 * * * /opt/beacon/deploy/backup.sh
# Optionally uploads to OCI Object Storage if the OCI CLI is configured
# (create a bucket named "beacon-backups" first).
set -euo pipefail

APP_DIR="/opt/beacon"
BACKUP_DIR="$APP_DIR/backups"
STAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

# Consistent snapshot even while the app is running (WAL mode)
sqlite3 "$APP_DIR/data/beacon.db" ".backup '$BACKUP_DIR/beacon-$STAMP.db'"
gzip "$BACKUP_DIR/beacon-$STAMP.db"

# Keep the last 14 local backups
ls -1t "$BACKUP_DIR"/beacon-*.db.gz | tail -n +15 | xargs -r rm --

# Optional: push to OCI Object Storage (free tier includes 20 GB)
if command -v oci >/dev/null 2>&1; then
  oci os object put \
    --bucket-name beacon-backups \
    --file "$BACKUP_DIR/beacon-$STAMP.db.gz" \
    --name "beacon-$STAMP.db.gz" || echo "OCI upload failed (local backup kept)"
fi

echo "Backup complete: beacon-$STAMP.db.gz"
