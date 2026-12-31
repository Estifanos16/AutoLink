import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ErrorView,
  formatDate,
  LoadingView,
  Screen,
  StatusBadge,
} from '../../../src/components/Screen';
import { getAssistanceRequest } from '../../../src/features/assistance/api';
import { useAuth } from '../../../src/lib/auth';
import { useI18n } from '../../../src/lib/i18n';
import { useFetch } from '../../../src/lib/useFetch';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';
import type { AssistanceRequest } from '../../../src/lib/types';

export default function AssistanceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const styles = useThemedStyles(makeStyles);
  const { state, reload } = useFetch<AssistanceRequest>(
    () =>
      token
        ? getAssistanceRequest(id, token)
        : Promise.reject(new Error('Not authenticated')),
    [id, token],
  );

  return (
    <>
      <Stack.Screen options={{ title: t('assistance.requestDetails') }} />
      <Screen>
        {state.status === 'loading' ? <LoadingView /> : null}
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
                <Ionicons name="construct" size={32} color={colors.primary} />
              </View>
              <StatusBadge status={state.data.status} />
            </View>
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={styles.description}>{state.data.description}</Text>
              <View
                style={[styles.meta, { borderTopColor: colors.border }]}
              >
                <Text style={styles.metaLabel}>{t('assistance.submitted')}</Text>
                <Text style={styles.metaValue}>
                  {formatDate(state.data.createdAt, language)}
                </Text>
              </View>
              <View
                style={[styles.meta, { borderTopColor: colors.border }]}
              >
                <Text style={styles.metaLabel}>{t('assistance.lastUpdated')}</Text>
                <Text style={styles.metaValue}>
                  {formatDate(state.data.updatedAt, language)}
                </Text>
              </View>
            </View>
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
      paddingVertical: 20,
      gap: 12,
    },
    heroIcon: {
      width: 72,
      height: 72,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
    },
    card: {
      borderRadius: 20,
      borderWidth: 1,
      padding: 18,
    },
    description: {
      fontSize: 15,
      color: c.text,
      lineHeight: 24,
      marginBottom: 8,
    },
    meta: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: 12,
      paddingTop: 12,
      borderTopWidth: 1,
    },
    metaLabel: { fontSize: 13, color: c.muted },
    metaValue: { fontSize: 13, fontWeight: '700', color: c.text },
  });
