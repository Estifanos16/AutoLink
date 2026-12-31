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
  /** i18n dictionary key (see lib/i18n) resolved via t(). */
  labelKey: string;
  icon: IconName;
  ownerOnly?: boolean;
}

export interface NavGroup {
  labelKey: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    labelKey: 'nav.groups.main',
    items: [
      { href: '/dashboard', labelKey: 'nav.items.dashboard', icon: 'dashboard' },
      { href: '/dashboard/assistance', labelKey: 'nav.items.assistance', icon: 'assistance' },
    ],
  },
  {
    labelKey: 'nav.groups.vehicleManagement',
    items: [
      { href: '/dashboard/vehicles', labelKey: 'nav.items.vehicles', icon: 'vehicles' },
      { href: '/dashboard/vehicle-data', labelKey: 'nav.items.vehicleData', icon: 'vehicleData' },
    ],
  },
  {
    labelKey: 'nav.groups.knowledgeManagement',
    items: [
      { href: '/dashboard/knowledge', labelKey: 'nav.items.knowledge', icon: 'knowledge' },
      { href: '/dashboard/guides', labelKey: 'nav.items.guides', icon: 'guides' },
    ],
  },
  {
    labelKey: 'nav.groups.dataManagement',
    items: [
      { href: '/dashboard/imports', labelKey: 'nav.items.imports', icon: 'imports' },
    ],
  },
  {
    labelKey: 'nav.groups.administration',
    items: [
      { href: '/dashboard/admins', labelKey: 'nav.items.admins', icon: 'admins', ownerOnly: true },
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

const ROUTE_TITLES: { href: string; titleKey: string; groupKey: string }[] =
  NAV_GROUPS.flatMap((group) =>
    group.items.map((item) => ({
      href: item.href,
      titleKey: item.href === '/dashboard' ? 'nav.overview' : item.labelKey,
      groupKey: group.labelKey,
    })),
  );

/** Resolves the header title/breadcrumb i18n keys for a pathname (longest prefix wins). */
export function pageTitleFor(pathname: string): {
  titleKey: string;
  groupKey: string | null;
} {
  let best: { href: string; titleKey: string; groupKey: string } | null = null;
  for (const route of ROUTE_TITLES) {
    const matches = pathname === route.href || pathname.startsWith(`${route.href}/`);
    if (matches && (!best || route.href.length > best.href.length)) best = route;
  }
  if (!best) return { titleKey: 'nav.items.dashboard', groupKey: null };
  return { titleKey: best.titleKey, groupKey: best.groupKey };
}
