import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Local per-account guide favorites.
 *
 * Favorites are stored on-device only, namespaced by user ID so one
 * driver's favorites are never exposed to another account on the same
 * device. They are NOT synchronized between devices and contain no
 * credentials or tokens.
 */

export interface FavoriteGuide {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  category: string;
  publishedAt: string | null;
  /** Language the snapshot was taken in; used to detect stale translations. */
  language?: 'en' | 'am';
}

const keyFor = (userId: string) => `autolink.favorites.${userId}`;

function toSnapshot(guide: FavoriteGuide): FavoriteGuide {
  return {
    id: guide.id,
    title: guide.title,
    slug: guide.slug,
    summary: guide.summary,
    category: guide.category,
    publishedAt: guide.publishedAt,
    ...(guide.language ? { language: guide.language } : {}),
  };
}

function isFavoriteGuide(value: unknown): value is FavoriteGuide {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    typeof v.title === 'string' &&
    typeof v.slug === 'string' &&
    typeof v.category === 'string' &&
    (v.language === undefined ||
      v.language === 'en' ||
      v.language === 'am')
  );
}

export async function getFavorites(userId: string): Promise<FavoriteGuide[]> {
  try {
    const raw = await AsyncStorage.getItem(keyFor(userId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      await AsyncStorage.removeItem(keyFor(userId)).catch(() => undefined);
      return [];
    }
    return parsed.filter(isFavoriteGuide);
  } catch {
    return [];
  }
}

export async function isFavorite(
  userId: string,
  guideId: string,
): Promise<boolean> {
  const favorites = await getFavorites(userId);
  return favorites.some((f) => f.id === guideId);
}

export async function toggleFavorite(
  userId: string,
  guide: FavoriteGuide,
): Promise<FavoriteGuide[]> {
  const favorites = await getFavorites(userId);
  const exists = favorites.some((f) => f.id === guide.id);
  const next = exists
    ? favorites.filter((f) => f.id !== guide.id)
    : [...favorites, toSnapshot(guide)];
  await AsyncStorage.setItem(keyFor(userId), JSON.stringify(next));
  return next;
}

export async function removeFavorite(
  userId: string,
  guideId: string,
): Promise<FavoriteGuide[]> {
  const favorites = await getFavorites(userId);
  const next = favorites.filter((f) => f.id !== guideId);
  await AsyncStorage.setItem(keyFor(userId), JSON.stringify(next));
  return next;
}
