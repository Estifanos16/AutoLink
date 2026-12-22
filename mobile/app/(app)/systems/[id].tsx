import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  ExpandableProcedure,
  ProblemCard,
} from '../../../src/components/knowledge';
import {
  Card,
  COLORS,
  EmptyView,
  ErrorView,
  LoadingView,
  Screen,
  Tag,
} from '../../../src/components/Screen';
import {
  getSystem,
  listSystemProblems,
  listSystemProcedures,
} from '../../../src/features/systems/api';
import { useFetch } from '../../../src/lib/useFetch';
import type {
  MaintenanceProcedure,
  SystemDetail,
  VehicleProblem,
} from '../../../src/lib/types';

interface SystemOverview {
  system: SystemDetail;
  procedures: MaintenanceProcedure[];
  problems: VehicleProblem[];
}

export default function SystemDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, reload } = useFetch<SystemOverview>(async () => {
    const [system, procedures, problems] = await Promise.all([
      getSystem(id),
      listSystemProcedures(id),
      listSystemProblems(id),
    ]);
    return {
      system,
      procedures: procedures.data,
      problems: problems.data,
    };
  }, [id]);

  const title =
    state.status === 'success' ? state.data.system.name : 'System';

  return (
    <>
      <Stack.Screen options={{ title }} />
      <Screen>
        {state.status === 'loading' ? <LoadingView label="Loading…" /> : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' ? (
          <>
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Ionicons name="cog-outline" size={44} color={COLORS.primary} />
              </View>
              {state.data.system.category ? (
                <Tag
                  label={state.data.system.category}
                  icon="pricetag-outline"
                />
              ) : null}
              <Text style={styles.name}>{state.data.system.name}</Text>
            </View>

            <Card>
              <Text style={styles.sectionTitle}>About this system</Text>
              <Text style={styles.description}>
                {state.data.system.description ??
                  'No description has been published for this system yet.'}
              </Text>
            </Card>

            {state.data.system.components.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>
                  Components ({state.data.system.components.length})
                </Text>
                {state.data.system.components.map((c) => (
                  <View key={c.id} style={styles.listItem}>
                    <Text style={styles.listItemTitle}>{c.name}</Text>
                    <Text style={styles.listItemMeta}>
                      {[
                        c.purpose,
                        c.location ? `Location: ${c.location}` : null,
                        c.procedureCount
                          ? `${c.procedureCount} procedure${c.procedureCount === 1 ? '' : 's'}`
                          : null,
                        c.problemCount
                          ? `${c.problemCount} problem${c.problemCount === 1 ? '' : 's'}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                    {c.description ? (
                      <Text style={styles.bodyText}>{c.description}</Text>
                    ) : null}
                  </View>
                ))}
              </Card>
            ) : null}

            {state.data.procedures.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>Maintenance</Text>
                {state.data.procedures.map((p) => (
                  <ExpandableProcedure key={p.id} item={p} />
                ))}
              </Card>
            ) : null}

            {state.data.problems.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>Common problems</Text>
                {state.data.problems.map((p) => (
                  <ProblemCard key={p.id} item={p} />
                ))}
              </Card>
            ) : null}

            {state.data.system.components.length === 0 &&
            state.data.procedures.length === 0 &&
            state.data.problems.length === 0 ? (
              <EmptyView
                title="No details yet"
                subtitle="Components, procedures and problems for this system have not been published."
                icon="cog-outline"
              />
            ) : null}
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
    borderRadius: 28,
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
  listItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 4,
  },
  listItemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  listItemMeta: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  bodyText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
    marginTop: 4,
  },
});
