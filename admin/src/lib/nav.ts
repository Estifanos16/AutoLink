export type IconName =
  | 'dashboard'
  | 'assistance'
  | 'vehicles'
  | 'vehicleData'
  | 'knowledge'
  | 'guides'
  | 'imports'
  | 'admins';

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  ownerOnly?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Main',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
      { href: '/dashboard/assistance', label: 'Assistance Requests', icon: 'assistance' },
    ],
  },
  {
    label: 'Vehicle Management',
    items: [
      { href: '/dashboard/vehicles', label: 'Vehicle Brands & Models', icon: 'vehicles' },
      { href: '/dashboard/vehicle-data', label: 'Vehicle Data', icon: 'vehicleData' },
    ],
  },
  {
    label: 'Knowledge Management',
    items: [
      { href: '/dashboard/knowledge', label: 'Systems & Components', icon: 'knowledge' },
      { href: '/dashboard/guides', label: 'Guides', icon: 'guides' },
    ],
  },
  {
    label: 'Data Management',
    items: [{ href: '/dashboard/imports', label: 'Imports & Datasets', icon: 'imports' }],
  },
  {
    label: 'Administration',
    items: [
      { href: '/dashboard/admins', label: 'Admin Management', icon: 'admins', ownerOnly: true },
    ],
  },
];

export function visibleNavGroups(isOwner: boolean): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.ownerOnly || isOwner),
  })).filter((group) => group.items.length > 0);
}

/**
 * A nav group is expanded unless the user collapsed it — except the group
 * containing the active page, which always stays expanded.
 */
export function isGroupExpanded(
  closedGroups: ReadonlySet<string>,
  groupLabel: string,
  containsActiveItem: boolean,
): boolean {
  return containsActiveItem || !closedGroups.has(groupLabel);
}

const ROUTE_TITLES: { href: string; title: string; group: string }[] = NAV_GROUPS.flatMap(
  (group) =>
    group.items.map((item) => ({ href: item.href, title: item.label, group: group.label })),
);

/** Resolves the header title/breadcrumb for a pathname (longest prefix wins). */
export function pageTitleFor(pathname: string): { title: string; group: string | null } {
  let best: { href: string; title: string; group: string } | null = null;
  for (const route of ROUTE_TITLES) {
    const matches = pathname === route.href || pathname.startsWith(`${route.href}/`);
    if (matches && (!best || route.href.length > best.href.length)) best = route;
  }
  if (!best) return { title: 'Dashboard', group: null };
  return { title: best.title === 'Dashboard' ? 'Overview' : best.title, group: best.group };
}
