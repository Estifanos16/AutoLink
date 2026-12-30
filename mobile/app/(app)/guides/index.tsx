import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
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
  formatDate,
} from '../../../src/components/Screen';
import { FavoriteButton } from '../../../src/components/FavoriteButton';
import { Chip } from '../../../src/components/ui';
import {
  listGuideCategories,
  listGuides,
} from '../../../src/features/guides/api';
import { useFetch } from '../../../src/lib/useFetch';
import { useI18n } from '../../../src/lib/i18n';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';
import type { CategoryOption, Guide, Paginated } from '../../../src/lib/types';

const PAGE_SIZE = 20;

interface ExtraState {
  key: string;
  items: Guide[];
  page: number;
  totalPages: number;
}

export default function GuidesScreen() {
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
    () => listGuideCategories(language),
    [language],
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

  // Favorites live in AsyncStorage; refetch flag keeps cards fresh after
  // returning from the favorites screen.
  const [, setFavTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      setFavTick((t) => t + 1);
    }, []),
  );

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
          title: t('guides.title'),
          headerShown: false,
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/guides/favorites')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={t('guides.favorites')}
              style={{ marginRight: 16 }}
            >
              <Ionicons name="heart-outline" size={24} color={colors.accent} />
            </Pressable>
          ),
        }}
      />
      <Screen scroll={false}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{t('guides.title')}</Text>
              <Text style={styles.subtitle}>
                {t('guides.subtitle')}
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/guides/favorites')}
              accessibilityRole="button"
              accessibilityLabel={t('guides.favorites')}
              style={[
                styles.favBtn,
                { borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            >
              <Ionicons name="heart-outline" size={18} color={colors.accent} />
              <Text style={[styles.favBtnText, { color: colors.text }]}>
                {t('guides.saved')}
              </Text>
            </Pressable>
          </View>
        </View>
        <View style={styles.controls}>
          <SearchInput
            placeholder={t('guides.searchPlaceholder')}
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
        </View>

        {guidesState.state.status === 'loading' ? (
          <LoadingView label={t('guides.loading')} />
        ) : null}
        {guidesState.state.status === 'error' ? (
          <ErrorView
            message={guidesState.state.message}
            onRetry={guidesState.reload}
          />
        ) : null}
        {guidesState.state.status === 'success' && guides.length === 0 ? (
          <EmptyView
            title={t('guides.noResults')}
            subtitle={t('guides.noResultsSub')}
            icon="book-outline"
          />
        ) : null}
        {guidesState.state.status === 'success' && guides.length > 0 ? (
          <FlatList
            data={guides}
            keyExtractor={(g) => g.id}
            numColumns={2}
            columnWrapperStyle={styles.row}
            contentContainerStyle={styles.list}
            onEndReached={loadMore}
            onEndReachedThreshold={0.4}
            ListFooterComponent={
              loadingMore ? (
                <LoadingView label={t('guides.loadingMore')} />
              ) : undefined
            }
            renderItem={({ item }) => (
              <View
                style={[
                  styles.cardWrap,
                  { borderColor: colors.border, backgroundColor: colors.surface },
                ]}
              >
                <Pressable
                  style={styles.card}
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
                      size={30}
                      color={colors.primary}
                    />
                    <View
                      style={[
                        styles.categoryPill,
                        { backgroundColor: colors.surface },
                      ]}
                    >
                      <Text
                        style={[styles.categoryPillText, { color: colors.primary }]}
                        numberOfLines={1}
                      >
                        {item.category}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  {item.summary ? (
                    <Text style={styles.cardSummary} numberOfLines={2}>
                      {item.summary}
                    </Text>
                  ) : null}
                  {item.publishedAt ? (
                    <Text style={styles.cardDate}>
                      {formatDate(item.publishedAt, language)}
                    </Text>
                  ) : null}
                </Pressable>
                <View style={styles.favCorner}>
                  <FavoriteButton guide={item} />
                </View>
              </View>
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
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    title: { fontSize: 26, fontWeight: '800', color: c.text },
    subtitle: { fontSize: 14, color: c.muted, marginTop: 4 },
    favBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    favBtnText: { fontSize: 13, fontWeight: '700' },
    controls: { paddingHorizontal: 16, paddingBottom: 8, gap: 10 },
    chips: { gap: 8, paddingRight: 16 },
    list: { paddingHorizontal: 16, paddingBottom: 32, gap: 10 },
    row: { gap: 10 },
    cardWrap: {
      flex: 1,
      borderRadius: 18,
      borderWidth: 1,
      overflow: 'hidden',
    },
    card: { paddingBottom: 12 },
    thumb: {
      height: 96,
      alignItems: 'center',
      justifyContent: 'center',
    },
    categoryPill: {
      position: 'absolute',
      bottom: 8,
      left: 10,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    categoryPillText: {
      fontSize: 10,
      fontWeight: '800',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    cardTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: c.text,
      paddingHorizontal: 12,
      marginTop: 10,
      minHeight: 36,
    },
    cardSummary: {
      fontSize: 12,
      color: c.muted,
      lineHeight: 17,
      paddingHorizontal: 12,
      marginTop: 4,
      minHeight: 34,
    },
    cardDate: {
      fontSize: 11,
      color: c.muted,
      paddingHorizontal: 12,
      marginTop: 6,
    },
    favCorner: {
      position: 'absolute',
      top: 8,
      right: 8,
      backgroundColor: c.surface,
      borderRadius: 999,
      padding: 4,
    },
  });
