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
import { Chip } from '../../../src/components/ui';
import { listBrands, listModels } from '../../../src/features/vehicles/api';
import { useAuth } from '../../../src/lib/auth';
import { useI18n } from '../../../src/lib/i18n';
import { useFetch } from '../../../src/lib/useFetch';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';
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
  const { user } = useAuth();
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  const preferred = user?.vehicle ?? null;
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
      <Stack.Screen options={{ title: t('vehicles.allModels') }} />
      <Screen scroll={false}>
        <View style={styles.controls}>
          <SearchInput
            placeholder={t('vehicles.searchModels')}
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
                label={t('vehicles.allBrands')}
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
          <LoadingView label={t('vehicles.loadingModels')} />
        ) : null}
        {modelsState.state.status === 'error' ? (
          <ErrorView
            message={modelsState.state.message}
            onRetry={modelsState.reload}
          />
        ) : null}
        {modelsState.state.status === 'success' && models.length === 0 ? (
          <EmptyView
            title={t('vehicles.noModelsFound')}
            subtitle={t('vehicles.noModelsSub')}
            icon="car-outline"
          />
        ) : null}
        {modelsState.state.status === 'success' && models.length > 0 ? (
          <FlatList
            data={models}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.list}
            onEndReached={loadMore}
            onEndReachedThreshold={0.4}
            ListFooterComponent={
              loadingMore ? (
                <LoadingView label={t('vehicles.loadingMore')} />
              ) : undefined
            }
            renderItem={({ item }) => {
              const isPreferred = preferred?.id === item.id;
              return (
                <ListItem
                  title={item.name}
                  subtitle={`${item.brand.name} · ${item.description ?? t('vehicles.viewDetails')}`}
                  icon={
                    <Ionicons
                      name="car"
                      size={20}
                      color={colors.primary}
                    />
                  }
                  right={
                    isPreferred ? (
                      <View
                        style={[
                          styles.prefBadge,
                          { backgroundColor: colors.accentSoft },
                        ]}
                      >
                        <Ionicons
                          name="star"
                          size={10}
                          color={colors.accent}
                        />
                        <Text
                          style={[styles.prefBadgeText, { color: colors.accent }]}
                        >
                          {t('common.yours')}
                        </Text>
                      </View>
                    ) : undefined
                  }
                  onPress={() => router.push(`/vehicles/model/${item.id}`)}
                />
              );
            }}
          />
        ) : null}
      </Screen>
    </>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    controls: { padding: 16, paddingBottom: 8, gap: 10 },
    chips: { gap: 8, paddingRight: 16 },
    list: { padding: 16, gap: 10, paddingBottom: 32 },
    prefBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    prefBadgeText: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.3,
    },
  });
