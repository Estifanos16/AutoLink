import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

// Regression test for the production 405 on /api/proxy/admin/knowledge/categories.
// Next.js returns 405 for any HTTP method a route handler does not export,
// so every method the admin UI sends through /api/proxy must be exported.
// The route module cannot be imported under plain node --test (it depends on
// next/* specifiers), so this asserts the export surface from source.

const here = dirname(fileURLToPath(import.meta.url));
const routePath = join(here, '..', 'src', 'app', 'api', 'proxy', '[...path]', 'route.ts');
const source = readFileSync(routePath, 'utf8');

const METHODS_USED_BY_UI = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

test('proxy route exports every HTTP method used by the admin UI', () => {
  const exportBlock = source.match(/export\s*\{([\s\S]*?)\};/);
  assert.ok(exportBlock, 'route.ts must have an export block');
  for (const method of METHODS_USED_BY_UI) {
    assert.match(
      exportBlock[1],
      new RegExp(`proxy as ${method}\\b`),
      `missing export for ${method} — requests will fail with 405`,
    );
  }
});

test('client API helper supports PUT requests', () => {
  const clientApiPath = join(here, '..', 'src', 'lib', 'client-api.ts');
  const clientApi = readFileSync(clientApiPath, 'utf8');
  assert.match(clientApi, /'PUT'/);
});
