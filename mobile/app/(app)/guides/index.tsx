import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EmptyView,
  ErrorView,
  ListItem,
  LoadingView,
  Screen,
  SearchInput,
} from '../../../src/components/Screen';
import { FavoriteButton } from '../../../src/components/FavoriteButton';
import { Chip, COLORS } from '../../../src/components/ui';
import {
  listGuideCategories,
  listGuides,
} from '../../../src/features/guides/api';
import { useFetch } from '../../../src/lib/useFetch';
import type { Guide, Paginated } from '../../../src/lib/types';

const PAGE_SIZE = 20;

interface ExtraState {
  key: string;
  items: Guide[];
  page: number;
  totalPages: number;
}

export default function GuidesScreen() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [extra, setExtra] = useState<ExtraState>({
    key: '',
    items: [],
    page: 1,
    totalPages: 1,
  });
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const queryKey = `${debouncedSearch}|${category ?? ''}`;
  const query = {
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    category,
  };

  const categoriesState = useFetch<{ data: string[] }>(
    () => listGuideCategories(),
    [],
  );
  const categories =
    categoriesState.state.status === 'success'
      ? categoriesState.state.data.data
      : [];

  const guidesState = useFetch<Paginated<Guide>>(
    () => listGuides({ ...query, page: 1 }),
    [queryKey],
  );

  const first =
    guidesState.state.status === 'success' ? guidesState.state.data : null;
  const extraActive = extra.key === queryKey;
  const guides = [
    ...(first?.data ?? []),
    ...(extraActive ? extra.items : []),
  ];
  const currentPage = extraActive ? extra.page : (first?.pagination.page ?? 1);
  const currentTotal = extraActive
    ? extra.totalPages
    : (first?.pagination.totalPages ?? 1);

  async function loadMore() {
    if (loadingMore || currentPage >= currentTotal) return;
    setLoadingMore(true);
    try {
      const next = await listGuides({ ...query, page: currentPage + 1 });
      setExtra({
        key: queryKey,
        items: [...(extra.key === queryKey ? extra.items : []), ...next.data],
        page: next.pagination.page,
        totalPages: next.pagination.totalPages,
      });
    } catch {
      // scrolling again retries
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Guides',
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/guides/favorites')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Favorites"
              style={{ marginRight: 16 }}
            >
              <Ionicons name="heart-outline" size={24} color={COLORS.accent} />
            </Pressable>
          ),
        }}
      />
      <Screen scroll={false}>
        <View style={styles.controls}>
          <SearchInput
            placeholder="Search guides…"
            value={search}
            onChangeText={setSearch}
          />
          {categories.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              <Chip
                label="All"
                active={category === undefined}
                onPress={() => setCategory(undefined)}
              />
              {categories.map((c) => (
                <Chip
                  key={c}
                  label={c}
                  active={category === c}
                  onPress={() => setCategory(c)}
                />
              ))}
            </ScrollView>
          ) : null}
        </View>

        {guidesState.state.status === 'loading' ? (
          <LoadingView label="Loading guides…" />
        ) : null}
        {guidesState.state.status === 'error' ? (
          <ErrorView
            message={guidesState.state.message}
            onRetry={guidesState.reload}
          />
        ) : null}
        {guidesState.state.status === 'success' && guides.length === 0 ? (
          <EmptyView
            title="No guides found"
            subtitle="Try a different search or category."
            icon="book-outline"
          />
        ) : null}
        {guidesState.state.status === 'success' && guides.length > 0 ? (
          <FlatList
            data={guides}
            keyExtractor={(g) => g.id}
            contentContainerStyle={styles.list}
            onEndReached={loadMore}
            onEndReachedThreshold={0.4}
            ListFooterComponent={
              loadingMore ? (
                <LoadingView label="Loading more…" />
              ) : undefined
            }
            renderItem={({ item }) => (
              <ListItem
                title={item.title}
                subtitle={item.summary ?? item.category}
                icon={
                  <Ionicons
                    name="document-text-outline"
                    size={20}
                    color={COLORS.primary}
                  />
                }
                right={
                  <View style={styles.rightCol}>
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>{item.category}</Text>
                    </View>
                    <FavoriteButton guide={item} />
                  </View>
                }
                onPress={() => router.push(`/guides/${item.id}`)}
              />
            )}
          />
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  controls: { padding: 16, paddingBottom: 8, gap: 10 },
  chips: { gap: 8, paddingRight: 16 },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  rightCol: { alignItems: 'flex-end', gap: 8 },
  tag: {
    borderRadius: 999,
    backgroundColor: '#eef2ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: { fontSize: 11, fontWeight: '700', color: '#4338ca' },
});
