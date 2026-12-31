import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../lib/auth';
import { isFavorite, toggleFavorite, type FavoriteGuide } from '../lib/favorites';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';

/**
 * Heart toggle for guide favorites. Favorites are stored locally per
 * account; the button renders nothing meaningful when signed out.
 */
export function FavoriteButton({ guide }: { guide: FavoriteGuide }) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { t } = useI18n();
  const userId = user?.id ?? null;
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const fav = userId
        ? await isFavorite(userId, guide.id).catch(() => false)
        : false;
      if (!cancelled) setActive(fav);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, guide.id]);

  if (!userId) return null;

  async function handlePress() {
    if (busy) return;
    setBusy(true);
    try {
      const next = await toggleFavorite(userId as string, guide);
      setActive(next.some((f) => f.id === guide.id));
    } catch {
      // Keep previous state on storage failure.
    } finally {
      setBusy(false);
    }
  }

  return (
    <Pressable
      onPress={handlePress}
      disabled={busy}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={active ? t('guides.removeFavoriteGeneric') : t('guides.addFavorite')}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
    >
      <Ionicons
        name={active ? 'heart' : 'heart-outline'}
        size={22}
        color={active ? colors.accent : colors.muted}
      />
    </Pressable>
  );
}
