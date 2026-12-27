import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAV_GROUPS, visibleNavGroups, pageTitleFor, isGroupExpanded } from '../src/lib/nav.ts';

test('navigation groups only contain implemented routes', () => {
  for (const group of NAV_GROUPS) {
    assert.ok(group.items.length > 0, group.label);
    for (const item of group.items) {
      assert.ok(item.href.startsWith('/dashboard'), item.href);
      assert.ok(item.label.length > 0);
    }
  }
});

test('owner-only items are hidden from non-owners', () => {
  const groups = visibleNavGroups(false);
  const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
  assert.ok(!hrefs.includes('/dashboard/admins'));
  // Empty groups are removed entirely.
  assert.ok(!groups.some((g) => g.label === 'Administration'));
});

test('owner sees admin management', () => {
  const groups = visibleNavGroups(true);
  const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
  assert.ok(hrefs.includes('/dashboard/admins'));
});

test('pageTitleFor resolves titles and breadcrumbs', () => {
  assert.deepEqual(pageTitleFor('/dashboard'), { title: 'Overview', group: 'Main' });
  assert.deepEqual(pageTitleFor('/dashboard/knowledge'), {
    title: 'Systems & Components',
    group: 'Knowledge Management',
  });
  assert.deepEqual(pageTitleFor('/dashboard/vehicle-data'), {
    title: 'Vehicle Data',
    group: 'Vehicle Management',
  });
});

test('pageTitleFor uses longest prefix match', () => {
  const res = pageTitleFor('/dashboard/guides/some-guide');
  assert.equal(res.title, 'Guides');
});

test('pageTitleFor falls back for unknown paths', () => {
  assert.deepEqual(pageTitleFor('/nonexistent'), { title: 'Dashboard', group: null });
});

test('isGroupExpanded keeps the active group open', () => {
  const closed = new Set(['Main', 'Administration']);
  assert.equal(isGroupExpanded(closed, 'Main', true), true);
  assert.equal(isGroupExpanded(closed, 'Administration', false), false);
  assert.equal(isGroupExpanded(new Set(), 'Main', false), true);
});
