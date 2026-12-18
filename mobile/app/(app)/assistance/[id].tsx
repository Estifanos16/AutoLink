import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import {
  Card,
  ErrorView,
  formatDate,
  LoadingView,
  Screen,
  StatusBadge,
} from '../../../src/components/Screen';
import { getAssistanceRequest } from '../../../src/features/assistance/api';
import { useAuth } from '../../../src/lib/auth';
import { useFetch } from '../../../src/lib/useFetch';
import type { AssistanceRequest } from '../../../src/lib/types';

export default function AssistanceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const { state, reload } = useFetch<AssistanceRequest>(
    () =>
      token
        ? getAssistanceRequest(id, token)
        : Promise.reject(new Error('Not authenticated')),
    [id, token],
  );

  return (
    <>
      <Stack.Screen options={{ title: 'Request details' }} />
      <Screen>
        {state.status === 'loading' ? <LoadingView /> : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' ? (
          <Card>
            <View style={styles.badgeRow}>
              <StatusBadge status={state.data.status} />
            </View>
            <Text style={styles.description}>{state.data.description}</Text>
            <View style={styles.meta}>
              <Text style={styles.metaLabel}>Submitted</Text>
              <Text style={styles.metaValue}>
                {formatDate(state.data.createdAt)}
              </Text>
            </View>
            <View style={styles.meta}>
              <Text style={styles.metaLabel}>Last updated</Text>
              <Text style={styles.metaValue}>
                {formatDate(state.data.updatedAt)}
              </Text>
            </View>
          </Card>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  badgeRow: { marginBottom: 12 },
  description: { fontSize: 15, color: '#374151', lineHeight: 22 },
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  metaLabel: { fontSize: 13, color: '#9ca3af' },
  metaValue: { fontSize: 13, fontWeight: '600', color: '#374151' },
});
