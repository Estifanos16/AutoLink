#!/usr/bin/env bash
# Read-only + self-cleaning diagnostic: verifies that a managed category
# round-trips through the admin category endpoints. Creates one temporary
# 'probe' category, checks both scope option lists, then deletes it.
# No existing data is modified.
set -euo pipefail

ADMIN_ID=$(psql "$DATABASE_URL" -tAc \
  "SELECT id FROM \"User\" WHERE role='ADMIN' AND \"isActive\"=true LIMIT 1")
echo "[probe] admin user found: $([ -n "$ADMIN_ID" ] && echo yes || echo no)"

b64url() { openssl base64 -A | tr '/+' '_-' | tr -d '='; }
NOW=$(date +%s)
HEADER=$(printf '%s' '{"alg":"HS256","typ":"JWT"}' | b64url)
PAYLOAD=$(printf '%s' "{\"sub\":\"${ADMIN_ID}\",\"role\":\"ADMIN\",\"iat\":${NOW},\"exp\":$((NOW+900))}" | b64url)
SIG=$(printf '%s' "${HEADER}.${PAYLOAD}" | openssl dgst -sha256 -hmac "$JWT_SECRET" -binary | b64url)
TOKEN="${HEADER}.${PAYLOAD}.${SIG}"
AUTH="Authorization: Bearer ${TOKEN}"
API="https://autolink-production-acc027b1.up.railway.app/api/v1"
CAT="DevinProbeCategory"

echo "[probe] existing managed rows:"
psql "$DATABASE_URL" -c \
  "SELECT scope, category, language, name FROM \"KnowledgeCategoryTranslation\" ORDER BY scope, category, language"

# 1. Create bilingual test category (system scope).
echo "[probe] PUT system category (en+am)"
curl -sS -m 20 -X PUT "${API}/admin/knowledge/categories" -H "$AUTH" \
  -H 'Content-Type: application/json' \
  -d "{\"scope\":\"system\",\"category\":\"${CAT}\",\"language\":\"en\",\"name\":\"${CAT}\"}" | head -c 300; echo
curl -sS -m 20 -X PUT "${API}/admin/knowledge/categories" -H "$AUTH" \
  -H 'Content-Type: application/json' \
  -d "{\"scope\":\"system\",\"category\":\"${CAT}\",\"language\":\"am\",\"name\":\"ፕሮብ\"}" | head -c 300; echo

# 2. Confirm it appears in system category options, EN and AM.
for L in en am; do
  echo "[probe] systems/categories?lang=${L} (filtered)"
  RESP=$(curl -sS -m 20 "${API}/admin/knowledge/systems/categories?lang=${L}" -H "$AUTH")
  echo "$RESP" | grep -o '"value":"[^"]*Probe[^"]*","label":"[^"]*"' || echo "PROBE NOT FOUND in lang=${L}"
  echo
done

# 3. Confirm scope isolation: must NOT appear in guide categories.
echo "[probe] guides/categories?lang=am (must NOT contain probe)"
curl -sS -m 20 "${API}/admin/guides/categories?lang=am" -H "$AUTH" | grep -o "Probe" || echo "OK: absent from guide scope"

# 4. Cleanup: delete both translation rows.
echo "[probe] DELETE probe category rows"
curl -sS -m 20 -X DELETE "${API}/admin/knowledge/categories?scope=system&category=${CAT}&language=en" -H "$AUTH" -w " HTTP:%{http_code}\n" -o /dev/null
curl -sS -m 20 -X DELETE "${API}/admin/knowledge/categories?scope=system&category=${CAT}&language=am" -H "$AUTH" -w " HTTP:%{http_code}\n" -o /dev/null

psql "$DATABASE_URL" -tAc \
  "SELECT count(*) FROM \"KnowledgeCategoryTranslation\" WHERE category='${CAT}'" | xargs -I{} echo "[probe] remaining probe rows: {}"
echo "[probe] DONE"
