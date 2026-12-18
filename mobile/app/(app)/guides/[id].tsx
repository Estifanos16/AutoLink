import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import {
  Card,
  ErrorView,
  formatDate,
  LoadingView,
  Screen,
} from '../../../src/components/Screen';
import { getGuide } from '../../../src/features/guides/api';
import { useFetch } from '../../../src/lib/useFetch';
import type { Guide } from '../../../src/lib/types';

export default function GuideDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, reload } = useFetch<Guide>(() => getGuide(id), [id]);

  return (
    <>
      <Stack.Screen
        options={{ title: state.status === 'success' ? state.data.title : 'Guide' }}
      />
      <Screen>
        {state.status === 'loading' ? <LoadingView label="Loading guide…" /> : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' ? (
          <Card>
            <View style={styles.metaRow}>
              <View style={styles.tag}>
                <Text style={styles.tagText}>{state.data.category}</Text>
              </View>
              {state.data.publishedAt ? (
                <Text style={styles.date}>
                  {formatDate(state.data.publishedAt)}
                </Text>
              ) : null}
            </View>
            <Text style={styles.title}>{state.data.title}</Text>
            {state.data.summary ? (
              <Text style={styles.summary}>{state.data.summary}</Text>
            ) : null}
            <Text style={styles.content}>{state.data.content}</Text>
          </Card>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  tag: {
    borderRadius: 999,
    backgroundColor: '#eef2ff',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: { fontSize: 11, fontWeight: '700', color: '#4338ca' },
  date: { fontSize: 12, color: '#9ca3af' },
  title: { fontSize: 22, fontWeight: '800', color: '#111827', marginBottom: 8 },
  summary: { fontSize: 15, color: '#4b5563', lineHeight: 22, marginBottom: 16 },
  content: { fontSize: 15, color: '#374151', lineHeight: 24 },
});
