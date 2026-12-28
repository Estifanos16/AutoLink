import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Card,
  ErrorView,
  formatDate,
  LoadingView,
  Screen,
} from '../../../src/components/Screen';
import { FavoriteButton } from '../../../src/components/FavoriteButton';
import { getGuide } from '../../../src/features/guides/api';
import { useAuth } from '../../../src/lib/auth';
import { recordView } from '../../../src/lib/recentlyViewed';
import { useFetch } from '../../../src/lib/useFetch';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';
import type { Guide } from '../../../src/lib/types';

export default function GuideDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { state, reload } = useFetch<Guide>(() => getGuide(id), [id]);

  useEffect(() => {
    if (state.status === 'success' && user?.id) {
      void recordView(user.id, {
        kind: 'guide',
        id: state.data.id,
        title: state.data.title,
        subtitle: state.data.category,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.status, user?.id]);

  return (
    <>
      <Stack.Screen
        options={{
          title: state.status === 'success' ? state.data.title : 'Guide',
           }}
      />
      <Screen>
        {state.status === 'loading' ? (
          <LoadingView label="Loading guide…" />
        ) : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' ? (
          <>
            <View style={styles.hero}>
              <View
                style={[
                  styles.heroIcon,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons
                  name="document-text"
                  size={40}
                  color={colors.primary}
                />
              </View>
              <View style={styles.metaRow}>
                <View
                  style={[styles.tag, { backgroundColor: colors.primarySoft }]}
                >
                  <Text style={[styles.tagText, { color: colors.primary }]}>
                    {state.data.category}
                  </Text>
                </View>
                {state.data.publishedAt ? (
                  <Text style={styles.date}>
                    {formatDate(state.data.publishedAt)}
                  </Text>
                ) : null}
                <View style={styles.metaSpacer} />
                <FavoriteButton guide={state.data} />
              </View>
              <Text style={styles.title}>{state.data.title}</Text>
              {state.data.summary ? (
                <Text style={styles.summary}>{state.data.summary}</Text>
              ) : null}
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

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    hero: {
      alignItems: 'center',
      paddingVertical: 16,
      gap: 10,
    },
    heroIcon: {
      width: 76,
      height: 76,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      width: '100%',
    },
    metaSpacer: { flex: 1 },
    tag: {
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 4,
    },
    tagText: { fontSize: 12, fontWeight: '700' },
    date: { fontSize: 12, color: c.muted },
    title: {
      fontSize: 24,
      fontWeight: '800',
      color: c.text,
      textAlign: 'center',
    },
    summary: {
      fontSize: 15,
      color: c.muted,
      lineHeight: 22,
      textAlign: 'center',
    },
    content: {
      fontSize: 16,
      color: c.text,
      lineHeight: 28,
    },
  });
