# AutoLink Starter Datasets

Import-ready CSV files for the Global Automotive Database. See
`dataset-sources.md` for provenance, licensing and contribution rules.

## Files

| File | Import entity type | Rows |
|---|---|---|
| `vehicle-brands.csv` | `vehicle-brands` | 12 brands |
| `vehicle-models.csv` | `vehicle-models` | 19 models |
| `vehicle-generations.csv` | `vehicle-generations` | 24 generations |
| `vehicle-configurations.csv` | `vehicle-configurations` | 34 configurations |
| `systems.csv` | `systems` | 13 systems |
| `components.csv` | `components` | 40 components |
| `procedures.csv` | `procedures` | 8 maintenance procedures (unpublished) |
| `problems.csv` | `problems` | 9 common problems (unpublished) |
| `media.template.csv` | `media` | template only |
| `guides.template.csv` | `guides` | template only |

## Import order (dependencies matter)

1. `vehicle-brands.csv`
2. `vehicle-models.csv` (requires brands)
3. `vehicle-generations.csv` (requires models)
4. `vehicle-configurations.csv` (requires models; optional generation refs)
5. `systems.csv`
6. `components.csv` (requires systems)
7. `procedures.csv` (requires systems/components/vehicles — optional refs)
8. `problems.csv` (same)
9. `guides.csv` (requires vehicles — optional)
10. `media.csv`

## How to import

### Option A — Admin dashboard (recommended)

1. Log in to the admin dashboard as an Admin.
2. Open **Imports** in the sidebar.
3. Select the entity type, choose the matching CSV file, and click
   **Validate (dry run)** first.
4. Review the counts and per-row errors, then run the real import.
5. Repeat for each file in the order above.

### Option B — API

```bash
curl -X POST "$API_URL/api/v1/admin/imports" \
  -H "Authorization: Bearer $ADMIN_JWT" \
  -F "entityType=vehicle-brands" \
  -F "file=@datasets/vehicle-brands.csv" \
  -F "dryRun=true"
```

Then re-run with `dryRun=false` (or omit `dryRun`). JSON bodies are also
accepted: `{ "entityType": "...", "data": [ { ...record... } ] }`.

Supported query/body flags:

- `dryRun` — validate and report without writing.
- `updateExisting` — update matching records instead of skipping them.
  Default is `false` (duplicates are skipped — imports are safe to re-run).

## Bilingual content (English + Amharic)

Knowledge entities (`systems`, `components`, `procedures`, `problems`,
`guides`, `media`) accept Amharic translations via extra columns named
`<field>Am` (e.g. `nameAm`, `titleAm`, `summaryAm`, `contentAm`).
`<field>_am` is also accepted for compatibility with common CSV
conventions.

- Base columns stay English; `<field>Am` values are stored as the
  entity's Amharic translation. They are never used as fallback content.
- UTF-8 encoding is required for Amharic text. Save CSVs as UTF-8
  (with or without BOM — both are handled).
- List fields (e.g. `possibleCauses`, `safetyWarnings`) use the same
  separator as the base columns (semicolons) in their `...Am` column.
- Amharic columns are optional — rows without them import as
  English-only content and remain editable later in the dashboard.
- `updateExisting` updates the English base fields; Amharic columns on
  an existing record update only the fields present in that row.
- `categoryAm` / `category_am` (systems and guides only) set the shared
  category display name — one Amharic label per canonical English
  category, managed under Knowledge → Categories in the dashboard.
- See `guides.template.csv` and `media.template.csv` for examples.
- Vehicle taxonomy files (brands/models/generations/configurations) are
  not localized — they are shared across languages.

## What happens on import

- Records are validated per row; failures are reported with row numbers and
  never abort the batch.
- Duplicates are detected by natural keys (brand name, `brandId+model name`,
  `modelId+generation name`, `system+component name`, procedure/problem title,
  guide slug, media URL) and **skipped**, never silently overwritten.
- `procedures`, `problems` and `guides` are created **unpublished**
  (`isPublished=false`). Review and publish them in the Admin dashboard before
  drivers see them.
- Every run creates an `ImportBatch` record with counts, errors, source,
  license and attribution — visible under **Imports → history**.

## After importing

- Review generations/configurations for correctness (chassis codes and model
  years vary by market).
- Fill in maintenance intervals only from verified vehicle-specific sources.
- Link procedures/problems/guides to additional vehicles where appropriate.
- Add media entries only from sources with a recorded license/attribution.
