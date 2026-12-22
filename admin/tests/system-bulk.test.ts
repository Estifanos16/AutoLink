import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  autoSlugsFor,
  buildBulkDrafts,
  parsePipeList,
  slugify,
  splitPipeEntries,
  SLUG_PATTERN,
} from '../src/lib/system-bulk.ts';

// ---------- slugify ----------

test('slugify converts normal names to kebab-case', () => {
  assert.equal(slugify('Engine'), 'engine');
  assert.equal(slugify('Braking System'), 'braking-system');
  assert.equal(slugify('HVAC System'), 'hvac-system');
});

test('slugify handles punctuation and repeated separators', () => {
  assert.equal(slugify('ABS (Anti-lock Brakes)'), 'abs-anti-lock-brakes');
  assert.equal(slugify('Engine---Management'), 'engine-management');
  assert.equal(slugify('  Engine  '), 'engine');
});

test('slugify strips leading/trailing hyphens and special chars', () => {
  assert.equal(slugify('!!Engine!!'), 'engine');
  assert.equal(slugify('Turbo & Super'), 'turbo-super');
});

test('generated slugs satisfy the API slug pattern', () => {
  for (const name of ['Engine', 'Braking System', 'A/C & Heating', '4WD System']) {
    assert.match(slugify(name), SLUG_PATTERN, name);
  }
});

// ---------- parsing ----------

test('parsePipeList splits on pipes and trims', () => {
  assert.deepEqual(parsePipeList(' Engine | Transmission |Braking System '), [
    'Engine',
    'Transmission',
    'Braking System',
  ]);
});

test('parsePipeList drops empty entries', () => {
  assert.deepEqual(parsePipeList('Engine || Transmission |'), ['Engine', 'Transmission']);
  assert.deepEqual(parsePipeList('   '), []);
});

test('splitPipeEntries keeps positions for empty entries', () => {
  assert.deepEqual(splitPipeEntries('a |  | c'), ['a', '', 'c']);
});

// ---------- buildBulkDrafts pairing ----------

test('pairs names, slugs and descriptions by position', () => {
  const res = buildBulkDrafts(
    'Engine | Transmission | Braking System',
    'engine | transmission | braking-system',
    'Controls engine operation, including fuel and air. | Transfers power to the wheels. | Controls vehicle speed and stopping.',
    'Powertrain',
    [],
  );
  assert.equal(res.errors.length, 0);
  assert.equal(res.drafts.length, 3);
  assert.equal(res.drafts[0].name, 'Engine');
  assert.equal(res.drafts[0].description, 'Controls engine operation, including fuel and air.');
  assert.equal(res.drafts[1].name, 'Transmission');
  assert.equal(res.drafts[2].slug, 'braking-system');
});

test('commas inside descriptions are preserved', () => {
  const res = buildBulkDrafts('Engine', 'engine', 'Does things, including fuel, air, and more.', 'Cat', []);
  assert.equal(res.errors.length, 0);
  assert.equal(res.drafts[0].description, 'Does things, including fuel, air, and more.');
});

test('empty descriptions field means no descriptions', () => {
  const res = buildBulkDrafts('Engine | HVAC', 'engine | hvac', '', 'Cat', []);
  assert.equal(res.errors.length, 0);
  assert.equal(res.descriptionsEmpty, true);
  assert.equal(res.drafts[0].description, null);
  assert.equal(res.drafts[1].description, null);
});

test('mismatched description count produces an error', () => {
  const res = buildBulkDrafts('A | B | C', 'a | b | c', 'only one', 'Cat', []);
  assert.ok(res.errors.some((e) => e.field === 'descriptions'));
});

test('mismatched slug count produces an error', () => {
  const res = buildBulkDrafts('A | B', 'a', '', 'Cat', []);
  assert.ok(res.errors.some((e) => e.field === 'slugs'));
});

test('empty name entries are ignored and counted', () => {
  const res = buildBulkDrafts('Engine || HVAC |', 'engine | hvac', '', 'Cat', []);
  assert.equal(res.drafts.length, 2);
  assert.equal(res.ignoredEmptyNames, 2);
});

// ---------- validation ----------

test('requires at least one name', () => {
  const res = buildBulkDrafts('', '', '', 'Cat', []);
  assert.ok(res.errors.some((e) => e.field === 'names'));
  assert.equal(res.drafts.length, 0);
});

test('requires a category', () => {
  const res = buildBulkDrafts('Engine', 'engine', '', '  ', []);
  assert.ok(res.errors.some((e) => e.field === 'category'));
});

test('detects duplicate names within the batch', () => {
  const res = buildBulkDrafts('Engine | Engine', 'engine | engine-2', '', 'Cat', []);
  assert.ok(res.errors.some((e) => e.field === 'names' && e.message.includes('Duplicate name')));
});

test('detects duplicate slugs within the batch', () => {
  const res = buildBulkDrafts('Engine | Motor', 'engine | engine', '', 'Cat', []);
  assert.ok(res.errors.some((e) => e.field === 'slugs' && e.message.includes('Duplicate slug')));
});

test('detects empty and invalid slugs', () => {
  const res = buildBulkDrafts('Engine | Motor', 'engine | BAD SLUG!', '', 'Cat', []);
  assert.ok(res.errors.some((e) => e.field === 'slugs' && e.index === 1));

  const empty = buildBulkDrafts('Engine | Motor', 'engine |', '', 'Cat', []);
  assert.ok(empty.errors.some((e) => e.field === 'slugs' && e.message.includes('empty')));
});

test('detects conflicts with existing systems', () => {
  const existing = [
    { name: 'Engine', slug: 'engine' },
    { name: 'HVAC', slug: 'hvac' },
  ];
  const res = buildBulkDrafts('Engine | New System', 'engine | new-system', '', 'Cat', existing);
  assert.ok(res.errors.some((e) => e.field === 'names' && e.message.includes('already exists')));

  const slugConflict = buildBulkDrafts('New System', 'hvac', '', 'Cat', existing);
  assert.ok(slugConflict.errors.some((e) => e.field === 'slugs' && e.message.includes('already used')));
});

// ---------- autoSlugsFor / manual edits ----------

test('autoSlugsFor preserves manual slug overrides by index', () => {
  const names = ['Engine', 'Transmission', 'Braking System'];
  const slugs = autoSlugsFor(names, { 1: 'gearbox' });
  assert.deepEqual(slugs, ['engine', 'gearbox', 'braking-system']);
});

test('autoSlugsFor keeps an intentionally emptied slug', () => {
  const slugs = autoSlugsFor(['Engine', 'Motor'], { 0: '' });
  assert.deepEqual(slugs, ['', 'motor']);
});

test('autoSlugsFor ignores overrides outside the name range', () => {
  const slugs = autoSlugsFor(['Engine'], { 3: 'stale' });
  assert.deepEqual(slugs, ['engine']);
});
