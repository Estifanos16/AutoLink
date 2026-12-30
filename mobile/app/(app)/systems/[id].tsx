import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ContentLanguageToggle } from '../../../src/components/language';
import {
  ExpandableProcedure,
  ProblemCard,
} from '../../../src/components/knowledge';
import {
  Card,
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
import { useAuth } from '../../../src/lib/auth';
import { useI18n, type LanguageCode } from '../../../src/lib/i18n';
import { recordView } from '../../../src/lib/recentlyViewed';
import { useFetch } from '../../../src/lib/useFetch';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';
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
  const { user } = useAuth();
  const { colors } = useTheme();
  const { t, language: systemLang } = useI18n();
  const styles = useThemedStyles(makeStyles);
  // Per-content language override keyed to this system; defaults to the
  // system preference and resets when another system is opened.
  const [override, setOverride] = useState<{ id: string; lang: LanguageCode } | null>(null);
  const contentLang = override?.id === id ? override.lang : systemLang;
  const setContentLang = (lang: LanguageCode) => setOverride({ id, lang });
  const { state, reload } = useFetch<SystemOverview>(async () => {
    const [system, procedures, problems] = await Promise.all([
      getSystem(id, contentLang),
      listSystemProcedures(id, 10, contentLang),
      listSystemProblems(id, 10, contentLang),
    ]);
    return {
      system,
      procedures: procedures.data,
      problems: problems.data,
    };
  }, [id, contentLang]);

  const title =
    state.status === 'success' ? state.data.system.name : t('tabs.systems');

  useEffect(() => {
    if (state.status === 'success' && user?.id) {
      void recordView(user.id, {
        kind: 'system',
        id: state.data.system.id,
        title: state.data.system.name,
        subtitle: state.data.system.category,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.status, user?.id]);

  return (
    <>
      <Stack.Screen options={{ title }} />
      <Screen>
        {state.status === 'loading' ? <LoadingView /> : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' ? (
          <>
            <ContentLanguageToggle
              value={contentLang}
              onChange={setContentLang}
              servedLanguage={state.data.system.language}
              availableLanguages={state.data.system.availableLanguages}
            />
            <View style={styles.hero}>
              <View
                style={[
                  styles.heroIcon,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons
                  name="cog"
                  size={52}
                  color={colors.primary}
                />
              </View>
              {state.data.system.category ? (
                <Tag
                  label={state.data.system.category}
                  icon="pricetag-outline"
                />
              ) : null}
              <Text style={styles.name}>{state.data.system.name}</Text>
              <Text style={styles.heroMeta}>
                {t('common.component', { count: state.data.system.componentCount })} ·{' '}
                {t('common.procedure', { count: state.data.procedures.length })} ·{' '}
                {t('common.problem', { count: state.data.problems.length })}
              </Text>
            </View>

            <Card>
              <Text style={styles.sectionTitle}>{t('systems.about')}</Text>
              <Text style={styles.description}>
                {state.data.system.description ?? t('systems.noDescription')}
              </Text>
            </Card>

            {state.data.system.components.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>
                  {t('systems.components')} ({state.data.system.components.length})
                </Text>
                {state.data.system.components.map((c) => (
                  <View
                    key={c.id}
                    style={[styles.listItem, { borderBottomColor: colors.border }]}
                  >
                    <Text style={styles.listItemTitle}>{c.name}</Text>
                    <Text style={styles.listItemMeta}>
                      {[
                        c.purpose,
                        c.location ? `${t('systems.locationPrefix')}: ${c.location}` : null,
                        c.procedureCount
                          ? t('common.procedure', { count: c.procedureCount })
                          : null,
                        c.problemCount
                          ? t('common.problem', { count: c.problemCount })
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
                <Text style={styles.sectionTitle}>{t('systems.maintenance')}</Text>
                {state.data.procedures.map((p) => (
                  <ExpandableProcedure key={p.id} item={p} />
                ))}
              </Card>
            ) : null}

            {state.data.problems.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>{t('systems.commonProblems')}</Text>
                {state.data.problems.map((p) => (
                  <ProblemCard key={p.id} item={p} />
                ))}
              </Card>
            ) : null}

            {state.data.system.components.length === 0 &&
            state.data.procedures.length === 0 &&
            state.data.problems.length === 0 ? (
              <EmptyView
                title={t('systems.noDetailsYet')}
                subtitle={t('systems.noDetailsSub')}
                icon="cog-outline"
              />
            ) : null}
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
      paddingVertical: 24,
      gap: 10,
    },
    heroIcon: {
      width: 104,
      height: 104,
      borderRadius: 30,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 6,
    },
    name: {
      fontSize: 26,
      fontWeight: '800',
      color: c.text,
      textAlign: 'center',
    },
    heroMeta: {
      fontSize: 13,
      color: c.muted,
      textAlign: 'center',
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: c.text,
      marginBottom: 8,
    },
    description: {
      fontSize: 15,
      color: c.text,
      lineHeight: 24,
    },
    listItem: {
      paddingVertical: 10,
      borderBottomWidth: 1,
      gap: 4,
    },
    listItemTitle: {
      fontSize: 14,
      fontWeight: '700',
      color: c.text,
    },
    listItemMeta: {
      fontSize: 12,
      color: c.muted,
      marginTop: 2,
    },
    bodyText: {
      fontSize: 13,
      color: c.muted,
      lineHeight: 20,
    },
  });
