import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTheme, THEME_STORAGE_KEY, themeInitScript } from '../src/lib/theme.ts';

test('saved preference wins over OS preference', () => {
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('light', true), 'light');
});

test('falls back to OS preference when nothing is saved', () => {
  assert.equal(resolveTheme(null, true), 'dark');
  assert.equal(resolveTheme(undefined, false), 'light');
  assert.equal(resolveTheme('bogus', true), 'dark');
});

test('init script references the storage key and dark class', () => {
  assert.ok(themeInitScript.includes(THEME_STORAGE_KEY));
  assert.ok(themeInitScript.includes('prefers-color-scheme: dark'));
  assert.ok(themeInitScript.includes("classList.toggle('dark'"));
});
