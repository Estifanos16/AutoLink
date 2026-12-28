import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Local per-account "recently viewed" history.
 *
 * Stored on-device only, namespaced by user ID. Contains no credentials.
 * Used to power the Home "Recent activity" rail and the Profile activity
 * section until a backend history endpoint exists.
 */

export interface RecentItem {
  kind: 'guide' | 'system';
  id: string;
  title: string;
  subtitle: string | null;
  viewedAt: string;
}

const MAX_ITEMS = 12;
const keyFor = (userId: string) => `autolink.recent.${userId}`;

function isRecentItem(value: unknown): value is RecentItem {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    (v.kind === 'guide' || v.kind === 'system') &&
    typeof v.id === 'string' &&
    typeof v.title === 'string'
  );
}

export async function getRecent(userId: string): Promise<RecentItem[]> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRecentItem).slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

export async function recordView(
  userId: string,
  item: Omit<RecentItem, 'viewedAt'>,
): Promise<void> {
  try {
    const existing = await getRecent(userId);
    const next: RecentItem[] = [
      { ...item, viewedAt: new Date().toISOString() },
      ...existing.filter(
        (e) => !(e.kind === item.kind && e.id === item.id),
      ),
    ].slice(0, MAX_ITEMS);
    await AsyncStorage.setItem(keyFor(userId), JSON.stringify(next));
  } catch {
    // History is best-effort; never block navigation on storage errors.
  }
}

export function recentHref(item: RecentItem): string {
  return item.kind === 'guide' ? `/guides/${item.id}` : `/systems/${item.id}`;
}
