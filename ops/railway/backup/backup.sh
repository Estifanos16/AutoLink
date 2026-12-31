#!/usr/bin/env bash
set -euo pipefail

TS="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP="/tmp/autolink-${TS}.dump"
KEY="backups/autolink-${TS}.dump"

echo "[backup] starting pg_dump (custom format)"
pg_dump "$DATABASE_URL" -Fc -f "$DUMP"
SIZE=$(stat -c%s "$DUMP")
echo "[backup] dump size: ${SIZE} bytes"

# Integrity check: custom-format dump must have a readable TOC.
ENTRIES=$(pg_restore -l "$DUMP" | grep -cE '^(;|[0-9]+; )' || true)
echo "[backup] TOC entries: ${ENTRIES}"
if [ "${ENTRIES}" -lt 1 ]; then
  echo "[backup] ERROR: dump TOC is empty, refusing to upload"
  exit 1
fi

export AWS_EC2_METADATA_DISABLED=true
aws --endpoint-url "$S3_ENDPOINT" s3 cp "$DUMP" "s3://${BUCKET_NAME}/${KEY}" \
  --region "${AWS_REGION:-ams}"

echo "[backup] verifying remote object size"
REMOTE=$(aws --endpoint-url "$S3_ENDPOINT" s3 ls "s3://${BUCKET_NAME}/${KEY}" \
  --region "${AWS_REGION:-ams}" | awk '{print $3}')
if [ "${REMOTE}" != "${SIZE}" ]; then
  echo "[backup] ERROR: remote size ${REMOTE} != local ${SIZE}"
  exit 1
fi

echo "[backup] DONE s3://${BUCKET_NAME}/${KEY} (${SIZE} bytes, ${ENTRIES} TOC entries)"
