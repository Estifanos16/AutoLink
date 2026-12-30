import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../lib/theme';
import { useI18n, type LanguageCode } from '../lib/i18n';
import { COLORS, RADIUS } from './ui';

export { COLORS, RADIUS };

export function Screen({
  children,
  scroll = true,
}: {
  children: ReactNode;
  scroll?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.flex}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function LoadingView({ label }: { label?: string }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.muted}>{label ?? t('common.loading')}</Text>
    </View>
  );
}

export function ErrorView({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.center}>
      <View style={styles.stateIcon}>
        <Ionicons
          name="cloud-offline-outline"
          size={30}
          color={colors.muted}
        />
      </View>
      <Text style={styles.errorTitle}>{t('common.somethingWentWrong')}</Text>
      <Text style={styles.muted}>{message}</Text>
      {onRetry ? (
        <Pressable
          style={[styles.retry, { backgroundColor: colors.primary }]}
          onPress={onRetry}
          accessibilityRole="button"
        >
          <Text style={[styles.retryText, { color: colors.onPrimary }]}>
            {t('common.tryAgain')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function EmptyView({
  title,
  subtitle,
  icon = 'file-tray-outline',
}: {
  title: string;
  subtitle?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.center}>
      <View style={styles.stateIcon}>
        <Ionicons name={icon} size={30} color={colors.muted} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.muted}>{subtitle}</Text> : null}
    </View>
  );
}

export function Card({
  children,
  onPress,
}: {
  children: ReactNode;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      style={({ pressed }) => [
        styles.card,
        pressed && onPress ? { backgroundColor: colors.surfaceAlt } : null,
      ]}
    >
      {children}
    </Pressable>
  );
}

export function ListItem({
  title,
  subtitle,
  right,
  onPress,
  icon,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  icon?: ReactNode;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Card onPress={onPress}>
      <View style={styles.listRow}>
        {icon ? <View style={styles.listIcon}>{icon}</View> : null}
        <View style={styles.listText}>
          <Text style={styles.listTitle}>{title}</Text>
          {subtitle ? (
            <Text style={styles.listSubtitle} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
        {onPress ? (
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.placeholder}
          />
        ) : null}
      </View>
    </Card>
  );
}

const STATUS_COLORS: Record<string, { bg: string; fg: string }> = {
  OPEN: { bg: 'rgba(37,99,235,0.15)', fg: '#2563EB' },
  IN_PROGRESS: { bg: 'rgba(217,119,6,0.15)', fg: '#D97706' },
  RESOLVED: { bg: 'rgba(22,163,74,0.15)', fg: '#16A34A' },
  CLOSED: { bg: 'rgba(100,116,139,0.15)', fg: '#64748B' },
  CANCELLED: { bg: 'rgba(220,38,38,0.15)', fg: '#DC2626' },
};

const STATUS_COLORS_DARK: Record<string, { bg: string; fg: string }> = {
  OPEN: { bg: 'rgba(96,165,250,0.16)', fg: '#93C5FD' },
  IN_PROGRESS: { bg: 'rgba(251,191,36,0.16)', fg: '#FCD34D' },
  RESOLVED: { bg: 'rgba(74,222,128,0.16)', fg: '#86EFAC' },
  CLOSED: { bg: 'rgba(148,163,184,0.16)', fg: '#CBD5E1' },
  CANCELLED: { bg: 'rgba(248,113,113,0.16)', fg: '#FCA5A5' },
};

const STATUS_I18N_KEYS: Record<string, string> = {
  OPEN: 'status.OPEN',
  IN_PROGRESS: 'status.IN_PROGRESS',
  RESOLVED: 'status.RESOLVED',
  CLOSED: 'status.CLOSED',
  CANCELLED: 'status.CANCELLED',
};

export function StatusBadge({ status }: { status: string }) {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  const table = isDark ? STATUS_COLORS_DARK : STATUS_COLORS;
  const colors = table[status] ?? { bg: 'rgba(100,116,139,0.15)', fg: '#64748B' };
  const label = STATUS_I18N_KEYS[status]
    ? t(STATUS_I18N_KEYS[status])
    : status.replace(/_/g, ' ');
  return (
    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
      <Text style={[styles.badgeText, { color: colors.fg }]}>{label}</Text>
    </View>
  );
}

export function Tag({
  label,
  icon,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.tag, { backgroundColor: colors.primarySoft }]}>
      {icon ? (
        <Ionicons name={icon} size={11} color={colors.primary} />
      ) : null}
      <Text style={[styles.tagText, { color: colors.primary }]}>{label}</Text>
    </View>
  );
}

export function SearchInput(props: TextInputProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.searchWrap}>
      <Ionicons
        name="search"
        size={17}
        color={colors.muted}
        style={styles.searchIcon}
      />
      <TextInput
        placeholderTextColor={colors.placeholder}
        style={styles.search}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        {...props}
      />
    </View>
  );
}

const DATE_LOCALES: Record<LanguageCode, string> = {
  en: 'en-US',
  am: 'am-ET',
};

export function formatDate(iso: string, lang?: LanguageCode): string {
  try {
    return new Date(iso).toLocaleDateString(
      lang ? DATE_LOCALES[lang] : undefined,
      {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      },
    );
  } catch {
    return iso;
  }
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: c.background },
    flex: { flex: 1 },
    scrollContent: { padding: 16, paddingBottom: 32, gap: 12 },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      gap: 8,
    },
    stateIcon: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: c.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    muted: { color: c.muted, fontSize: 14, textAlign: 'center' },
    errorTitle: { fontSize: 17, fontWeight: '800', color: c.text },
    retry: {
      marginTop: 8,
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: RADIUS.md,
    },
    retryText: { fontWeight: '700' },
    emptyTitle: { fontSize: 17, fontWeight: '800', color: c.text },
    card: {
      backgroundColor: c.surface,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: c.border,
      padding: 16,
    },
    listRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    listIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: c.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    listText: { flex: 1 },
    listTitle: { fontSize: 16, fontWeight: '700', color: c.text },
    listSubtitle: {
      fontSize: 13,
      color: c.muted,
      marginTop: 2,
      lineHeight: 18,
    },
    badge: {
      borderRadius: RADIUS.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
      alignSelf: 'flex-start',
    },
    badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
    tag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    tagText: { fontSize: 11, fontWeight: '700' },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: RADIUS.md,
    },
    searchIcon: { marginLeft: 12 },
    search: {
      flex: 1,
      paddingHorizontal: 10,
      paddingVertical: 12,
      fontSize: 16,
      color: c.text,
    },
  });
