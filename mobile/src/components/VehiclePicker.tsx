import { useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  EmptyView,
  ErrorView,
  LoadingView,
} from './Screen';
import { RADIUS } from './ui';
import { listBrands, listModels } from '../features/vehicles/api';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../lib/theme';
import { useI18n } from '../lib/i18n';
import type {
  VehicleBrand,
  VehicleModel,
} from '../lib/types';

interface VehiclePickerProps {
  visible: boolean;
  title?: string;
  confirmLabel?: string;
  onSelect: (model: VehicleModel) => void;
  onClose: () => void;
}

type Step = 'brand' | 'model';

/**
 * Two-step brand → model picker backed by the public vehicle catalog.
 * Selecting a different brand resets the model step.
 */
export function VehiclePicker({
  visible,
  title,
  confirmLabel,
  onSelect,
  onClose,
}: VehiclePickerProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const resolvedTitle = title ?? t('picker.selectVehicle');
  const resolvedConfirm = confirmLabel ?? t('picker.select');
  const styles = useThemedStyles(makeStyles);
  const [step, setStep] = useState<Step>('brand');
  const [brand, setBrand] = useState<VehicleBrand | null>(null);
  const [brands, setBrands] = useState<VehicleBrand[] | null>(null);
  const [models, setModels] = useState<VehicleModel[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!visible) return;
    // Deferred so state resets never run synchronously inside the effect.
    const timeout = setTimeout(() => {
      setStep('brand');
      setBrand(null);
      setModels(null);
      setError(null);
      setLoading(true);
      listBrands(1, 100)
        .then((res) => setBrands(res.data))
        .catch((e: unknown) =>
          setError(e instanceof Error ? e.message : t('picker.loadBrandsFailed')),
        )
        .finally(() => setLoading(false));
    }, 0);
    return () => clearTimeout(timeout);
  }, [visible, reloadKey, t]);

  useEffect(() => {
    if (step !== 'model' || !brand) return;
    const timeout = setTimeout(() => {
      setLoading(true);
      setError(null);
      setModels(null);
      listModels({ brandId: brand.id, pageSize: 100 })
        .then((res) => setModels(res.data))
        .catch((e: unknown) =>
          setError(e instanceof Error ? e.message : t('picker.loadModelsFailed')),
        )
        .finally(() => setLoading(false));
    }, 0);
    return () => clearTimeout(timeout);
  }, [step, brand, reloadKey, t]);

  function handleBrandPress(item: VehicleBrand) {
    setBrand(item);
    setStep('model');
  }

  function handleClose() {
    onClose();
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={handleClose} hitSlop={10} accessibilityRole="button">
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{resolvedTitle}</Text>
          <View style={styles.headerSpacer} />
        </View>

        {step === 'model' && brand ? (
          <Pressable
            style={styles.backRow}
            onPress={() => {
              setStep('brand');
              setModels(null);
            }}
            accessibilityRole="button"
          >
            <Ionicons name="chevron-back" size={18} color={colors.primary} />
            <Text style={styles.backText}>{brand.name}</Text>
          </Pressable>
        ) : null}

        {loading ? <LoadingView label={t('picker.loading')} /> : null}
        {error ? (
          <ErrorView message={error} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : null}

        {!loading && !error && step === 'brand' && brands ? (
          brands.length === 0 ? (
            <EmptyView
              title={t('picker.noBrands')}
              subtitle={t('picker.noBrandsSub')}
              icon="car-outline"
            />
          ) : (
            <FlatList
              data={brands}
              keyExtractor={(b) => b.id}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.row}
                  onPress={() => handleBrandPress(item)}
                  accessibilityRole="button"
                >
                  <View style={styles.rowIcon}>
                    <Ionicons name="car-sport" size={20} color={colors.primary} />
                  </View>
                  <Text style={styles.rowTitle}>{item.name}</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
                </Pressable>
              )}
            />
          )
        ) : null}

        {!loading && !error && step === 'model' && models ? (
          models.length === 0 ? (
            <EmptyView
              title={t('picker.noModels')}
              subtitle={t('picker.noModelsSub', {
                brand: brand?.name ?? t('picker.brandFallback'),
              })}
              icon="car-outline"
            />
          ) : (
            <FlatList
              data={models}
              keyExtractor={(m) => m.id}
              contentContainerStyle={styles.list}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.row}
                  onPress={() => {
                    onSelect(item);
                    handleClose();
                  }}
                  accessibilityRole="button"
                >
                  <View style={styles.rowIcon}>
                    <Ionicons name="car" size={20} color={colors.primary} />
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{item.name}</Text>
                    {item.description ? (
                      <Text style={styles.rowSubtitle} numberOfLines={2}>
                        {item.description}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              )}
            />
          )
        ) : null}

        {step === 'model' && models && models.length > 0 ? (
          <Text style={styles.footerHint}>
            {t('picker.tapToSelect', {
              action: resolvedConfirm.toLowerCase(),
            })}
          </Text>
        ) : null}
      </View>
    </Modal>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: c.text,
    },
    headerSpacer: { width: 24 },
    backRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 16,
      paddingVertical: 10,
      backgroundColor: c.surface,
    },
    backText: { fontSize: 14, fontWeight: '700', color: c.primary },
    list: { padding: 16, gap: 10 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.surface,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: c.border,
      padding: 14,
    },
    rowIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: c.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowText: { flex: 1 },
    rowTitle: { fontSize: 16, fontWeight: '700', color: c.text },
    rowSubtitle: { fontSize: 13, color: c.muted, marginTop: 2 },
    footerHint: {
      textAlign: 'center',
      fontSize: 12,
      color: c.muted,
      paddingBottom: 16,
    },
  });
