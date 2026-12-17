import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBodylessStatus } from '../src/lib/http.ts';

test('treats 204, 205 and 304 as bodyless', () => {
  assert.equal(isBodylessStatus(204), true);
  assert.equal(isBodylessStatus(205), true);
  assert.equal(isBodylessStatus(304), true);
});

test('treats normal statuses as having a body', () => {
  for (const status of [200, 201, 400, 401, 403, 404, 409, 500]) {
    assert.equal(isBodylessStatus(status), false, `status ${status}`);
  }
});
