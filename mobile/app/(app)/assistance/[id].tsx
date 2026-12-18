import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  ErrorView,
  formatDate,
  LoadingView,
  RADIUS,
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
          <>
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Ionicons name="construct" size={32} color={COLORS.accent} />
              </View>
              <StatusBadge status={state.data.status} />
            </View>
            <View style={styles.card}>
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
            </View>
          </>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 12,
  },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
  },
  description: {
    fontSize: 15,
    color: '#334155',
    lineHeight: 24,
    marginBottom: 8,
  },
  meta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  metaLabel: { fontSize: 13, color: COLORS.muted },
  metaValue: { fontSize: 13, fontWeight: '700', color: '#334155' },
});
