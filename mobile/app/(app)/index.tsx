import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EmptyView,
  ErrorView,
  LoadingView,
  Screen,
  formatDate,
} from '../../src/components/Screen';
import { Avatar, Button, SectionHeader } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import { useI18n } from '../../src/lib/i18n';
import {
  getRecent,
  recentHref,
  type RecentItem,
} from '../../src/lib/recentlyViewed';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../src/lib/theme';
import { useFetch } from '../../src/lib/useFetch';
import { listGuides } from '../../src/features/guides/api';
import { listSystems } from '../../src/features/systems/api';
import type {
  Guide,
  Paginated,
  VehicleSystem,
} from '../../src/lib/types';

const QUICK_ACTIONS = [
  {
    titleKey: 'home.vehicleSystems',
    subtitleKey: 'home.systemsSubtitle',
    href: '/systems',
    icon: 'cog' as const,
  },
  {
    titleKey: 'home.guides',
    subtitleKey: 'home.guidesSubtitle',
    href: '/guides',
    icon: 'book' as const,
  },
  {
    titleKey: 'home.getAssistance',
    subtitleKey: 'home.assistanceSubtitle',
    href: '/assistance',
    icon: 'construct' as const,
  },
];

const SYSTEM_ICON = 'cog-outline' as const;

export default function HomeScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const { t, language } = useI18n();
  const styles = useThemedStyles(makeStyles);
  const firstName = user?.name?.split(' ')[0] ?? t('home.fallbackName');
  const vehicle = user?.vehicle ?? null;
  const userId = user?.id ?? null;

  const [recent, setRecent] = useState<RecentItem[]>([]);
  const reloadRecent = useCallback(() => {
    if (!userId) {
      setRecent([]);
      return;
    }
    void getRecent(userId).then(setRecent);
  }, [userId]);
  useFocusEffect(
    useCallback(() => {
      reloadRecent();
    }, [reloadRecent]),
  );
  const systemsState = useFetch<Paginated<VehicleSystem>>(
    () => listSystems({ pageSize: 8, lang: language }),
    [language],
  );
  const guidesState = useFetch<Paginated<Guide>>(
    () => listGuides({ pageSize: 6, lang: language }),
    [language],
  );

  const systems =
    systemsState.state.status === 'success' ? systemsState.state.data.data : [];
  const guides =
    guidesState.state.status === 'success' ? guidesState.state.data.data : [];

  return (
    <Screen>
      <View style={styles.topBar}>
        <View style={styles.topBarText}>
          <Text style={styles.brand}>
            Auto<Text style={{ color: colors.primary }}>Link</Text>
          </Text>
          <Text style={styles.greeting}>
            {greetingForHour(t)}, {firstName}
          </Text>
        </View>
        <View style={styles.topBarActions}>
          <Pressable
            onPress={() => router.push('/notifications')}
            accessibilityRole="button"
            accessibilityLabel={t('home.notifications')}
            hitSlop={8}
            style={styles.iconBtn}
          >
            <Ionicons
              name="notifications-outline"
              size={24}
              color={colors.text}
            />
          </Pressable>
          <Pressable
            onPress={() => router.push('/profile')}
            accessibilityRole="button"
            accessibilityLabel={t('home.openProfile')}
            hitSlop={8}
          >
            <Avatar name={user?.name ?? t('home.fallbackName')} size={42} />
          </Pressable>
        </View>
      </View>

      {/* My Vehicle */}
      <SectionHeader
        title={t('home.myVehicle')}
        action={
          <Pressable
            onPress={() => router.push('/vehicles')}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.linkAction}>{t('home.garage')}</Text>
          </Pressable>
        }
      />
      {vehicle ? (
        <Pressable
          style={[styles.vehicleCard, { borderColor: colors.border }]}
          onPress={() => router.push(`/vehicles/model/${vehicle.id}`)}
          accessibilityRole="button"
        >
          <View style={styles.vehicleArt}>
            <View
              style={[
                styles.vehicleArtGlow,
                { backgroundColor: colors.primarySoft },
              ]}
            />
            <Ionicons
              name="car-sport"
              size={64}
              color={colors.primary}
            />
          </View>
          <View style={styles.vehicleInfo}>
            <Text style={styles.vehicleKicker}>{t('home.yourRide')}</Text>
            <Text style={styles.vehicleName} numberOfLines={2}>
              {vehicle.brand.name} {vehicle.name}
            </Text>
            <View style={styles.vehicleMetaRow}>
              <View
                style={[
                  styles.primaryDot,
                  { backgroundColor: colors.primary },
                ]}
              />
              <Text style={styles.vehicleMeta}>{t('home.primaryVehicle')}</Text>
            </View>
          </View>
          <Ionicons
            name="chevron-forward"
            size={20}
            color={colors.placeholder}
          />
        </Pressable>
      ) : (
        <View
          style={[
            styles.vehicleCard,
            styles.vehicleEmpty,
            { borderColor: colors.border, backgroundColor: colors.surface },
          ]}
        >
          <View
            style={[
              styles.vehicleArt,
              { backgroundColor: colors.surfaceAlt },
            ]}
          >
            <Ionicons
              name="car-outline"
              size={48}
              color={colors.muted}
            />
          </View>
          <View style={styles.vehicleInfo}>
            <Text style={styles.vehicleName}>{t('home.noVehicleYet')}</Text>
            <Text style={styles.vehicleMeta}>
              {t('home.addVehicleHint')}
            </Text>
            <View style={{ marginTop: 10 }}>
              <Button
                title={t('home.addVehicle')}
                onPress={() => router.push('/vehicles')}
              />
            </View>
          </View>
        </View>
      )}

      {/* Quick actions */}
      <SectionHeader title={t('home.quickActions')} />
      <View style={styles.quickRow}>
        {QUICK_ACTIONS.map((a) => (
          <Pressable
            key={a.href}
            style={[styles.quickCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={() => router.push(a.href)}
            accessibilityRole="button"
          >
            <View
              style={[
                styles.quickIcon,
                { backgroundColor: colors.primarySoft },
              ]}
            >
              <Ionicons name={a.icon} size={22} color={colors.primary} />
            </View>
            <Text style={styles.quickTitle}>{t(a.titleKey)}</Text>
            <Text style={styles.quickSubtitle}>{t(a.subtitleKey)}</Text>
          </Pressable>
        ))}
      </View>

      {/* Explore systems */}
      <SectionHeader
        title={t('home.exploreVehicle')}
        action={
          <Pressable
            onPress={() => router.push('/systems')}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.linkAction}>{t('home.seeAll')}</Text>
          </Pressable>
        }
      />
      {systemsState.state.status === 'loading' ? (
        <LoadingView label={t('home.loadingSystems')} />
      ) : systemsState.state.status === 'error' ? (
        <ErrorView
          message={systemsState.state.message}
          onRetry={systemsState.reload}
        />
      ) : systems.length === 0 ? (
        <EmptyView
          title={t('home.noSystemsYet')}
          subtitle={t('home.noSystemsSub')}
          icon="cog-outline"
        />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.systemRail}
        >
          {systems.map((s) => (
            <Pressable
              key={s.id}
              style={[
                styles.systemCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => router.push(`/systems/${s.id}`)}
              accessibilityRole="button"
            >
              <View
                style={[
                  styles.systemIcon,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons name={SYSTEM_ICON} size={22} color={colors.primary} />
              </View>
              <Text style={styles.systemName} numberOfLines={2}>
                {s.name}
              </Text>
              <Text style={styles.systemCount}>
                {t('common.part', { count: s.componentCount })}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Recommended guides */}
      <SectionHeader
        title={t('home.recommendedGuides')}
        action={
          <Pressable
            onPress={() => router.push('/guides')}
            accessibilityRole="button"
            hitSlop={8}
          >
            <Text style={styles.linkAction}>{t('home.library')}</Text>
          </Pressable>
        }
      />
      {guidesState.state.status === 'loading' ? (
        <LoadingView label={t('home.loadingGuides')} />
      ) : guidesState.state.status === 'error' ? (
        <ErrorView
          message={guidesState.state.message}
          onRetry={guidesState.reload}
        />
      ) : guides.length === 0 ? (
        <EmptyView
          title={t('home.noGuidesYet')}
          subtitle={t('home.noGuidesSub')}
          icon="book-outline"
        />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.guideRail}
        >
          {guides.map((g) => (
            <Pressable
              key={g.id}
              style={[
                styles.guideCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => router.push(`/guides/${g.id}`)}
              accessibilityRole="button"
            >
              <View
                style={[
                  styles.guideThumb,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Ionicons
                  name="document-text"
                  size={26}
                  color={colors.primary}
                />
              </View>
              <Text style={styles.guideCategory}>{g.category}</Text>
              <Text style={styles.guideTitle} numberOfLines={2}>
                {g.title}
              </Text>
              {g.publishedAt ? (
                <Text style={styles.guideDate}>
                  {formatDate(g.publishedAt, language)}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Recent activity */}
      {recent.length > 0 ? (
        <>
          <SectionHeader title={t('home.recentActivity')} />
          <View
            style={[
              styles.recentCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            {recent.slice(0, 5).map((item, i) => (
              <Pressable
                key={`${item.kind}-${item.id}`}
                style={[
                  styles.recentRow,
                  i > 0 && {
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                  },
                ]}
                onPress={() => router.push(recentHref(item))}
                accessibilityRole="button"
              >
                <View
                  style={[
                    styles.recentIcon,
                    { backgroundColor: colors.primarySoft },
                  ]}
                >
                  <Ionicons
                    name={
                      item.kind === 'guide'
                        ? 'book-outline'
                        : 'cog-outline'
                    }
                    size={16}
                    color={colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.recentTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.recentMeta}>
                    {item.kind === 'guide' ? t('home.kindGuide') : t('home.kindSystem')}
                    {item.subtitle ? ` · ${item.subtitle}` : ''}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={colors.placeholder}
                />
              </Pressable>
            ))}
          </View>
        </>
      ) : null}
    </Screen>
  );
}

function greetingForHour(t: (path: string) => string): string {
  const h = new Date().getHours();
  if (h < 12) return t('home.greeting_morning');
  if (h < 18) return t('home.greeting_afternoon');
  return t('home.greeting_evening');
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 4,
      marginBottom: 8,
    },
    topBarText: { flex: 1 },
    topBarActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    iconBtn: { padding: 4 },
    brand: { fontSize: 26, fontWeight: '800', color: c.text, letterSpacing: 0.3 },
    greeting: {
      fontSize: 15,
      fontWeight: '600',
      color: c.muted,
      marginTop: 2,
    },
    linkAction: {
      fontSize: 13,
      fontWeight: '700',
      color: c.primary,
    },
    vehicleCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: 22,
      borderWidth: 1,
      padding: 14,
      gap: 14,
      marginBottom: 4,
    },
    vehicleEmpty: {},
    vehicleArt: {
      width: 96,
      height: 96,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    vehicleArtGlow: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: 18,
    },
    vehicleInfo: { flex: 1 },
    vehicleKicker: {
      fontSize: 11,
      fontWeight: '800',
      color: c.primary,
      textTransform: 'uppercase',
      letterSpacing: 0.8,
    },
    vehicleName: {
      fontSize: 18,
      fontWeight: '800',
      color: c.text,
      marginTop: 4,
    },
    vehicleMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 8,
    },
    primaryDot: { width: 8, height: 8, borderRadius: 4 },
    vehicleMeta: { fontSize: 12, fontWeight: '600', color: c.muted },
    quickRow: { flexDirection: 'row', gap: 10 },
    quickCard: {
      flex: 1,
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: 14,
      minHeight: 130,
    },
    quickIcon: {
      width: 40,
      height: 40,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 10,
    },
    quickTitle: { fontSize: 14, fontWeight: '800', color: c.text },
    quickSubtitle: {
      fontSize: 11,
      color: c.muted,
      marginTop: 3,
      lineHeight: 15,
    },
    systemRail: { gap: 10, paddingRight: 8 },
    systemCard: {
      width: 132,
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: 14,
      gap: 8,
    },
    systemIcon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },
    systemName: {
      fontSize: 14,
      fontWeight: '800',
      color: c.text,
      minHeight: 36,
    },
    systemCount: { fontSize: 11, fontWeight: '600', color: c.muted },
    guideRail: { gap: 10, paddingRight: 8 },
    guideCard: {
      width: 168,
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      padding: 12,
      gap: 6,
    },
    guideThumb: {
      height: 84,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    guideCategory: {
      fontSize: 10,
      fontWeight: '800',
      color: c.primary,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    guideTitle: { fontSize: 14, fontWeight: '700', color: c.text, minHeight: 36 },
    guideDate: { fontSize: 11, color: c.muted },
    recentCard: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 14,
      paddingVertical: 4,
    },
    recentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 12,
    },
    recentIcon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    recentTitle: { fontSize: 14, fontWeight: '700', color: c.text },
    recentMeta: { fontSize: 11, color: c.muted, marginTop: 1 },
  });
