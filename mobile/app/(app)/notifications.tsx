import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EmptyView,
  Screen,
} from '../../src/components/Screen';
import { useTheme, useThemedStyles, type ThemeColors } from '../../src/lib/theme';
import { useI18n } from '../../src/lib/i18n';

/**
 * Notification center.
 *
 * The AutoLink backend does not expose a notifications API yet, so this
 * screen intentionally shows an honest empty state instead of fabricated
 * alerts. When the backend adds support, wire it up here.
 */
export default function NotificationsScreen() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  return (
    <>
      <Stack.Screen options={{ title: t('notifications.title'), headerShown: false }} />
      <Screen>
        <View style={styles.header}>
          <Text style={styles.title}>{t('notifications.title')}</Text>
          <Text style={styles.subtitle}>
            {t('notifications.subtitle')}
          </Text>
        </View>
        <View style={styles.card}>
          <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="notifications-outline" size={26} color={colors.primary} />
          </View>
          <Text style={styles.cardTitle}>{t('notifications.caughtUp')}</Text>
          <Text style={styles.cardBody}>
            {t('notifications.caughtUpBody')}
          </Text>
        </View>
        <EmptyView
          title={t('notifications.noNotifications')}
          subtitle={t('notifications.nothingToShow')}
          icon="notifications-off-outline"
        />
      </Screen>
    </>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    header: { marginBottom: 8 },
    title: { fontSize: 26, fontWeight: '800', color: c.text },
    subtitle: { fontSize: 14, color: c.muted, marginTop: 4, lineHeight: 20 },
    card: {
      backgroundColor: c.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: c.border,
      padding: 20,
      alignItems: 'center',
      gap: 8,
    },
    iconWrap: {
      width: 56,
      height: 56,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    cardTitle: { fontSize: 17, fontWeight: '800', color: c.text },
    cardBody: {
      fontSize: 14,
      color: c.muted,
      textAlign: 'center',
      lineHeight: 21,
    },
  });
