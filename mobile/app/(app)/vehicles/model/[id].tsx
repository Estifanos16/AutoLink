import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import {
  Card,
  COLORS,
  ErrorView,
  LoadingView,
  Screen,
} from '../../../../src/components/Screen';
import { getModel } from '../../../../src/features/vehicles/api';
import { useFetch } from '../../../../src/lib/useFetch';
import type { VehicleModel } from '../../../../src/lib/types';

export default function ModelDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, reload } = useFetch<VehicleModel>(() => getModel(id), [id]);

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
          <Card>
            <Text style={styles.brand}>{state.data.brand.name}</Text>
            <Text style={styles.name}>{state.data.name}</Text>
            <Text style={styles.description}>
              {state.data.description ?? 'No description available.'}
            </Text>
          </Card>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  brand: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  name: { fontSize: 24, fontWeight: '800', color: '#111827', marginTop: 4 },
  description: { fontSize: 15, color: '#4b5563', lineHeight: 22, marginTop: 12 },
});
