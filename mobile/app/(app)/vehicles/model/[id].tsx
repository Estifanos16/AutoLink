import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ContentLanguageToggle } from '../../../../src/components/language';
import {
  ExpandableProcedure,
  ProblemCard,
} from '../../../../src/components/knowledge';
import {
  Card,
  ErrorView,
  LoadingView,
  Screen,
  Tag,
} from '../../../../src/components/Screen';
import { useTheme, useThemedStyles, type ThemeColors } from '../../../../src/lib/theme';
import { useI18n, type LanguageCode } from '../../../../src/lib/i18n';
import { getModelOverview } from '../../../../src/features/vehicles/api';
import { RADIUS } from '../../../../src/components/ui';
import { useAuth } from '../../../../src/lib/auth';
import { useFetch } from '../../../../src/lib/useFetch';
import type {
  MediaAsset,
  ModelOverview,
} from '../../../../src/lib/types';

function yearRange(start: number | null, end: number | null, present: string) {
  if (!start && !end) return null;
  return `${start ?? '?'}–${end ?? present}`;
}

function specLine(parts: (string | null | undefined)[]) {
  const filtered = parts.filter(Boolean);
  return filtered.length ? filtered.join(' · ') : null;
}

const MEDIA_ICONS: Record<MediaAsset['type'], keyof typeof Ionicons.glyphMap> = {
  IMAGE: 'image-outline',
  DIAGRAM: 'analytics-outline',
  VIDEO: 'videocam-outline',
  AUDIO: 'musical-notes-outline',
  DOCUMENT: 'document-text-outline',
};

export default function ModelDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  // Per-content language override keyed to this model; defaults to the
  // system preference and never writes back to the account preference.
  const [override, setOverride] = useState<{ id: string; lang: LanguageCode } | null>(null);
  const contentLang = override?.id === id ? override.lang : language;
  const setContentLang = (lang: LanguageCode) => setOverride({ id, lang });
  const { state, reload } = useFetch<ModelOverview>(
    () => getModelOverview(id, contentLang),
    [id, contentLang],
  );
  const isPreferred = user?.vehicle?.id === id;

  // The overview bundles several localized entities; derive the served
  // language and the union of available translations for the toggle.
  const localized = state.status === 'success'
    ? [
        ...state.data.systems,
        ...state.data.procedures,
        ...state.data.problems,
        ...state.data.guides,
        ...state.data.media,
      ]
    : [];
  const servedLanguage =
    localized.find((x) => 'language' in x && x.language)?.language ?? contentLang;
  const availableLanguages = [
    ...new Set(
      localized.flatMap((x) =>
        'availableLanguages' in x && Array.isArray(x.availableLanguages)
          ? x.availableLanguages
          : [],
      ),
    ),
  ] as LanguageCode[];

  return (
    <>
      <Stack.Screen
        options={{
          title: state.status === 'success' ? state.data.model.name : t('vehicles.modelFallback'),
        }}
      />
      <Screen>
        {state.status === 'loading' ? <LoadingView label={t('common.loading')} /> : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' ? (
          <>
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Ionicons name="car-sport" size={44} color={colors.primary} />
              </View>
              <Tag label={state.data.model.brand.name} icon="pricetag-outline" />
              <Text style={styles.name}>{state.data.model.name}</Text>
              {isPreferred ? (
                <View style={styles.yoursBadge}>
                  <Ionicons name="star" size={12} color={colors.accent} />
                  <Text style={styles.yoursText}>{t('vehicles.yourSelectedVehicle')}</Text>
                </View>
              ) : null}
            </View>

            <Card>
              <ContentLanguageToggle
                value={contentLang}
                onChange={setContentLang}
                servedLanguage={servedLanguage}
                availableLanguages={availableLanguages.length ? availableLanguages : undefined}
              />
            </Card>

            <Card>
              <Text style={styles.sectionTitle}>{t('vehicles.aboutModel')}</Text>
              <Text style={styles.description}>
                {state.data.model.description ?? t('vehicles.noModelDescription')}
              </Text>
            </Card>

            {state.data.generations.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>{t('vehicles.generations')}</Text>
                {state.data.generations.map((g) => (
                  <View key={g.id} style={styles.listItem}>
                    <View style={styles.listItemHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listItemTitle}>{g.name}</Text>
                        <Text style={styles.listItemMeta}>
                          {[
                            yearRange(g.yearStart, g.yearEnd, t('vehicles.present')),
                            g.chassisCode,
                            g.configurationCount
                              ? t('common.configuration', { count: g.configurationCount })
                              : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </Card>
            ) : null}

            {state.data.configurations.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>{t('vehicles.engineVariants')}</Text>
                {state.data.configurations.map((c) => (
                  <View key={c.id} style={styles.listItem}>
                    <Text style={styles.listItemTitle}>
                      {c.name}
                      {c.trim ? ` · ${c.trim}` : ''}
                    </Text>
                    <Text style={styles.listItemMeta}>
                      {specLine([
                        c.engineType,
                        c.displacementCc ? `${c.displacementCc.toLocaleString()} cc` : null,
                        c.cylinders ? `${c.cylinders} cyl` : null,
                        c.fuelType,
                        c.horsepower ? `${c.horsepower} hp` : null,
                        c.torqueNm ? `${c.torqueNm} Nm` : null,
                        c.transmission,
                        c.drivetrain,
                        yearRange(c.yearStart, c.yearEnd, t('vehicles.present')),
                      ])}
                    </Text>
                  </View>
                ))}
              </Card>
            ) : null}

            {state.data.procedures.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>{t('vehicles.maintenance')}</Text>
                {state.data.procedures.map((p) => (
                  <ExpandableProcedure key={p.id} item={p} />
                ))}
              </Card>
            ) : null}

            {state.data.problems.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>{t('vehicles.commonProblems')}</Text>
                {state.data.problems.map((p) => (
                  <ProblemCard key={p.id} item={p} />
                ))}
              </Card>
            ) : null}

            {state.data.guides.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>{t('vehicles.relatedGuides')}</Text>
                {state.data.guides.map((g) => (
                  <Pressable
                    key={g.id}
                    style={styles.listItem}
                    onPress={() => router.push(`/guides/${g.id}`)}
                  >
                    <View style={styles.listItemHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listItemTitle}>{g.title}</Text>
                        {g.summary ? (
                          <Text style={styles.listItemMeta} numberOfLines={2}>
                            {g.summary}
                          </Text>
                        ) : null}
                      </View>
                      <Tag label={g.category} />
                    </View>
                  </Pressable>
                ))}
              </Card>
            ) : null}

            {state.data.systems.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>{t('vehicles.vehicleSystems')}</Text>
                <View style={styles.systemGrid}>
                  {state.data.systems.map((s) => (
                    <Pressable
                      key={s.id}
                      style={({ pressed }) => [
                        styles.systemChip,
                        pressed && styles.systemChipPressed,
                      ]}
                      onPress={() => router.push(`/systems/${s.id}`)}
                      accessibilityRole="button"
                      accessibilityLabel={t('systems.openSystem', { name: s.name })}
                    >
                      <Ionicons name="cog-outline" size={14} color={colors.primary} />
                      <Text style={styles.systemChipText}>
                        {s.name}
                        {s.componentCount ? ` (${s.componentCount})` : ''}
                      </Text>
                      <Ionicons name="chevron-forward" size={12} color={colors.muted} />
                    </Pressable>
                  ))}
                </View>
              </Card>
            ) : null}

            {state.data.media.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>{t('vehicles.diagramsMedia')}</Text>
                {state.data.media.map((m) => (
                  <Pressable
                    key={m.id}
                    style={styles.listItem}
                    onPress={() => void Linking.openURL(m.url)}
                  >
                    <View style={styles.listItemHeader}>
                      <Ionicons name={MEDIA_ICONS[m.type]} size={18} color={colors.primary} />
                      <View style={{ flex: 1, marginLeft: 8 }}>
                        <Text style={styles.listItemTitle}>
                          {m.title ?? m.type}
                        </Text>
                        <Text style={styles.listItemMeta} numberOfLines={1}>
                          {m.attribution ?? m.source ?? m.url}
                        </Text>
                      </View>
                      <Ionicons name="open-outline" size={16} color={colors.muted} />
                    </View>
                  </Pressable>
                ))}
              </Card>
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
    width: 96,
    height: 96,
    borderRadius: RADIUS.lg + 8,
    backgroundColor: c.primarySoft,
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
  yoursBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: c.accentSoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  yoursText: {
    fontSize: 12,
    fontWeight: '800',
    color: c.accent,
    letterSpacing: 0.3,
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
    borderBottomColor: c.border,
    gap: 4,
  },
  listItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  systemGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  systemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: c.primarySoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    maxWidth: '100%',
  },
  systemChipText: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '700',
    color: c.primary,
  },
  systemChipPressed: {
    opacity: 0.7,
  },
});
