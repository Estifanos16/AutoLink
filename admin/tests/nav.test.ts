import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NAV_GROUPS, visibleNavGroups, pageTitleFor, isGroupExpanded } from '../src/lib/nav.ts';

test('navigation groups only contain implemented routes', () => {
  for (const group of NAV_GROUPS) {
    assert.ok(group.items.length > 0, group.labelKey);
    for (const item of group.items) {
      assert.ok(item.href.startsWith('/dashboard'), item.href);
      assert.ok(item.labelKey.startsWith('nav.items.'), item.labelKey);
    }
  }
});

test('owner-only items are hidden from non-owners', () => {
  const groups = visibleNavGroups(false);
  const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
  assert.ok(!hrefs.includes('/dashboard/admins'));
  // Empty groups are removed entirely.
  assert.ok(!groups.some((g) => g.labelKey === 'nav.groups.administration'));
});

test('owner sees admin management', () => {
  const groups = visibleNavGroups(true);
  const hrefs = groups.flatMap((g) => g.items.map((i) => i.href));
  assert.ok(hrefs.includes('/dashboard/admins'));
});

test('pageTitleFor resolves titles and breadcrumbs', () => {
  assert.deepEqual(pageTitleFor('/dashboard'), {
    titleKey: 'nav.overview',
    groupKey: 'nav.groups.main',
  });
  assert.deepEqual(pageTitleFor('/dashboard/knowledge'), {
    titleKey: 'nav.items.knowledge',
    groupKey: 'nav.groups.knowledgeManagement',
  });
  assert.deepEqual(pageTitleFor('/dashboard/vehicle-data'), {
    titleKey: 'nav.items.vehicleData',
    groupKey: 'nav.groups.vehicleManagement',
  });
});

test('pageTitleFor uses longest prefix match', () => {
  const res = pageTitleFor('/dashboard/guides/some-guide');
  assert.equal(res.titleKey, 'nav.items.guides');
});

test('pageTitleFor falls back for unknown paths', () => {
  assert.deepEqual(pageTitleFor('/nonexistent'), {
    titleKey: 'nav.items.dashboard',
    groupKey: null,
  });
});

test('isGroupExpanded keeps the active group open', () => {
  const closed = new Set(['nav.groups.main', 'nav.groups.administration']);
  assert.equal(isGroupExpanded(closed, 'nav.groups.main', true), true);
  assert.equal(isGroupExpanded(closed, 'nav.groups.administration', false), false);
  assert.equal(isGroupExpanded(new Set(), 'nav.groups.main', false), true);
});
