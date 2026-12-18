import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Card,
  COLORS,
  ErrorView,
  formatDate,
  LoadingView,
  RADIUS,
  Screen,
} from '../../../src/components/Screen';
import { FavoriteButton } from '../../../src/components/FavoriteButton';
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
          <>
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Ionicons
                  name="document-text"
                  size={36}
                  color={COLORS.primary}
                />
              </View>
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
              <FavoriteButton guide={state.data} />
            </View>

            <Card>
              <Text style={styles.content}>{state.data.content}</Text>
            </Card>
          </>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 10,
  },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  tag: {
    borderRadius: RADIUS.pill,
    backgroundColor: '#eef2ff',
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  tagText: { fontSize: 12, fontWeight: '700', color: '#4338ca' },
  date: { fontSize: 12, color: COLORS.muted },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  summary: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 22,
    textAlign: 'center',
  },
  content: {
    fontSize: 15,
    color: '#334155',
    lineHeight: 26,
  },
});
