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
import { COLORS } from '../../../../src/components/ui';
import { getBrand } from '../../../../src/features/vehicles/api';
import { useAuth } from '../../../../src/lib/auth';
import { useFetch } from '../../../../src/lib/useFetch';
import type { BrandDetail } from '../../../../src/lib/types';

export default function BrandDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const preferred = user?.vehicle ?? null;
  const { state, reload } = useFetch<BrandDetail>(() => getBrand(id), [id]);

  return (
    <>
      <Stack.Screen
        options={{ title: state.status === 'success' ? state.data.name : 'Brand' }}
      />
      <Screen>
        {state.status === 'loading' ? <LoadingView label="Loading…" /> : null}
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
                  color={COLORS.primary}
                />
              </View>
              <Text style={styles.heroName}>{state.data.name}</Text>
              <Text style={styles.heroCount}>
                {state.data.models.length} model
                {state.data.models.length === 1 ? '' : 's'}
              </Text>
            </View>
            {state.data.models.length === 0 ? (
              <EmptyView
                title="No models"
                subtitle="This brand has no active models yet."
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
                        ? 'Your selected vehicle'
                        : (model.description ?? undefined)
                    }
                    icon={
                      <Ionicons name="car" size={20} color={COLORS.primary} />
                    }
                    right={
                      isPreferred ? (
                        <View style={styles.prefBadge}>
                          <Ionicons
                            name="star"
                            size={10}
                            color={COLORS.accent}
                          />
                          <Text style={styles.prefBadgeText}>Yours</Text>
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

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    paddingVertical: 20,
    gap: 6,
  },
  heroIcon: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  heroName: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  heroCount: { fontSize: 13, color: COLORS.muted },
  prefBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 999,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  prefBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.accent,
    letterSpacing: 0.3,
  },
});
