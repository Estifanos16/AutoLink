import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  EmptyView,
  formatDate,
  LoadingView,
  RADIUS,
  Screen,
} from '../../../src/components/Screen';
import { useAuth } from '../../../src/lib/auth';
import {
  getFavorites,
  removeFavorite,
  type FavoriteGuide,
} from '../../../src/lib/favorites';

export default function FavoritesScreen() {
  const { user } = useAuth();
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
        {favorites === null ? (
          <LoadingView label="Loading favorites…" />
        ) : favorites.length === 0 ? (
          <EmptyView
            title="No favorites yet"
            subtitle="Tap the heart on any guide to save it here. Favorites are stored on this device only."
            icon="heart-outline"
          />
        ) : (
          <FlatList
            data={favorites}
            keyExtractor={(g) => g.id}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <Pressable
                style={styles.card}
                onPress={() => router.push(`/guides/${item.id}`)}
                accessibilityRole="button"
              >
                <View style={styles.textCol}>
                  <Text style={styles.category}>{item.category}</Text>
                  <Text style={styles.title}>{item.title}</Text>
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
                  <Ionicons name="heart" size={20} color={COLORS.accent} />
                </Pressable>
              </Pressable>
            )}
          />
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
  },
  textCol: { flex: 1 },
  category: {
    fontSize: 11,
    fontWeight: '800',
    color: '#4338ca',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  title: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  summary: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 4,
    lineHeight: 18,
  },
  date: { fontSize: 12, color: '#94a3b8', marginTop: 6 },
  removeBtn: { padding: 4 },
});
