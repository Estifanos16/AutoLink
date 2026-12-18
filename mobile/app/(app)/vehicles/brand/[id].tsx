import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import {
  EmptyView,
  ErrorView,
  ListItem,
  LoadingView,
  Screen,
} from '../../../../src/components/Screen';
import { getBrand } from '../../../../src/features/vehicles/api';
import { useFetch } from '../../../../src/lib/useFetch';
import type { BrandDetail } from '../../../../src/lib/types';

export default function BrandDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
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
            <Text style={styles.count}>
              {state.data.models.length} model
              {state.data.models.length === 1 ? '' : 's'}
            </Text>
            {state.data.models.length === 0 ? (
              <EmptyView
                title="No models"
                subtitle="This brand has no active models yet."
              />
            ) : (
              state.data.models.map((model) => (
                <ListItem
                  key={model.id}
                  title={model.name}
                  subtitle={model.description ?? undefined}
                  onPress={() => router.push(`/vehicles/model/${model.id}`)}
                />
              ))
            )}
          </>
        ) : null}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  count: { fontSize: 13, color: '#6b7280', marginBottom: 4 },
});
