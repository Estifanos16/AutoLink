import { router, Stack } from 'expo-router';
import { useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EmptyView,
  ErrorView,
  ListItem,
  LoadingView,
  Screen,
} from '../../../src/components/Screen';
import {
  Button,
  FormError,
  FormNotice,
} from '../../../src/components/ui';
import { VehiclePicker } from '../../../src/components/VehiclePicker';
import { listBrands } from '../../../src/features/vehicles/api';
import { useAuth } from '../../../src/lib/auth';
import { useI18n } from '../../../src/lib/i18n';
import { useFetch } from '../../../src/lib/useFetch';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';
import type {
  Paginated,
  VehicleBrand,
  VehicleModel,
  VehicleSummary,
} from '../../../src/lib/types';

const PAGE_SIZE = 50;

interface ExtraState {
  items: VehicleBrand[];
  page: number;
  totalPages: number;
}

export default function GarageScreen() {
  const { user, updateProfile } = useAuth();
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  const { state, reload } = useFetch<Paginated<VehicleBrand>>(
    () => listBrands(1, PAGE_SIZE),
    [],
  );
  const [extra, setExtra] = useState<ExtraState>({
    items: [],
    page: 1,
    totalPages: 1,
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const vehicle = user?.vehicle ?? null;

  const first = state.status === 'success' ? state.data : null;
  const brands = [...(first?.data ?? []), ...extra.items];
  const currentPage = extra.items.length
    ? extra.page
    : (first?.pagination.page ?? 1);
  const currentTotal = extra.items.length
    ? extra.totalPages
    : (first?.pagination.totalPages ?? 1);

  async function loadMore() {
    if (loadingMore || currentPage >= currentTotal) return;
    setLoadingMore(true);
    try {
      const next = await listBrands(currentPage + 1, PAGE_SIZE);
      setExtra({
        items: [...extra.items, ...next.data],
        page: next.pagination.page,
        totalPages: next.pagination.totalPages,
      });
    } catch {
      // scrolling again retries
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSelect(model: VehicleModel) {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await updateProfile({ vehicleModelId: model.id });
      setNotice(t('garage.vehicleUpdated'));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t('garage.vehicleUpdateFailed'),
      );
    } finally {
      setSaving(false);
    }
  }

  const header = (
    <GarageHeader
      vehicle={vehicle}
      saving={saving}
      notice={notice}
      error={error}
      onAddVehicle={() => setPickerVisible(true)}
      onAllModels={() => router.push('/vehicles/models')}
    />
  );

  const picker = (
    <VehiclePicker
      visible={pickerVisible}
      title={t('picker.changeVehicle')}
      confirmLabel={t('picker.saveVehicle')}
      onSelect={(model) => void handleSelect(model)}
      onClose={() => setPickerVisible(false)}
    />
  );

  if (state.status !== 'success' || brands.length === 0) {
    return (
      <Screen>
        <Stack.Screen options={{ headerShown: false }} />
        {header}
        {state.status === 'loading' ? (
          <LoadingView label={t('garage.loadingCatalog')} />
        ) : null}
        {state.status === 'error' ? (
          <ErrorView message={state.message} onRetry={reload} />
        ) : null}
        {state.status === 'success' && brands.length === 0 ? (
          <EmptyView
            title={t('garage.catalogEmpty')}
            subtitle={t('garage.catalogEmptySub')}
            icon="car-outline"
          />
        ) : null}
        {picker}
      </Screen>
    );
  }

  return (
    <Screen scroll={false}>
      <Stack.Screen options={{ headerShown: false }} />
      <FlatList
        data={brands}
        keyExtractor={(b) => b.id}
        contentContainerStyle={styles.list}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={header}
        ListFooterComponent={
          loadingMore ? <LoadingView label={t('garage.loadingMore')} /> : <View style={{ height: 8 }} />
        }
        renderItem={({ item }) => {
          const isYours = vehicle?.brand.id === item.id;
          return (
            <ListItem
              title={item.name}
              subtitle={isYours ? t('garage.includesYourVehicle') : t('garage.viewModels')}
              icon={
                <Ionicons
                  name="car-sport"
                  size={20}
                  color={colors.primary}
                />
              }
              right={
                isYours ? (
                  <View
                    style={[
                      styles.prefBadge,
                      { backgroundColor: colors.accentSoft },
                    ]}
                  >
                    <Text
                      style={[styles.prefBadgeText, { color: colors.accent }]}
                    >
                      {t('common.yours')}
                    </Text>
                  </View>
                ) : undefined
              }
              onPress={() => router.push(`/vehicles/brand/${item.id}`)}
            />
          );
        }}
      />
      {picker}
    </Screen>
  );
}

function GarageHeader({
  vehicle,
  saving,
  notice,
  error,
  onAddVehicle,
  onAllModels,
}: {
  vehicle: VehicleSummary | null;
  saving: boolean;
  notice: string | null;
  error: string | null;
  onAddVehicle: () => void;
  onAllModels: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{t('garage.title')}</Text>
      <Text style={styles.subtitle}>
        {t('garage.subtitle')}
      </Text>

      {vehicle ? (
        <Pressable
          style={[styles.vehicleCard, { borderColor: colors.border }]}
          onPress={() => router.push(`/vehicles/model/${vehicle.id}`)}
          accessibilityRole="button"
        >
          <View
            style={[
              styles.vehicleArt,
              { backgroundColor: colors.primarySoft },
            ]}
          >
            <Ionicons name="car-sport" size={54} color={colors.primary} />
          </View>
          <View style={styles.vehicleInfo}>
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.primaryDot,
                  { backgroundColor: colors.primary },
                ]}
              />
              <Text style={styles.primaryText}>{t('garage.primary')}</Text>
            </View>
            <Text style={styles.vehicleName} numberOfLines={2}>
              {vehicle.brand.name} {vehicle.name}
            </Text>
            <Text style={styles.vehicleMeta}>{t('garage.tapForDetails')}</Text>
            <View style={styles.vehicleLinks}>
              <QuickLink
                icon="cog-outline"
                label={t('garage.details')}
                onPress={() => router.push(`/vehicles/model/${vehicle.id}`)}
              />
              <QuickLink
                icon="construct-outline"
                label={t('garage.assistance')}
                onPress={() => router.push('/assistance/new')}
              />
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
            { borderColor: colors.border, backgroundColor: colors.surface },
          ]}
        >
          <View
            style={[
              styles.vehicleArt,
              { backgroundColor: colors.surfaceAlt },
            ]}
          >
            <Ionicons name="car-outline" size={44} color={colors.muted} />
          </View>
          <View style={styles.vehicleInfo}>
            <Text style={styles.vehicleName}>{t('garage.noVehicleSelected')}</Text>
            <Text style={styles.vehicleMeta}>
              {t('garage.addCarHint')}
            </Text>
          </View>
        </View>
      )}

      <View style={styles.actionsRow}>
        <View style={styles.actionFlex}>
          <Button
            title={vehicle ? t('garage.changeVehicle') : t('garage.addVehicle')}
            onPress={onAddVehicle}
            loading={saving}
          />
        </View>
        <Pressable
          style={[
            styles.catalogBtn,
            { borderColor: colors.border, backgroundColor: colors.surface },
          ]}
          onPress={onAllModels}
          accessibilityRole="button"
        >
          <Ionicons name="search" size={18} color={colors.primary} />
          <Text style={[styles.catalogBtnText, { color: colors.primary }]}>
            {t('garage.allModels')}
          </Text>
        </Pressable>
      </View>

      <FormError message={error} />
      <FormNotice message={notice} />

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{t('garage.browseCatalog')}</Text>
        <Text style={styles.sectionMeta}>{t('garage.brandsModels')}</Text>
      </View>
    </View>
  );
}

function QuickLink({
  icon,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      style={[
        styles.quickLink,
        {
          borderColor: colors.border,
          backgroundColor: colors.surfaceAlt,
        },
      ]}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Ionicons name={icon} size={16} color={colors.primary} />
      <Text style={styles.quickLinkText}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    list: { padding: 16, gap: 10, paddingBottom: 40 },
    pagePad: { padding: 16 },
    header: { gap: 4, marginBottom: 6 },
    title: { fontSize: 26, fontWeight: '800', color: c.text },
    subtitle: { fontSize: 14, color: c.muted, marginBottom: 10 },
    vehicleCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.surface,
      borderRadius: 20,
      borderWidth: 1,
      padding: 14,
      gap: 14,
      marginBottom: 12,
    },
    vehicleArt: {
      width: 84,
      height: 84,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    vehicleInfo: { flex: 1 },
    badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    primaryDot: { width: 8, height: 8, borderRadius: 4 },
    primaryText: {
      fontSize: 11,
      fontWeight: '800',
      color: c.primary,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    vehicleName: {
      fontSize: 17,
      fontWeight: '800',
      color: c.text,
      marginTop: 4,
    },
    vehicleMeta: { fontSize: 12, color: c.muted, marginTop: 4 },
    vehicleLinks: { flexDirection: 'row', gap: 8, marginTop: 10 },
    quickLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    quickLinkText: { fontSize: 12, fontWeight: '700', color: c.text },
    actionsRow: { flexDirection: 'row', gap: 10, marginBottom: 4 },
    actionFlex: { flex: 1 },
    catalogBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderRadius: 14,
      paddingHorizontal: 14,
      minHeight: 48,
      justifyContent: 'center',
    },
    catalogBtnText: { fontSize: 14, fontWeight: '700' },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      marginTop: 8,
      marginBottom: 4,
    },
    sectionTitle: { fontSize: 17, fontWeight: '800', color: c.text },
    sectionMeta: { fontSize: 12, color: c.muted },
    prefBadge: {
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    prefBadgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
    loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  });
