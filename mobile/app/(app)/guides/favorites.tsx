import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EmptyView,
  formatDate,
  LoadingView,
  Screen,
} from '../../../src/components/Screen';
import { getGuide } from '../../../src/features/guides/api';
import { useAuth } from '../../../src/lib/auth';
import {
  getFavorites,
  removeFavorite,
  type FavoriteGuide,
} from '../../../src/lib/favorites';
import { useI18n } from '../../../src/lib/i18n';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';
import type { Guide } from '../../../src/lib/types';

export default function FavoritesScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const styles = useThemedStyles(makeStyles);
  const userId = user?.id ?? null;
  const [favorites, setFavorites] = useState<FavoriteGuide[] | null>(null);
  // Fresh localized copies of favorited guides, keyed by guide id. The
  // stored snapshot remains the offline fallback.
  const [live, setLive] = useState<Record<string, Guide>>({});

  const reload = useCallback(async () => {
    setFavorites(userId ? await getFavorites(userId) : []);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  useEffect(() => {
    if (!favorites?.length) return;
    let cancelled = false;
    for (const fav of favorites) {
      // Skip refetching when the snapshot was already taken in this
      // language; otherwise refresh so cached content never shows the
      // wrong language.
      if (fav.language === language) continue;
      void getGuide(fav.id, language)
        .then((guide) => {
          if (!cancelled) {
            setLive((prev) => ({ ...prev, [fav.id]: guide }));
          }
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
    };
  }, [favorites, language]);

  async function handleRemove(guideId: string) {
    if (!userId) return;
    setFavorites(await removeFavorite(userId, guideId));
  }

  return (
    <>
      <Stack.Screen options={{ title: t('guides.favoritesTitle') }} />
      <Screen scroll={false}>
        <Text style={styles.pageHint}>
          {t('guides.favoritesHint')}
        </Text>
        {favorites === null ? (
          <LoadingView label={t('guides.loadingFavorites')} />
        ) : favorites.length === 0 ? (
          <EmptyView
            title={t('guides.noFavoritesYet')}
            subtitle={t('guides.noFavoritesSub')}
            icon="heart-outline"
          />
        ) : (
          <FlatList
            data={favorites}
            keyExtractor={(g) => g.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => {
              const guide = live[item.id];
              const title = guide?.title ?? item.title;
              const summary = guide?.summary ?? item.summary;
              const category = guide?.category ?? item.category;
              const publishedAt = guide?.publishedAt ?? item.publishedAt;
              return (
                <Pressable
                  style={[
                    styles.card,
                    { borderColor: colors.border, backgroundColor: colors.surface },
                  ]}
                  onPress={() => router.push(`/guides/${item.id}`)}
                  accessibilityRole="button"
                >
                  <View
                    style={[
                      styles.thumb,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Ionicons
                      name="document-text"
                      size={22}
                      color={colors.primary}
                    />
                  </View>
                  <View style={styles.textCol}>
                    <Text style={[styles.category, { color: colors.primary }]}>
                      {category}
                    </Text>
                    <Text style={styles.title2}>{title}</Text>
                    {summary ? (
                      <Text style={styles.summary} numberOfLines={2}>
                        {summary}
                      </Text>
                    ) : null}
                    {publishedAt ? (
                      <Text style={styles.date}>
                        {formatDate(publishedAt, language)}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    onPress={() => void handleRemove(item.id)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={t('guides.removeFavorite', { title })}
                    style={styles.removeBtn}
                  >
                    <Ionicons name="heart" size={20} color={colors.accent} />
                  </Pressable>
                </Pressable>
              );
            }}
          />
        )}
      </Screen>
    </>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    pageHint: {
      fontSize: 13,
      color: c.muted,
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 4,
    },
    list: { padding: 16, gap: 10, paddingBottom: 32 },
    card: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      borderRadius: 18,
      borderWidth: 1,
      padding: 14,
    },
    thumb: {
      width: 52,
      height: 52,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textCol: { flex: 1 },
    category: {
      fontSize: 11,
      fontWeight: '800',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 4,
    },
    title2: { fontSize: 16, fontWeight: '800', color: c.text },
    summary: {
      fontSize: 13,
      color: c.muted,
      marginTop: 4,
      lineHeight: 18,
    },
    date: { fontSize: 12, color: c.muted, marginTop: 6 },
    removeBtn: { padding: 4 },
  });
