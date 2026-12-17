import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidProxyPath } from '../src/lib/proxy-path.ts';

test('accepts normal API paths', () => {
  assert.equal(isValidProxyPath(['admin', 'vehicles', 'brands']), true);
  assert.equal(isValidProxyPath(['auth', 'me']), true);
  assert.equal(
    isValidProxyPath(['admin', 'assistance-requests', 'abc-123', 'status']),
    true,
  );
});

test('rejects dot segments', () => {
  assert.equal(isValidProxyPath(['..']), false);
  assert.equal(isValidProxyPath(['.']), false);
  assert.equal(isValidProxyPath(['admin', '..', 'vehicles']), false);
  assert.equal(isValidProxyPath(['admin', '.', 'stats']), false);
});

test('rejects embedded separators and backslashes', () => {
  assert.equal(isValidProxyPath(['admin/vehicles']), false);
  assert.equal(isValidProxyPath(['admin\\vehicles']), false);
  assert.equal(isValidProxyPath(['..\\admin']), false);
});

test('rejects percent signs and control characters', () => {
  assert.equal(isValidProxyPath(['%2e%2e']), false);
  assert.equal(isValidProxyPath(['admin%2fvehicles']), false);
  assert.equal(isValidProxyPath(['bad\tsegment']), false);
});

test('rejects empty segments', () => {
  assert.equal(isValidProxyPath(['']), false);
  assert.equal(isValidProxyPath(['admin', '']), false);
});
