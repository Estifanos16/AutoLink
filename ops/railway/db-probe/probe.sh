#!/usr/bin/env bash
# Read-only: reports which knowledge records actually have saved translations.
set -euo pipefail
psql "$DATABASE_URL" <<'SQL'
\echo '=== System translations ==='
SELECT s.name AS system, s.slug, t.language, t.name AS translated_name
FROM "VehicleSystem" s
LEFT JOIN "VehicleSystemTranslation" t ON t."systemId" = s.id
ORDER BY s.name, t.language;
\echo '=== Component translation counts ==='
SELECT c.name, count(t.id) AS translations
FROM "VehicleComponent" c
LEFT JOIN "VehicleComponentTranslation" t ON t."componentId" = c.id
GROUP BY c.name ORDER BY c.name;
\echo '=== am-translation row counts per entity ==='
SELECT 'procedure' AS kind, count(*) AS am_rows FROM "MaintenanceProcedureTranslation" WHERE language='am'
UNION ALL SELECT 'problem', count(*) FROM "VehicleProblemTranslation" WHERE language='am'
UNION ALL SELECT 'media', count(*) FROM "MediaAssetTranslation" WHERE language='am'
UNION ALL SELECT 'guide', count(*) FROM "GuideTranslation" WHERE language='am'
UNION ALL SELECT 'system', count(*) FROM "VehicleSystemTranslation" WHERE language='am'
UNION ALL SELECT 'component', count(*) FROM "VehicleComponentTranslation" WHERE language='am';
SQL
