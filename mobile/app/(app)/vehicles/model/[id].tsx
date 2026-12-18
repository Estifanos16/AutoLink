import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Card,
  COLORS,
  ErrorView,
  LoadingView,
  RADIUS,
  Screen,
  Tag,
} from '../../../../src/components/Screen';
import { getModel } from '../../../../src/features/vehicles/api';
import { useAuth } from '../../../../src/lib/auth';
import { useFetch } from '../../../../src/lib/useFetch';
import type { VehicleModel } from '../../../../src/lib/types';

export default function ModelDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { state, reload } = useFetch<VehicleModel>(() => getModel(id), [id]);
  const isPreferred = user?.vehicle?.id === id;

  return (
    <>
      <Stack.Screen
        options={{
          title: state.status === 'success' ? state.data.name : 'Model',
        }}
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
                  size={44}
                  color={COLORS.primary}
                />
              </View>
              <Tag label={state.data.brand.name} icon="pricetag-outline" />
              <Text style={styles.name}>{state.data.name}</Text>
              {isPreferred ? (
                <View style={styles.yoursBadge}>
                  <Ionicons name="star" size={12} color={COLORS.accent} />
                  <Text style={styles.yoursText}>Your selected vehicle</Text>
                </View>
              ) : null}
            </View>

            <Card>
              <Text style={styles.sectionTitle}>About this model</Text>
              <Text style={styles.description}>
                {state.data.description ??
                  'No description has been published for this model yet.'}
              </Text>
            </Card>

            <Card>
              <Text style={styles.sectionTitle}>Details</Text>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Brand</Text>
                <Text style={styles.detailValue}>{state.data.brand.name}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Model</Text>
                <Text style={styles.detailValue}>{state.data.name}</Text>
              </View>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Status</Text>
                <Text style={styles.detailValue}>
                  {state.data.isActive ? 'Available' : 'Unavailable'}
                </Text>
              </View>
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
    paddingVertical: 24,
    gap: 10,
  },
  heroIcon: {
    width: 96,
    height: 96,
    borderRadius: RADIUS.lg + 8,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  name: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.text,
    textAlign: 'center',
  },
  yoursBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.accentSoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  yoursText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.accent,
    letterSpacing: 0.3,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 8,
  },
  description: {
    fontSize: 15,
    color: '#334155',
    lineHeight: 24,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 12,
  },
  detailLabel: { fontSize: 14, color: COLORS.muted },
  detailValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    flexShrink: 1,
    textAlign: 'right',
  },
});
