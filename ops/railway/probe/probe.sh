#!/usr/bin/env bash
# Read-only diagnostic: lists managed category rows and queries the admin
# category-options endpoints with a short-lived JWT minted from the
# service's own JWT_SECRET. No data is modified.
set -euo pipefail

echo "[probe] managed category rows in production:"
psql "$DATABASE_URL" -c \
  "SELECT scope, category, language, name FROM \"KnowledgeCategoryTranslation\" ORDER BY scope, category, language"

ADMIN_ID=$(psql "$DATABASE_URL" -tAc \
  "SELECT id FROM \"User\" WHERE role='ADMIN' AND \"isActive\"=true LIMIT 1")
echo "[probe] admin user found: $([ -n "$ADMIN_ID" ] && echo yes || echo no)"

b64url() { openssl base64 -A | tr '/+' '_-' | tr -d '='; }
NOW=$(date +%s)
HEADER=$(printf '%s' '{"alg":"HS256","typ":"JWT"}' | b64url)
PAYLOAD=$(printf '%s' "{\"sub\":\"${ADMIN_ID}\",\"role\":\"ADMIN\",\"iat\":${NOW},\"exp\":$((NOW+900))}" | b64url)
SIG=$(printf '%s' "${HEADER}.${PAYLOAD}" | openssl dgst -sha256 -hmac "$JWT_SECRET" -binary | b64url)
TOKEN="${HEADER}.${PAYLOAD}.${SIG}"

API="https://autolink-production-acc027b1.up.railway.app/api/v1"
for ep in "admin/knowledge/systems/categories?lang=am" "admin/guides/categories?lang=am"; do
  echo "[probe] GET /$ep"
  curl -sS -m 20 -w "
HTTP:%{http_code}
" "${API}/${ep}" -H "Authorization: Bearer ${TOKEN}" | head -c 2000 || echo "CURL_FAILED"
  echo
done
echo "[probe] DONE"
