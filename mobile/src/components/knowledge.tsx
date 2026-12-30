import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../lib/theme';
import { useI18n } from '../lib/i18n';
import type { MaintenanceProcedure, VehicleProblem } from '../lib/types';
import { RADIUS } from './ui';

export function ExpandableProcedure({ item }: { item: MaintenanceProcedure }) {
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable style={styles.listItem} onPress={() => setOpen((v) => !v)}>
      <View style={styles.listItemHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.listItemTitle}>{item.title}</Text>
          <Text style={styles.listItemMeta}>
            {[
              item.system?.name,
              item.intervalKm
                ? t('knowledge.everyKm', { count: item.intervalKm.toLocaleString() })
                : null,
              item.intervalMonths
                ? t('knowledge.everyMonths', { count: item.intervalMonths })
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
      </View>
      {open ? (
        <View style={styles.expandedBody}>
          {item.summary ? <Text style={styles.bodyText}>{item.summary}</Text> : null}
          <Text style={styles.bodyText}>{item.content}</Text>
          {item.safetyNotes ? (
            <View style={[styles.warningBox, { backgroundColor: colors.warningSoft }]}>
              <Ionicons name="warning-outline" size={14} color={colors.warning} />
              <Text style={[styles.warningText, { color: colors.warning }]}>{item.safetyNotes}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const SEVERITY_I18N_KEYS: Record<string, string> = {
  CRITICAL: 'knowledge.severityCritical',
  HIGH: 'knowledge.severityHigh',
  MEDIUM: 'knowledge.severityMedium',
  LOW: 'knowledge.severityLow',
};

function SeverityBadge({ severity }: { severity: string | null }) {
  const { colors, isDark } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  if (!severity) return null;
  const color =
    severity === 'CRITICAL'
      ? isDark ? '#F87171' : '#DC2626'
      : severity === 'HIGH'
        ? colors.warning
        : severity === 'MEDIUM'
          ? isDark ? '#FBBF24' : '#D97706'
          : colors.muted;
  const label = SEVERITY_I18N_KEYS[severity]
    ? t(SEVERITY_I18N_KEYS[severity])
    : severity;
  return (
    <View style={[styles.severityBadge, { backgroundColor: `${color}22` }]}>
      <Text style={[styles.severityText, { color }]}>{label}</Text>
    </View>
  );
}

export function ProblemCard({ item }: { item: VehicleProblem }) {
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable style={styles.listItem} onPress={() => setOpen((v) => !v)}>
      <View style={styles.listItemHeader}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={styles.listItemTitle}>{item.title}</Text>
          <SeverityBadge severity={item.severity} />
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
      </View>
      {item.summary ? <Text style={styles.listItemMeta}>{item.summary}</Text> : null}
      {open ? (
        <View style={styles.expandedBody}>
          {item.symptoms ? (
            <>
              <Text style={styles.subLabel}>{t('knowledge.symptoms')}</Text>
              <Text style={styles.bodyText}>{item.symptoms}</Text>
            </>
          ) : null}
          {item.possibleCauses.length > 0 ? (
            <>
              <Text style={styles.subLabel}>{t('knowledge.possibleCauses')}</Text>
              {item.possibleCauses.map((c, i) => (
                <Text key={i} style={styles.bulletText}>• {c}</Text>
              ))}
            </>
          ) : null}
          {item.diagnosticSteps.length > 0 ? (
            <>
              <Text style={styles.subLabel}>{t('knowledge.diagnostics')}</Text>
              {item.diagnosticSteps.map((s, i) => (
                <Text key={i} style={styles.bulletText}>{i + 1}. {s}</Text>
              ))}
            </>
          ) : null}
          {item.repairGuidance ? (
            <>
              <Text style={styles.subLabel}>{t('knowledge.repairGuidance')}</Text>
              <Text style={styles.bodyText}>{item.repairGuidance}</Text>
            </>
          ) : null}
          {item.safetyWarnings.length > 0 ? (
            <View style={[styles.warningBox, { backgroundColor: colors.warningSoft }]}>
              <Ionicons name="warning-outline" size={14} color={colors.warning} />
              <Text style={[styles.warningText, { color: colors.warning }]}>{item.safetyWarnings.join(' ')}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </Pressable>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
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
      flexShrink: 1,
    },
    listItemMeta: {
      fontSize: 12,
      color: c.muted,
      marginTop: 2,
    },
    expandedBody: {
      marginTop: 8,
      gap: 6,
    },
    bodyText: {
      fontSize: 13,
      color: c.text,
      lineHeight: 20,
    },
    subLabel: {
      fontSize: 12,
      fontWeight: '800',
      color: c.text,
      marginTop: 4,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    bulletText: {
      fontSize: 13,
      color: c.text,
      lineHeight: 20,
      marginLeft: 4,
    },
    warningBox: {
      flexDirection: 'row',
      gap: 6,
      borderRadius: RADIUS.sm,
      padding: 8,
      marginTop: 4,
    },
    warningText: {
      flex: 1,
      fontSize: 12,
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
