// Pure helpers for the pipe-separated bulk system creation form.
// Kept free of React/Next imports so it can be unit tested with node:test.

export const BULK_SEPARATOR = '|';

// Same kebab-case rule enforced by the API (systemCreateSchema.slug).
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const MAX_BULK_SYSTEMS = 100;

/** Split on `|` keeping empty entries so positions stay aligned. */
export function splitPipeEntries(text: string): string[] {
  return text.split(BULK_SEPARATOR).map((entry) => entry.trim());
}

/** Split on `|`, trim entries and drop empty ones. */
export function parsePipeList(text: string): string[] {
  return splitPipeEntries(text).filter((entry) => entry.length > 0);
}

/**
 * Convert a display name into a kebab-case slug.
 * Mirrors the convention already used by the single-system form:
 * lowercase, runs of non [a-z0-9] become a single hyphen, edge hyphens removed.
 */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export interface BulkSystemDraft {
  name: string;
  slug: string;
  description: string | null;
}

export type BulkField = 'names' | 'slugs' | 'descriptions' | 'category' | 'form';

export interface BulkValidationError {
  field: BulkField;
  /** Zero-based record index when the error belongs to a single row. */
  index?: number;
  message: string;
}

export interface BulkParseResult {
  drafts: BulkSystemDraft[];
  /** Number of empty `|`-separated segments ignored in the names field. */
  ignoredEmptyNames: number;
  /** True when the descriptions field was left completely empty. */
  descriptionsEmpty: boolean;
  errors: BulkValidationError[];
}

/**
 * Pair pipe-separated names, slugs and descriptions by position.
 * Drafts are always produced (slugs/descriptions may be empty strings/null)
 * so the preview can render even while validation errors are shown.
 */
export function buildBulkDrafts(
  namesText: string,
  slugsText: string,
  descriptionsText: string,
  category: string,
  existing: { name: string; slug: string }[],
): BulkParseResult {
  const nameEntries = splitPipeEntries(namesText);
  const names = nameEntries.filter((entry) => entry.length > 0);
  const ignoredEmptyNames = nameEntries.length - names.length;

  const slugEntries = splitPipeEntries(slugsText);
  const descriptionsEmpty = descriptionsText.trim().length === 0;
  const descriptionEntries = descriptionsEmpty
    ? []
    : splitPipeEntries(descriptionsText);

  const drafts: BulkSystemDraft[] = names.map((name, i) => {
    const descEntry = descriptionsEmpty ? '' : (descriptionEntries[i] ?? '');
    return {
      name,
      slug: slugEntries[i] ?? '',
      description: descEntry.length > 0 ? descEntry : null,
    };
  });

  const errors = validateBulkDrafts(drafts, {
    slugCount: slugEntries.length,
    descriptionCount: descriptionsEmpty ? null : descriptionEntries.length,
    descriptionsProvided: !descriptionsEmpty,
    category,
    existing,
    maxRecords: MAX_BULK_SYSTEMS,
  });

  return { drafts, ignoredEmptyNames, descriptionsEmpty, errors };
}

interface ValidateOptions {
  slugCount: number;
  descriptionCount: number | null;
  descriptionsProvided: boolean;
  category: string;
  existing: { name: string; slug: string }[];
  maxRecords: number;
}

export function validateBulkDrafts(
  drafts: BulkSystemDraft[],
  options: ValidateOptions,
): BulkValidationError[] {
  const errors: BulkValidationError[] = [];
  const { slugCount, descriptionCount, descriptionsProvided, category, existing, maxRecords } =
    options;

  if (drafts.length === 0) {
    errors.push({ field: 'names', message: 'Add at least one system name.' });
    return errors;
  }
  if (drafts.length > maxRecords) {
    errors.push({
      field: 'names',
      message: `Too many systems: ${drafts.length} provided, maximum is ${maxRecords}.`,
    });
  }

  // Slugs must pair 1:1 with names.
  if (slugCount !== drafts.length) {
    errors.push({
      field: 'slugs',
      message: `Expected ${drafts.length} slug${drafts.length === 1 ? '' : 's'} (one per name) but found ${slugCount}.`,
    });
  }

  // Descriptions are optional as a whole, but must pair 1:1 when provided.
  if (descriptionsProvided && descriptionCount !== drafts.length) {
    errors.push({
      field: 'descriptions',
      message: `Expected ${drafts.length} description${drafts.length === 1 ? '' : 's'} (one per name) but found ${descriptionCount}. Commas are fine inside a description; only "|" separates entries.`,
    });
  }

  if (category.trim().length === 0) {
    errors.push({ field: 'category', message: 'Select a category.' });
  }

  const seenNames = new Set<string>();
  const seenSlugs = new Set<string>();
  const existingNames = new Set(existing.map((e) => e.name));
  const existingSlugs = new Set(existing.map((e) => e.slug));

  drafts.forEach((draft, i) => {
    if (seenNames.has(draft.name)) {
      errors.push({
        field: 'names',
        index: i,
        message: `Duplicate name "${draft.name}" within this batch.`,
      });
    }
    seenNames.add(draft.name);

    if (existingNames.has(draft.name)) {
      errors.push({
        field: 'names',
        index: i,
        message: `"${draft.name}" already exists.`,
      });
    }

    if (draft.slug.length === 0) {
      errors.push({
        field: 'slugs',
        index: i,
        message: `Slug for "${draft.name}" is empty.`,
      });
    } else if (!SLUG_PATTERN.test(draft.slug)) {
      errors.push({
        field: 'slugs',
        index: i,
        message: `Slug "${draft.slug}" must be lowercase kebab-case (letters, numbers and single hyphens).`,
      });
    } else if (seenSlugs.has(draft.slug)) {
      errors.push({
        field: 'slugs',
        index: i,
        message: `Duplicate slug "${draft.slug}" within this batch.`,
      });
    } else if (existingSlugs.has(draft.slug)) {
      errors.push({
        field: 'slugs',
        index: i,
        message: `Slug "${draft.slug}" is already used by an existing system.`,
      });
    }
    seenSlugs.add(draft.slug);
  });

  return errors;
}

/**
 * Build the slug list for the current names, preserving manually edited
 * slugs stored in `overrides` (keyed by record index).
 */
export function autoSlugsFor(
  names: string[],
  overrides: Record<number, string>,
): string[] {
  return names.map((name, i) => overrides[i] ?? slugify(name));
}
