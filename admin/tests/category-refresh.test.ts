import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  CATEGORIES_CHANGED_EVENT,
  notifyCategoriesChanged,
  onCategoriesChanged,
} from '../src/lib/category-events.ts';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => readFileSync(join(here, '..', rel), 'utf8');

// Regression coverage for "newly created categories do not appear in
// creation forms": category dropdowns must refetch fresh data and every
// category mutation must invalidate mounted consumers.

test('category change event helpers are safe to call', () => {
  assert.equal(typeof CATEGORIES_CHANGED_EVENT, 'string');
  assert.doesNotThrow(() => notifyCategoriesChanged());
  const unsub = onCategoriesChanged(() => {});
  assert.equal(typeof unsub, 'function');
  assert.doesNotThrow(() => unsub());
});

test('admin API client disables HTTP caching', () => {
  const src = read('src/lib/client-api.ts');
  assert.match(src, /cache:\s*'no-store'/);
});

test('category mutations notify listeners', () => {
  const src = read('src/app/(dashboard)/dashboard/knowledge/CategoriesPanel.tsx');
  const calls = src.match(/notifyCategoriesChanged\(\)/g) ?? [];
  // add-category flow, per-row save flow, and run() (remove) flow.
  assert.ok(calls.length >= 3, `expected >=3 notifications, found ${calls.length}`);
});

test('category consumers subscribe to change notifications', () => {
  for (const rel of [
    'src/app/(dashboard)/dashboard/knowledge/SystemsPanel.tsx',
    'src/app/(dashboard)/dashboard/guides/page.tsx',
  ]) {
    const src = read(rel);
    assert.match(src, /onCategoriesChanged/, `${rel} must subscribe to category changes`);
  }
});
