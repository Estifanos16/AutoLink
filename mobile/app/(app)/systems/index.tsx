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
  LoadingView,
  Screen,
  SearchInput,
} from '../../../src/components/Screen';
import { Chip } from '../../../src/components/ui';
import {
  listSystemCategories,
  listSystems,
} from '../../../src/features/systems/api';
import { useFetch } from '../../../src/lib/useFetch';
import { useI18n } from '../../../src/lib/i18n';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';
import type {
  CategoryOption,
  Paginated,
  VehicleSystem,
} from '../../../src/lib/types';

const PAGE_SIZE = 20;

interface ExtraState {
  key: string;
  items: VehicleSystem[];
  page: number;
  totalPages: number;
}

const SYSTEM_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  engine: 'flame-outline',
  transmission: 'git-branch-outline',
  brake: 'disc-outline',
  braking: 'disc-outline',
  electrical: 'flash-outline',
  cooling: 'water-outline',
  suspension: 'resize-outline',
  steering: 'navigate-outline',
  fuel: 'water-outline',
  exhaust: 'cloud-outline',
};

function iconFor(name: string, category: string | null) {
  const key = `${name} ${category ?? ''}`.toLowerCase();
  for (const [k, icon] of Object.entries(SYSTEM_ICONS)) {
    if (key.includes(k)) return icon;
  }
  return 'cog-outline' as const;
}

export default function SystemsScreen() {
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const styles = useThemedStyles(makeStyles);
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

  const queryKey = `${debouncedSearch}|${category ?? ''}|${language}`;
  const query = {
    pageSize: PAGE_SIZE,
    search: debouncedSearch || undefined,
    category,
    lang: language,
  };

  const categoriesState = useFetch<{ data: CategoryOption[] }>(
    () => listSystemCategories(language),
    [language],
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
      <Stack.Screen options={{ title: t('tabs.systems'), headerShown: false }} />
      <Screen scroll={false}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('systems.title')}</Text>
          <Text style={styles.subtitle}>
            {t('systems.subtitle')}
          </Text>
        </View>
        <View style={styles.controls}>
          <SearchInput
            placeholder={t('systems.searchPlaceholder')}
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
                label={t('common.all')}
                active={category === undefined}
                onPress={() => setCategory(undefined)}
              />
              {categories.map((c) => (
                <Chip
                  key={c.value}
                  label={c.label}
                  active={category === c.value}
                  onPress={() => setCategory(c.value)}
                />
              ))}
            </ScrollView>
          ) : null}
          {systemsState.state.status === 'success' ? (
            <Text style={styles.count}>
              {t('systems.count', { count: totalCount })}
            </Text>
          ) : null}
        </View>

        {systemsState.state.status === 'loading' ? (
          <LoadingView label={t('systems.loading')} />
        ) : null}
        {systemsState.state.status === 'error' ? (
          <ErrorView
            message={systemsState.state.message}
            onRetry={systemsState.reload}
          />
        ) : null}
        {systemsState.state.status === 'success' && systems.length === 0 ? (
          <EmptyView
            title={t('systems.noResults')}
            subtitle={t('systems.noResultsSub')}
            icon="cog-outline"
          />
        ) : null}
        {systemsState.state.status === 'success' && systems.length > 0 ? (
          <FlatList
            data={systems}
            keyExtractor={(s) => s.id}
            numColumns={2}
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.list}
            onEndReached={loadMore}
            onEndReachedThreshold={0.4}
            ListFooterComponent={
              loadingMore ? (
                <LoadingView label={t('systems.loadingMore')} />
              ) : undefined
            }
            renderItem={({ item }) => (
              <Pressable
                style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}
                onPress={() => router.push(`/systems/${item.id}`)}
                accessibilityRole="button"
                accessibilityLabel={t('systems.openSystem', { name: item.name })}
              >
                <View
                  style={[
                    styles.cardIcon,
                    { backgroundColor: colors.primarySoft },
                  ]}
                >
                  <Ionicons
                    name={iconFor(item.name, item.categoryKey ?? item.category)}
                    size={26}
                    color={colors.primary}
                  />
                </View>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.name}
                </Text>
                {item.description ? (
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {item.description}
                  </Text>
                ) : null}
                <View style={styles.cardFooter}>
                  <Text style={styles.cardCount}>
                    {t('common.part', { count: item.componentCount })}
                  </Text>
                  {item.category ? (
                    <Text style={[styles.cardCategory, { color: colors.primary }]} numberOfLines={1}>
                      {item.category}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            )}
          />
        ) : null}
      </Screen>
    </>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    header: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
    title: { fontSize: 26, fontWeight: '800', color: c.text },
    subtitle: { fontSize: 14, color: c.muted, marginTop: 4 },
    controls: { paddingHorizontal: 16, paddingBottom: 8, gap: 10 },
    chips: { gap: 8, paddingRight: 16 },
    count: { fontSize: 12, color: c.muted, paddingHorizontal: 4 },
    list: { paddingHorizontal: 16, paddingBottom: 32, gap: 10 },
    row: { gap: 10 },
    card: {
      flex: 1,
      borderRadius: 18,
      borderWidth: 1,
      padding: 14,
      gap: 8,
      minHeight: 150,
    },
    cardIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitle: { fontSize: 15, fontWeight: '800', color: c.text, minHeight: 38 },
    cardDesc: { fontSize: 12, color: c.muted, lineHeight: 17, flex: 1 },
    cardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
      marginTop: 'auto',
    },
    cardCount: { fontSize: 11, fontWeight: '700', color: c.muted },
    cardCategory: { fontSize: 11, fontWeight: '800', flexShrink: 1 },
  });
