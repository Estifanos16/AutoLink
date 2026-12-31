import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { managedCategoryLabel } from '../src/lib/category-label.ts';

const here = dirname(fileURLToPath(import.meta.url));

const row = {
  category: 'trial-2',
  translations: [
    { language: 'en', name: 'trial 2' },
    { language: 'am', name: 'የሙከራ ምድብ' },
  ],
};

test('shows the Amharic name when dashboard language is am', () => {
  assert.equal(managedCategoryLabel(row, 'am'), 'የሙከራ ምድብ');
});

test('shows the English name when dashboard language is en', () => {
  assert.equal(managedCategoryLabel(row, 'en'), 'trial 2');
});

test('falls back to English when the requested translation is missing', () => {
  const enOnly = { category: 'Solo', translations: [{ language: 'en', name: 'Solo EN' }] };
  assert.equal(managedCategoryLabel(enOnly, 'am'), 'Solo EN');
});

test('falls back to the canonical value when no translations exist', () => {
  const bare = { category: 'Bare', translations: [] };
  assert.equal(managedCategoryLabel(bare, 'am'), 'Bare');
  assert.equal(managedCategoryLabel(bare, 'en'), 'Bare');
});

test('CategoriesPanel renders the localized label and keeps the canonical key', () => {
  const src = readFileSync(
    join(here, '..', 'src', 'app', '(dashboard)', 'dashboard', 'knowledge', 'CategoriesPanel.tsx'),
    'utf8',
  );
  assert.match(src, /managedCategoryLabel\(row, lang\)/);
  assert.match(src, /\{row\.category\}/);
  // The editing drafts must still key off the canonical category.
  assert.match(src, /drafts\[row\.category\]/);
});
