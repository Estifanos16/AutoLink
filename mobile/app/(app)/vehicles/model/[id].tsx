import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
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
import { getModelOverview } from '../../../../src/features/vehicles/api';
import { useAuth } from '../../../../src/lib/auth';
import { useFetch } from '../../../../src/lib/useFetch';
import type {
  MaintenanceProcedure,
  MediaAsset,
  ModelOverview,
  VehicleProblem,
} from '../../../../src/lib/types';

function yearRange(start: number | null, end: number | null) {
  if (!start && !end) return null;
  return `${start ?? '?'}–${end ?? 'present'}`;
}

function specLine(parts: (string | null | undefined)[]) {
  const filtered = parts.filter(Boolean);
  return filtered.length ? filtered.join(' · ') : null;
}

function SeverityBadge({ severity }: { severity: string | null }) {
  if (!severity) return null;
  const color =
    severity === 'CRITICAL'
      ? '#dc2626'
      : severity === 'HIGH'
        ? '#ea580c'
        : severity === 'MEDIUM'
          ? '#d97706'
          : '#64748b';
  return (
    <View style={[styles.severityBadge, { backgroundColor: `${color}18` }]}>
      <Text style={[styles.severityText, { color }]}>{severity}</Text>
    </View>
  );
}

function ExpandableProcedure({ item }: { item: MaintenanceProcedure }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable style={styles.listItem} onPress={() => setOpen((v) => !v)}>
      <View style={styles.listItemHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.listItemTitle}>{item.title}</Text>
          <Text style={styles.listItemMeta}>
            {[
              item.system?.name,
              item.intervalKm ? `every ${item.intervalKm.toLocaleString()} km` : null,
              item.intervalMonths ? `every ${item.intervalMonths} mo` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.muted} />
      </View>
      {open ? (
        <View style={styles.expandedBody}>
          {item.summary ? <Text style={styles.bodyText}>{item.summary}</Text> : null}
          <Text style={styles.bodyText}>{item.content}</Text>
          {item.safetyNotes ? (
            <View style={styles.warningBox}>
              <Ionicons name="warning-outline" size={14} color="#b45309" />
              <Text style={styles.warningText}>{item.safetyNotes}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

function ProblemCard({ item }: { item: VehicleProblem }) {
  const [open, setOpen] = useState(false);
  return (
    <Pressable style={styles.listItem} onPress={() => setOpen((v) => !v)}>
      <View style={styles.listItemHeader}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={styles.listItemTitle}>{item.title}</Text>
          <SeverityBadge severity={item.severity} />
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.muted} />
      </View>
      {item.summary ? <Text style={styles.listItemMeta}>{item.summary}</Text> : null}
      {open ? (
        <View style={styles.expandedBody}>
          {item.symptoms ? (
            <>
              <Text style={styles.subLabel}>Symptoms</Text>
              <Text style={styles.bodyText}>{item.symptoms}</Text>
            </>
          ) : null}
          {item.possibleCauses.length > 0 ? (
            <>
              <Text style={styles.subLabel}>Possible causes</Text>
              {item.possibleCauses.map((c, i) => (
                <Text key={i} style={styles.bulletText}>• {c}</Text>
              ))}
            </>
          ) : null}
          {item.diagnosticSteps.length > 0 ? (
            <>
              <Text style={styles.subLabel}>Diagnostics</Text>
              {item.diagnosticSteps.map((s, i) => (
                <Text key={i} style={styles.bulletText}>{i + 1}. {s}</Text>
              ))}
            </>
          ) : null}
          {item.repairGuidance ? (
            <>
              <Text style={styles.subLabel}>Repair guidance</Text>
              <Text style={styles.bodyText}>{item.repairGuidance}</Text>
            </>
          ) : null}
          {item.safetyWarnings.length > 0 ? (
            <View style={styles.warningBox}>
              <Ionicons name="warning-outline" size={14} color="#b45309" />
              <Text style={styles.warningText}>{item.safetyWarnings.join(' ')}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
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
                <Ionicons name="car-sport" size={44} color={COLORS.primary} />
              </View>
              <Tag label={state.data.model.brand.name} icon="pricetag-outline" />
              <Text style={styles.name}>{state.data.model.name}</Text>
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
                    <View key={s.id} style={styles.systemChip}>
                      <Ionicons name="cog-outline" size={14} color={COLORS.primary} />
                      <Text style={styles.systemChipText}>
                        {s.name}
                        {s.componentCount ? ` (${s.componentCount})` : ''}
                      </Text>
                    </View>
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
                      <Ionicons name={MEDIA_ICONS[m.type]} size={18} color={COLORS.primary} />
                      <View style={{ flex: 1, marginLeft: 8 }}>
                        <Text style={styles.listItemTitle}>
                          {m.title ?? m.type}
                        </Text>
                        <Text style={styles.listItemMeta} numberOfLines={1}>
                          {m.attribution ?? m.source ?? m.url}
                        </Text>
                      </View>
                      <Ionicons name="open-outline" size={16} color={COLORS.muted} />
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
  listItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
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
    color: COLORS.text,
  },
  listItemMeta: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  expandedBody: {
    marginTop: 8,
    gap: 6,
  },
  bodyText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  bulletText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
    marginLeft: 4,
  },
  warningBox: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#fffbeb',
    borderRadius: RADIUS.sm,
    padding: 8,
    marginTop: 4,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    color: '#92400e',
    lineHeight: 18,
  },
  severityBadge: {
    borderRadius: RADIUS.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  severityText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.4,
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
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  systemChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
});
