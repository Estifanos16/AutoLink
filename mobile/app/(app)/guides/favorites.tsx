import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EmptyView,
  formatDate,
  LoadingView,
  Screen,
} from '../../../src/components/Screen';
import { useAuth } from '../../../src/lib/auth';
import {
  getFavorites,
  removeFavorite,
  type FavoriteGuide,
} from '../../../src/lib/favorites';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';

export default function FavoritesScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const userId = user?.id ?? null;
  const [favorites, setFavorites] = useState<FavoriteGuide[] | null>(null);

  const reload = useCallback(async () => {
    setFavorites(userId ? await getFavorites(userId) : []);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  async function handleRemove(guideId: string) {
    if (!userId) return;
    setFavorites(await removeFavorite(userId, guideId));
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Favorites' }} />
      <Screen scroll={false}>
        <Text style={styles.pageHint}>
          Saved on this device only.
        </Text>
        {favorites === null ? (
          <LoadingView label="Loading favorites…" />
        ) : favorites.length === 0 ? (
          <EmptyView
            title="No favorites yet"
            subtitle="Tap the heart on any guide to save it here."
            icon="heart-outline"
          />
        ) : (
          <FlatList
            data={favorites}
            keyExtractor={(g) => g.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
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
                    {item.category}
                  </Text>
                  <Text style={styles.title2}>{item.title}</Text>
                  {item.summary ? (
                    <Text style={styles.summary} numberOfLines={2}>
                      {item.summary}
                    </Text>
                  ) : null}
                  {item.publishedAt ? (
                    <Text style={styles.date}>
                      {formatDate(item.publishedAt)}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => void handleRemove(item.id)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${item.title} from favorites`}
                  style={styles.removeBtn}
                >
                  <Ionicons name="heart" size={20} color={colors.accent} />
                </Pressable>
              </Pressable>
            )}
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
