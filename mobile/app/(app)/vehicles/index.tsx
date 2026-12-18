import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EmptyView,
  ErrorView,
  ListItem,
  LoadingView,
  Screen,
} from '../../../src/components/Screen';
import { COLORS } from '../../../src/components/ui';
import { listBrands } from '../../../src/features/vehicles/api';
import { useAuth } from '../../../src/lib/auth';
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
  const { user } = useAuth();
  const vehicle = user?.vehicle ?? null;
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
      <Stack.Screen options={{ title: 'Vehicle catalog' }} />
      <Screen scroll={false}>
        {state.status === 'loading' ? (
          <LoadingView label="Loading brands…" />
        ) : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' && brands.length === 0 ? (
          <EmptyView
            title="No brands yet"
            subtitle="The catalog is empty."
            icon="car-outline"
          />
        ) : null}
        {state.status === 'success' && brands.length > 0 ? (
          <FlatList
            data={brands}
            keyExtractor={(b) => b.id}
            contentContainerStyle={styles.list}
            onEndReached={loadMore}
            onEndReachedThreshold={0.4}
            ListFooterComponent={
              loadingMore ? (
                <LoadingView label="Loading more…" />
              ) : undefined
            }
            ListHeaderComponent={
              <View style={styles.header}>
                {vehicle ? (
                  <ListItem
                    title={`${vehicle.brand.name} ${vehicle.name}`}
                    subtitle="Your selected vehicle"
                    icon={
                      <Ionicons
                        name="star"
                        size={20}
                        color={COLORS.accent}
                      />
                    }
                    onPress={() =>
                      router.push(`/vehicles/model/${vehicle.id}`)
                    }
                  />
                ) : null}
                <ListItem
                  title="Browse all models"
                  subtitle="Search and filter the full catalog"
                  icon={
                    <Ionicons
                      name="search"
                      size={20}
                      color={COLORS.primary}
                    />
                  }
                  onPress={() => router.push('/vehicles/models')}
                />
              </View>
            }
            renderItem={({ item }) => {
              const isPreferredBrand =
                vehicle?.brand.id === item.id;
              return (
                <ListItem
                  title={item.name}
                  subtitle={
                    isPreferredBrand ? 'Includes your vehicle' : 'View models'
                  }
                  icon={
                    <Ionicons
                      name="car-sport"
                      size={20}
                      color={COLORS.primary}
                    />
                  }
                  right={
                    isPreferredBrand ? (
                      <View style={styles.prefBadge}>
                        <Text style={styles.prefBadgeText}>Yours</Text>
                      </View>
                    ) : undefined
                  }
                  onPress={() => router.push(`/vehicles/brand/${item.id}`)}
                />
              );
            }}
          />
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10, paddingBottom: 32 },
  header: { gap: 10, marginBottom: 2 },
  prefBadge: {
    borderRadius: 999,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  prefBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.accent,
    letterSpacing: 0.3,
  },
});
