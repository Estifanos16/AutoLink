import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../lib/theme';
import { useI18n } from '../../lib/i18n';
import { RADIUS } from '../../components/ui';

interface AuthScaffoldProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthScaffold({ title, subtitle, children }: AuthScaffoldProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.hero}>
            <View
              style={[
                styles.logoBadge,
                { backgroundColor: colors.primary },
              ]}
            >
              <Ionicons name="car-sport" size={34} color={colors.onPrimary} />
            </View>
            <Text style={styles.brand}>
              Auto<Text style={{ color: colors.primary }}>Link</Text>
            </Text>
            <Text style={styles.tagline}>{t('auth.tagline')}</Text>
            <View style={styles.heroCar}>
              <Ionicons
                name="speedometer-outline"
                size={22}
                color={colors.primary}
              />
              <Text style={styles.heroCarText}>
                {t('auth.heroTagline')}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>{subtitle}</Text>
            {children}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    flex: { flex: 1 },
    scroll: {
      flexGrow: 1,
      justifyContent: 'center',
      padding: 20,
      paddingTop: 40,
      paddingBottom: 32,
    },
    hero: { alignItems: 'center', marginBottom: 28 },
    logoBadge: {
      width: 72,
      height: 72,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 14,
    },
    brand: {
      fontSize: 32,
      fontWeight: '800',
      color: c.text,
      letterSpacing: 0.3,
    },
    tagline: {
      fontSize: 13,
      color: c.muted,
      marginTop: 4,
    },
    heroCar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 16,
      backgroundColor: c.primarySoft,
      borderRadius: RADIUS.pill,
      paddingHorizontal: 14,
      paddingVertical: 7,
    },
    heroCarText: {
      fontSize: 12,
      fontWeight: '700',
      color: c.primary,
    },
    card: {
      borderRadius: RADIUS.lg,
      padding: 24,
      borderWidth: 1,
    },
    title: {
      fontSize: 22,
      fontWeight: '800',
      color: c.text,
      marginBottom: 4,
    },
    subtitle: {
      fontSize: 14,
      color: c.muted,
      marginBottom: 20,
      lineHeight: 20,
    },
  });
