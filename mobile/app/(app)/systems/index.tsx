import { router, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  FlatList,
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
import { Chip, COLORS } from '../../../src/components/ui';
import {
  listSystemCategories,
  listSystems,
} from '../../../src/features/systems/api';
import { useFetch } from '../../../src/lib/useFetch';
import type { Paginated, VehicleSystem } from '../../../src/lib/types';

const PAGE_SIZE = 20;

interface ExtraState {
  key: string;
  items: VehicleSystem[];
  page: number;
  totalPages: number;
}

export default function SystemsScreen() {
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
    () => listSystemCategories(),
    [],
  );
  const categories =
    categoriesState.state.status === 'success'
      ? categoriesState.state.data.data
      : [];

  const systemsState = useFetch<Paginated<VehicleSystem>>(
    () => listSystems({ ...query, page: 1 }),
    [queryKey],
  );

  const first =
    systemsState.state.status === 'success' ? systemsState.state.data : null;
  const extraActive = extra.key === queryKey;
  const systems = [
    ...(first?.data ?? []),
    ...(extraActive ? extra.items : []),
  ];
  const currentPage = extraActive ? extra.page : (first?.pagination.page ?? 1);
  const currentTotal = extraActive
    ? extra.totalPages
    : (first?.pagination.totalPages ?? 1);
  const totalCount = first?.pagination.total ?? 0;

  async function loadMore() {
    if (loadingMore || currentPage >= currentTotal) return;
    setLoadingMore(true);
    try {
      const next = await listSystems({ ...query, page: currentPage + 1 });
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
      <Stack.Screen options={{ title: 'Systems' }} />
      <Screen scroll={false}>
        <View style={styles.controls}>
          <SearchInput
            placeholder="Search systems…"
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
          {systemsState.state.status === 'success' ? (
            <Text style={styles.count}>
              {totalCount} system{totalCount === 1 ? '' : 's'}
            </Text>
          ) : null}
        </View>

        {systemsState.state.status === 'loading' ? (
          <LoadingView label="Loading systems…" />
        ) : null}
        {systemsState.state.status === 'error' ? (
          <ErrorView
            message={systemsState.state.message}
            onRetry={systemsState.reload}
          />
        ) : null}
        {systemsState.state.status === 'success' && systems.length === 0 ? (
          <EmptyView
            title="No systems found"
            subtitle="Try a different search or category."
            icon="cog-outline"
          />
        ) : null}
        {systemsState.state.status === 'success' && systems.length > 0 ? (
          <FlatList
            data={systems}
            keyExtractor={(s) => s.id}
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
                title={item.name}
                subtitle={item.description ?? item.category ?? undefined}
                icon={
                  <Ionicons
                    name="cog-outline"
                    size={20}
                    color={COLORS.primary}
                  />
                }
                right={
                  item.category ? (
                    <View style={styles.tag}>
                      <Text style={styles.tagText}>{item.category}</Text>
                    </View>
                  ) : undefined
                }
                onPress={() => router.push(`/systems/${item.id}`)}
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
  count: { fontSize: 12, color: COLORS.muted, paddingHorizontal: 4 },
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  tag: {
    borderRadius: 999,
    backgroundColor: '#eef2ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: { fontSize: 11, fontWeight: '700', color: '#4338ca' },
});
