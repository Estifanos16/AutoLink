# AutoLink Multilingual Architecture

AutoLink supports English (`en`) and Amharic (`am`) across the admin console,
the driver mobile app, and the backend API. The design keeps four concerns
separate:

1. **Interface translation** — static UI strings (navigation, buttons, labels,
   validation messages) live in centralized dictionaries per app.
2. **Dynamic content translation** — automotive knowledge entered by admins is
   stored per language in the database and served by the API.
3. **System language preference** — the signed-in user's account-level
   preference (`User.preferredLanguage`), mirrored locally for fast startup.
4. **Content language override** — a per-screen, per-item language choice that
   never modifies the account preference.

No machine translation is used anywhere; admins enter every translation
manually.

## Supported languages

| Code | Language   | Native name |
| ---- | ---------- | ----------- |
| `en` | English    | English     |
| `am` | Amharic    | አማርኛ       |

`en` is the default. Additional languages (e.g. Afaan Oromo `om`) can be added
by extending the language registry and adding dictionary/translation rows —
no schema restructuring is required because translations are row-based.

## Database design

The base columns on each knowledge entity **are the English content**. This
keeps all existing rows valid, preserves IDs/slugs/relations, and requires no
data backfill.

Non-default languages are stored in per-entity translation tables:

| Translation table                  | Localized fields                                                        |
| ---------------------------------- | ------------------------------------------------------------------------ |
| `VehicleSystemTranslation`         | `name`, `description`                                                  |
| `VehicleComponentTranslation`      | `name`, `description`, `purpose`, `location`                             |
| `GuideTranslation`                 | `title`, `summary`, `content`                                            |
| `MaintenanceProcedureTranslation`  | `title`, `summary`, `content`, `safetyNotes`                             |
| `VehicleProblemTranslation`        | `title`, `summary`, `symptoms`, `possibleCauses`, `diagnosticSteps`, `repairGuidance`, `safetyWarnings` |
| `MediaAssetTranslation`            | `title`, `description`, `altText`                                        |
| `KnowledgeCategoryTranslation`     | category display `name` (keyed by `scope` + canonical `category`)       |

Each entity translation row is unique on `(ownerId, language)`. Array fields
use PostgreSQL `text[]`, matching the base tables.

### Category translations

`VehicleSystem.category` and `Guide.category` are shared classifications,
not per-record prose, so their labels live in
`KnowledgeCategoryTranslation` keyed by `(scope, category, language)` where
`scope` is `system` or `guide`. The stored `category` string remains the
canonical English value: it is the filter key, appears in `categoryKey` on
localized DTOs, and keeps IDs/relations unchanged. The `category` field on
public DTOs carries the resolved display label for the requested language,
falling back to the `en` row and then to the canonical string.

Category endpoints (`GET /knowledge/systems/categories`,
`GET /guides/categories`, and the admin equivalents) return
`{ value, label, language }` options; clients filter by `value` and render
`label`. Admins manage names via `GET/PUT/DELETE
/admin/knowledge/categories` and the dashboard's Categories tab. CSV
imports accept `categoryAm`/`category_am` columns for both systems and
guides.

### Why translation tables (not JSONB or duplicated columns)

- Type safety and per-field validation via Prisma.
- Efficient `where` clauses for searching translations.
- Adding a language requires zero migrations — only new rows.
- English stays canonical on the base row; a missing translation can never
  corrupt the source content.

### Resolution rules (public API)

1. Client selects a language via `?lang=` query parameter or the
   `Accept-Language` header. Invalid/unsupported values are rejected (`400`).
2. If a translation row exists for the requested language, its fields overlay
   the base (English) fields **per field** — a partially translated record
   still shows English for untranslated fields.
3. If no translation exists at all, the English base content is returned.
4. Every localized response includes:
   - `language` — the language of the returned content (may differ from the
     requested language after fallback).
   - `availableLanguages` — languages that have content (`en` is always
     present for published entities).
   Clients use these to render a "translation unavailable" notice.

### User preference

`User.preferredLanguage` defaults to `'en'` and is validated against the
supported-language list. It is returned by `/auth/me`, accepted at
registration, and updatable via `PATCH /auth/me`.

## API conventions

- Language selection: `?lang=am` query parameter, falling back to the
  `Accept-Language` request header, then to `en`.
- Older clients that send neither continue to receive English — fully
  backward compatible.
- Admin endpoints return the full entity **plus** a `translations` array so
  the admin UI can edit every language. Admin writes accept a
  `translations` object keyed by language code; the default language (`en`)
  is written to the base columns and is rejected inside `translations`.

## Client architecture

### Admin (Next.js)

- `src/lib/i18n/` — `LocaleProvider`, `useI18n()` hook, `en`/`am` dictionaries.
- Preference precedence: account preference (from `/auth/me`) →
  `localStorage('autolink-admin-lang')` → `en`.
- The header language selector updates the UI instantly, persists locally,
  and PATCHes the account preference (failures are non-fatal and retried on
  next change).
- Content forms use English/አማርኛ tabs; each tab edits an independent field
  set so switching tabs never loses input.

### Mobile (Expo)

- `src/lib/i18n/` — `LanguageProvider`, `useI18n()` hook, `en`/`am`
  dictionaries, `LANGUAGES`/`LANGUAGE_LABELS` constants.
- The API client sends `Accept-Language` automatically; detail screens may
  pass an explicit `lang` for the per-content override.
- Registration includes a language selector whose choice is submitted as
  `preferredLanguage` and applied to the UI immediately.
- Settings → Language updates the account preference and local storage.
- Per-content language selectors live on detail screens only; they fetch
  with an explicit `lang` and reset to the system language on the next item.

## Admin workflow for bilingual content

1. Sign in and pick a dashboard language from the header selector (or
   Settings). This only changes the interface language.
2. Open a knowledge entity (system, component, guide, procedure, problem,
   media) or use bulk entry.
3. Each form shows **English** and **አማርኛ** tabs/sections. Fill in both;
   fields are independent so switching tabs never loses input.
4. Leave a translation field empty to keep the English fallback for that
   field — partially translated records are valid.
5. Bulk/CSV imports accept `*Am` / `*_am` column suffixes alongside the
   English columns; see the dataset README for templates.
6. Category names are managed centrally in Knowledge → Categories: pick the
   scope (systems or guides), add the canonical English name, and fill in
   the Amharic name. The same Amharic label is shared by every record using
   that category.

Existing English-only records stay published and editable; missing
Amharic translations never unpublish content.

## Typography

Amharic (Ethiopic) glyphs are covered by the platform default fonts on
Android, iOS and desktop browsers (Noto Sans Ethiopic / system fallback). UI
layouts avoid fixed-width truncation of translated labels; RTL is not
required (Amharic is LTR).
