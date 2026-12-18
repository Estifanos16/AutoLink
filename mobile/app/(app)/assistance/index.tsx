import { router, Stack } from 'expo-router';
import { useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Button, COLORS } from '../../../src/components/ui';
import {
  EmptyView,
  ErrorView,
  formatDate,
  ListItem,
  LoadingView,
  Screen,
  StatusBadge,
} from '../../../src/components/Screen';
import { listAssistanceRequests } from '../../../src/features/assistance/api';
import { useAuth } from '../../../src/lib/auth';
import { useFetch } from '../../../src/lib/useFetch';
import type {
  AssistanceRequest,
  AssistanceStatus,
  Paginated,
} from '../../../src/lib/types';

const PAGE_SIZE = 20;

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
  const [status, setStatus] = useState<AssistanceStatus | undefined>(undefined);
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
      <Stack.Screen
        options={{
          title: 'Assistance',
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/assistance/new')}
              hitSlop={8}
            >
              <Text style={styles.newLink}>New</Text>
            </Pressable>
          ),
        }}
      />
      <Screen scroll={false}>
        <View style={styles.controls}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {STATUS_FILTERS.map((f) => (
              <Pressable
                key={f.label}
                onPress={() => setStatus(f.value)}
                style={[styles.chip, status === f.value && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    status === f.value && styles.chipTextActive,
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <Button
            title="Request assistance"
            onPress={() => router.push('/assistance/new')}
          />
        </View>

        {state.status === 'loading' ? (
          <LoadingView label="Loading requests…" />
        ) : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' && requests.length === 0 ? (
          <EmptyView
            title="No requests yet"
            subtitle="Tap “Request assistance” when you need help."
          />
        ) : null}
        {state.status === 'success' && requests.length > 0 ? (
          <FlatList
            data={requests}
            keyExtractor={(r) => r.id}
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
                title={item.description.slice(0, 80)}
                subtitle={`Submitted ${formatDate(item.createdAt)}`}
                right={<StatusBadge status={item.status} />}
                onPress={() => router.push(`/assistance/${item.id}`)}
              />
            )}
          />
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  controls: { padding: 16, paddingBottom: 8, gap: 12 },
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
  newLink: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
});
