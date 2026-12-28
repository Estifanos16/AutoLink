import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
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
import { getModelOverview } from '../../../../src/features/vehicles/api';
import { RADIUS } from '../../../../src/components/ui';
import { useAuth } from '../../../../src/lib/auth';
import { useFetch } from '../../../../src/lib/useFetch';
import type {
  MediaAsset,
  ModelOverview,
} from '../../../../src/lib/types';

function yearRange(start: number | null, end: number | null) {
  if (!start && !end) return null;
  return `${start ?? '?'}–${end ?? 'present'}`;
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
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const { state, reload } = useFetch<ModelOverview>(() => getModelOverview(id), [id]);
  const isPreferred = user?.vehicle?.id === id;

  return (
    <>
      <Stack.Screen
        options={{
          title: state.status === 'success' ? state.data.model.name : 'Model',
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
                <Ionicons name="car-sport" size={44} color={colors.primary} />
              </View>
              <Tag label={state.data.model.brand.name} icon="pricetag-outline" />
              <Text style={styles.name}>{state.data.model.name}</Text>
              {isPreferred ? (
                <View style={styles.yoursBadge}>
                  <Ionicons name="star" size={12} color={colors.accent} />
                  <Text style={styles.yoursText}>Your selected vehicle</Text>
                </View>
              ) : null}
            </View>

            <Card>
              <Text style={styles.sectionTitle}>About this model</Text>
              <Text style={styles.description}>
                {state.data.model.description ??
                  'No description has been published for this model yet.'}
              </Text>
            </Card>

            {state.data.generations.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>Generations</Text>
                {state.data.generations.map((g) => (
                  <View key={g.id} style={styles.listItem}>
                    <View style={styles.listItemHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listItemTitle}>{g.name}</Text>
                        <Text style={styles.listItemMeta}>
                          {[
                            yearRange(g.yearStart, g.yearEnd),
                            g.chassisCode,
                            g.configurationCount
                              ? `${g.configurationCount} configuration${g.configurationCount === 1 ? '' : 's'}`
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
                <Text style={styles.sectionTitle}>Engine & variants</Text>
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
                        yearRange(c.yearStart, c.yearEnd),
                      ])}
                    </Text>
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

            {state.data.guides.length > 0 ? (
              <Card>
                <Text style={styles.sectionTitle}>Related guides</Text>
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
                <Text style={styles.sectionTitle}>Vehicle systems</Text>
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
                      accessibilityLabel={`Open ${s.name} system`}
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
                <Text style={styles.sectionTitle}>Diagrams & media</Text>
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
