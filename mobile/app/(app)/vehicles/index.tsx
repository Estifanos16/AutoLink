import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList } from 'react-native';
import {
  EmptyView,
  ErrorView,
  ListItem,
  LoadingView,
  Screen,
} from '../../../src/components/Screen';
import { listBrands } from '../../../src/features/vehicles/api';
import { useFetch } from '../../../src/lib/useFetch';
import type { Paginated, VehicleBrand } from '../../../src/lib/types';

const PAGE_SIZE = 50;
const QUERY_KEY = 'brands';

interface ExtraState {
  key: string;
  items: VehicleBrand[];
  page: number;
  totalPages: number;
}

export default function BrandsScreen() {
  const { state, reload } = useFetch<Paginated<VehicleBrand>>(
    () => listBrands(1, PAGE_SIZE),
    [],
  );
  const [extra, setExtra] = useState<ExtraState>({
    key: '',
    items: [],
    page: 1,
    totalPages: 1,
  });
  const [loadingMore, setLoadingMore] = useState(false);

  const first = state.status === 'success' ? state.data : null;
  const extraActive = extra.key === QUERY_KEY;
  const brands = [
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
      const next = await listBrands(currentPage + 1, PAGE_SIZE);
      setExtra({
        key: QUERY_KEY,
        items: [
          ...(extra.key === QUERY_KEY ? extra.items : []),
          ...next.data,
        ],
        page: next.pagination.page,
        totalPages: next.pagination.totalPages,
      });
    } catch {
      // Keep existing list; scrolling again retries.
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Vehicle brands' }} />
      <Screen scroll={false}>
        {state.status === 'loading' ? (
          <LoadingView label="Loading brands…" />
        ) : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' && brands.length === 0 ? (
          <EmptyView title="No brands yet" subtitle="The catalog is empty." />
        ) : null}
        {state.status === 'success' && brands.length > 0 ? (
          <FlatList
            data={brands}
            keyExtractor={(b) => b.id}
            contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 32 }}
            onEndReached={loadMore}
            onEndReachedThreshold={0.4}
            ListFooterComponent={
              loadingMore ? (
                <LoadingView label="Loading more…" />
              ) : undefined
            }
            ListHeaderComponent={
              <ListItem
                title="Browse all models"
                subtitle="Search and filter the full catalog"
                onPress={() => router.push('/vehicles/models')}
              />
            }
            renderItem={({ item }) => (
              <ListItem
                title={item.name}
                subtitle="View models"
                onPress={() => router.push(`/vehicles/brand/${item.id}`)}
              />
            )}
          />
        ) : null}
      </Screen>
    </>
  );
}
