import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EmptyView,
  ErrorView,
  ListItem,
  LoadingView,
  Screen,
} from '../../../../src/components/Screen';
import { useTheme, useThemedStyles, type ThemeColors } from '../../../../src/lib/theme';
import { useI18n } from '../../../../src/lib/i18n';
import { getBrand } from '../../../../src/features/vehicles/api';
import { useAuth } from '../../../../src/lib/auth';
import { useFetch } from '../../../../src/lib/useFetch';
import type { BrandDetail } from '../../../../src/lib/types';

export default function BrandDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  const preferred = user?.vehicle ?? null;
  const { state, reload } = useFetch<BrandDetail>(() => getBrand(id), [id]);

  return (
    <>
      <Stack.Screen
        options={{ title: state.status === 'success' ? state.data.name : t('vehicles.brandFallback') }}
      />
      <Screen>
        {state.status === 'loading' ? <LoadingView /> : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' ? (
          <>
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Ionicons
                  name="car-sport"
                  size={34}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.heroName}>{state.data.name}</Text>
              <Text style={styles.heroCount}>
                {t('common.model', { count: state.data.models.length })}
              </Text>
            </View>
            {state.data.models.length === 0 ? (
              <EmptyView
                title={t('vehicles.noModelsTitle')}
                subtitle={t('vehicles.noModelsSubBrand')}
                icon="car-outline"
              />
            ) : (
              state.data.models.map((model) => {
                const isPreferred = preferred?.id === model.id;
                return (
                  <ListItem
                    key={model.id}
                    title={model.name}
                    subtitle={
                      isPreferred
                        ? t('vehicles.yourSelectedVehicle')
                        : (model.description ?? undefined)
                    }
                    icon={
                      <Ionicons name="car" size={20} color={colors.primary} />
                    }
                    right={
                      isPreferred ? (
                        <View
                          style={[
                            styles.prefBadge,
                            { backgroundColor: colors.accentSoft },
                          ]}
                        >
                          <Ionicons
                            name="star"
                            size={10}
                            color={colors.accent}
                          />
                          <Text
                            style={[styles.prefBadgeText, { color: colors.accent }]}
                          >
                            {t('common.yours')}
                          </Text>
                        </View>
                      ) : undefined
                    }
                    onPress={() => router.push(`/vehicles/model/${model.id}`)}
                  />
                );
              })
            )}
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
      gap: 6,
    },
    heroIcon: {
      width: 72,
      height: 72,
      borderRadius: 22,
      backgroundColor: c.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    heroName: { fontSize: 24, fontWeight: '800', color: c.text },
    heroCount: { fontSize: 13, color: c.muted },
    prefBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    prefBadgeText: {
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.3,
    },
  });
