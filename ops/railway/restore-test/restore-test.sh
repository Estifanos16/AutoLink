#!/usr/bin/env bash
set -euo pipefail

KEY="${DUMP_KEY:?DUMP_KEY must be set}"
DB="restore_test"
DUMP="/tmp/restore-test.dump"
export AWS_EC2_METADATA_DISABLED=true

echo "[restore-test] downloading s3://${BUCKET_NAME}/${KEY}"
aws --endpoint-url "$S3_ENDPOINT" s3 cp "s3://${BUCKET_NAME}/${KEY}" "$DUMP" \
  --region "${AWS_REGION:-ams}"

echo "[restore-test] prod table count (baseline)"
PROD_TABLES=$(psql "$DATABASE_URL" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'")
echo "[restore-test] prod public tables: ${PROD_TABLES}"

echo "[restore-test] creating temporary database ${DB}"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -c "DROP DATABASE IF EXISTS ${DB}" \
  -c "CREATE DATABASE ${DB}"

BASE="${DATABASE_URL%/*}"
TARGET="${BASE}/${DB}"

echo "[restore-test] running pg_restore into ${DB}"
pg_restore --no-owner --no-privileges -d "$TARGET" "$DUMP"

echo "[restore-test] restored table count"
NEW_TABLES=$(psql "$TARGET" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'")
echo "[restore-test] restored public tables: ${NEW_TABLES}"

if [ "${NEW_TABLES}" != "${PROD_TABLES}" ]; then
  echo "[restore-test] ERROR: table count mismatch ${NEW_TABLES} != ${PROD_TABLES}"
  exit 1
fi

# Spot-check row counts on key tables.
for T in '"User"' '"VehicleBrand"' '"Guide"' '"VehicleSystem"'; do
  C=$(psql "$TARGET" -tAc "SELECT count(*) FROM ${T}")
  echo "[restore-test] ${T}: ${C} rows"
done

echo "[restore-test] dropping temporary database ${DB}"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "DROP DATABASE ${DB}"
echo "[restore-test] DONE"
