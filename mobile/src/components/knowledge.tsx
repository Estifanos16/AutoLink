import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from './Screen';
import type { MaintenanceProcedure, VehicleProblem } from '../lib/types';

export function ExpandableProcedure({ item }: { item: MaintenanceProcedure }) {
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

export function ProblemCard({ item }: { item: VehicleProblem }) {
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

const styles = StyleSheet.create({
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
});
