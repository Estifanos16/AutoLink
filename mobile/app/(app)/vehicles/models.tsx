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
import {
  EmptyView,
  ErrorView,
  ListItem,
  LoadingView,
  Screen,
  SearchInput,
} from '../../../src/components/Screen';
import { listBrands, listModels } from '../../../src/features/vehicles/api';
import { useFetch } from '../../../src/lib/useFetch';
import type {
  Paginated,
  VehicleBrand,
  VehicleModel,
} from '../../../src/lib/types';

const PAGE_SIZE = 30;

interface ExtraState {
  key: string;
  items: VehicleModel[];
  page: number;
  totalPages: number;
}

export default function ModelsScreen() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [brandId, setBrandId] = useState<string | undefined>(undefined);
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

  const queryKey = `${debouncedSearch}|${brandId ?? ''}`;
  const query = {
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    brandId,
  };

  const brandsState = useFetch<Paginated<VehicleBrand>>(
    () => listBrands(1, 100),
    [],
  );
  const brands =
    brandsState.state.status === 'success'
      ? brandsState.state.data.data
      : [];

  const modelsState = useFetch<Paginated<VehicleModel>>(
    () => listModels({ ...query, page: 1 }),
    [queryKey],
  );

  const first =
    modelsState.state.status === 'success' ? modelsState.state.data : null;
  const extraActive = extra.key === queryKey;
  const models = [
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
      const next = await listModels({ ...query, page: currentPage + 1 });
      setExtra({
        key: queryKey,
        items: [
          ...(extra.key === queryKey ? extra.items : []),
          ...next.data,
        ],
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
      <Stack.Screen options={{ title: 'All models' }} />
      <Screen scroll={false}>
        <View style={styles.controls}>
          <SearchInput
            placeholder="Search models…"
            value={search}
            onChangeText={setSearch}
          />
          {brands.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              <Chip
                label="All brands"
                active={brandId === undefined}
                onPress={() => setBrandId(undefined)}
              />
              {brands.map((b) => (
                <Chip
                  key={b.id}
                  label={b.name}
                  active={brandId === b.id}
                  onPress={() => setBrandId(b.id)}
                />
              ))}
            </ScrollView>
          ) : null}
        </View>

        {modelsState.state.status === 'loading' ? (
          <LoadingView label="Loading models…" />
        ) : null}
        {modelsState.state.status === 'error' ? (
          <ErrorView
            message={modelsState.state.message}
            onRetry={modelsState.reload}
          />
        ) : null}
        {modelsState.state.status === 'success' && models.length === 0 ? (
          <EmptyView
            title="No models found"
            subtitle="Try a different search or brand."
          />
        ) : null}
        {modelsState.state.status === 'success' && models.length > 0 ? (
          <FlatList
            data={models}
            keyExtractor={(m) => m.id}
            contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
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
                subtitle={item.brand.name}
                onPress={() => router.push(`/vehicles/model/${item.id}`)}
              />
            )}
          />
        ) : null}
      </Screen>
    </>
  );
}

function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  controls: { padding: 16, paddingBottom: 8, gap: 10 },
  chips: { gap: 8, paddingRight: 16 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#d1d5db',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  chipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  chipText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  chipTextActive: { color: '#fff' },
});
