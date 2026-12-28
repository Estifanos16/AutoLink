import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ProblemCard } from '../../../src/components/knowledge';
import { Button, Chip } from '../../../src/components/ui';
import {
  EmptyView,
  ErrorView,
  formatDate,
  ListItem,
  LoadingView,
  Screen,
  SearchInput,
  StatusBadge,
} from '../../../src/components/Screen';
import { listAssistanceRequests } from '../../../src/features/assistance/api';
import { listProblems } from '../../../src/features/systems/api';
import { useAuth } from '../../../src/lib/auth';
import { useFetch } from '../../../src/lib/useFetch';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';
import type {
  AssistanceRequest,
  AssistanceStatus,
  Paginated,
  VehicleProblem,
} from '../../../src/lib/types';

const PAGE_SIZE = 20;
const PROBLEM_PAGE_SIZE = 50;
const MAX_PROBLEM_RESULTS = 6;

const STATUS_FILTERS: { label: string; value?: AssistanceStatus }[] = [
  { label: 'All', value: undefined },
  { label: 'Open', value: 'OPEN' },
  { label: 'In progress', value: 'IN_PROGRESS' },
  { label: 'Resolved', value: 'RESOLVED' },
  { label: 'Closed', value: 'CLOSED' },
  { label: 'Cancelled', value: 'CANCELLED' },
];

interface ExtraState {
  key: string;
  items: AssistanceRequest[];
  page: number;
  totalPages: number;
}

export default function AssistanceScreen() {
  const { token } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [status, setStatus] = useState<AssistanceStatus | undefined>(undefined);
  const [symptomSearch, setSymptomSearch] = useState('');
  const [extra, setExtra] = useState<ExtraState>({
    key: '',
    items: [],
    page: 1,
    totalPages: 1,
  });
  const [loadingMore, setLoadingMore] = useState(false);

  const queryKey = status ?? 'all';
  const query = { pageSize: PAGE_SIZE, status };

  const { state, reload } = useFetch<Paginated<AssistanceRequest>>(
    () =>
      token
        ? listAssistanceRequests(token, { ...query, page: 1 })
        : Promise.reject(new Error('Not authenticated')),
    [token, queryKey],
  );

  const problemsState = useFetch<Paginated<VehicleProblem>>(
    () => listProblems({ pageSize: PROBLEM_PAGE_SIZE }),
    [],
  );

  const first = state.status === 'success' ? state.data : null;
  const extraActive = extra.key === queryKey;
  const requests = [
    ...(first?.data ?? []),
    ...(extraActive ? extra.items : []),
  ];
  const currentPage = extraActive ? extra.page : (first?.pagination.page ?? 1);
  const currentTotal = extraActive
    ? extra.totalPages
    : (first?.pagination.totalPages ?? 1);

  const problemMatches = useMemo(() => {
    if (problemsState.state.status !== 'success') return [];
    const term = symptomSearch.trim().toLowerCase();
    const all = problemsState.state.data.data;
    if (!term) return all.slice(0, MAX_PROBLEM_RESULTS);
    return all
      .filter((p) =>
        [p.title, p.summary, p.symptoms, ...(p.possibleCauses ?? [])]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(term),
      )
      .slice(0, MAX_PROBLEM_RESULTS);
  }, [problemsState.state, symptomSearch]);

  async function loadMore() {
    if (!token || loadingMore || currentPage >= currentTotal) return;
    setLoadingMore(true);
    try {
      const next = await listAssistanceRequests(token, {
        ...query,
        page: currentPage + 1,
      });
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
      <Stack.Screen options={{ title: 'Assistance', headerShown: false }} />
      <Screen scroll={false}>
        <FlatList
          data={requests}
          keyExtractor={(r) => r.id}
          contentContainerStyle={styles.list}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          ListHeaderComponent={
            <View style={styles.header}>
              <Text style={styles.title}>Assistance</Text>
              <Text style={styles.subtitle}>
                Search symptoms or request help from our team.
              </Text>

              <View
                style={[
                  styles.helpCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.helpHead}>
                  <View
                    style={[
                      styles.helpIcon,
                      { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Ionicons
                      name="search"
                      size={18}
                      color={colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.helpTitle}>Search by symptom</Text>
                    <Text style={styles.helpSub}>
                      e.g. “won’t start”, “warning light”, “overheating”
                    </Text>
                  </View>
                </View>
                <SearchInput
                  placeholder="Describe the symptom…"
                  value={symptomSearch}
                  onChangeText={setSymptomSearch}
                />
                {problemsState.state.status === 'loading' ? (
                  <LoadingView label="Loading common problems…" />
                ) : problemsState.state.status === 'error' ? (
                  <Text style={styles.helpEmpty}>
                    Common problems are unavailable right now.
                  </Text>
                ) : problemMatches.length === 0 ? (
                  <Text style={styles.helpEmpty}>
                    {symptomSearch.trim()
                      ? 'No matching problems found. Try different words or request assistance below.'
                      : 'No common problems published yet.'}
                  </Text>
                ) : (
                  problemMatches.map((p) => (
                    <ProblemCard key={p.id} item={p} />
                  ))
                )}
              </View>

              <View style={styles.sectionHead}>
                <Text style={styles.sectionTitle}>My requests</Text>
                <Pressable
                  onPress={() => router.push('/assistance/new')}
                  accessibilityRole="button"
                  hitSlop={8}
                >
                  <Text style={[styles.newLink, { color: colors.primary }]}>
                    + New request
                  </Text>
                </Pressable>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
              >
                {STATUS_FILTERS.map((f) => (
                  <Chip
                    key={f.label}
                    label={f.label}
                    active={status === f.value}
                    onPress={() => setStatus(f.value)}
                  />
                ))}
              </ScrollView>
              <Button
                title="Request mechanic assistance"
                onPress={() => router.push('/assistance/new')}
              />
            </View>
          }
          ListFooterComponent={
            loadingMore ? (
              <LoadingView label="Loading more…" />
            ) : undefined
          }
          renderItem={({ item }) => (
            <ListItem
              title={item.description.slice(0, 80)}
              subtitle={`Submitted ${formatDate(item.createdAt)}`}
              icon={
                <Ionicons
                  name="construct"
                  size={20}
                  color={colors.accent}
                />
              }
              right={<StatusBadge status={item.status} />}
              onPress={() => router.push(`/assistance/${item.id}`)}
            />
          )}
        />

        {state.status === 'loading' ? (
          <View style={styles.stateWrap}>
            <LoadingView label="Loading requests…" />
          </View>
        ) : null}
        {state.status === 'error' ? (
          <View style={styles.stateWrap}>
            <ErrorView message={state.message} onRetry={reload} />
          </View>
        ) : null}
        {state.status === 'success' && requests.length === 0 ? (
          <View style={styles.stateWrap}>
            <EmptyView
              title="No requests yet"
              subtitle="Tap “Request mechanic assistance” when you need help."
              icon="construct-outline"
            />
          </View>
        ) : null}
      </Screen>
    </>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    list: { padding: 16, gap: 10, paddingBottom: 32 },
    stateWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    header: { gap: 4, marginBottom: 6 },
    title: { fontSize: 26, fontWeight: '800', color: c.text },
    subtitle: { fontSize: 14, color: c.muted, marginBottom: 10 },
    helpCard: {
      borderRadius: 18,
      borderWidth: 1,
      padding: 14,
      gap: 10,
      marginBottom: 14,
    },
    helpHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    helpIcon: {
      width: 36,
      height: 36,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    helpTitle: { fontSize: 15, fontWeight: '800', color: c.text },
    helpSub: { fontSize: 12, color: c.muted, marginTop: 2 },
    helpEmpty: {
      fontSize: 13,
      color: c.muted,
      textAlign: 'center',
      paddingVertical: 8,
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 6,
      marginBottom: 8,
    },
    sectionTitle: { fontSize: 17, fontWeight: '800', color: c.text },
    newLink: { fontSize: 13, fontWeight: '800' },
    chips: { gap: 8, paddingRight: 16, marginBottom: 10 },
  });
