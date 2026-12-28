import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Button,
  FormError,
  FormNotice,
  Input,
  RADIUS,
} from '../../src/components/ui';
import { Screen } from '../../src/components/Screen';
import { VehiclePicker } from '../../src/components/VehiclePicker';
import { useAuth } from '../../src/lib/auth';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
  type ThemePreference,
} from '../../src/lib/theme';
import type { VehicleModel } from '../../src/lib/types';
import {
  validateChangePassword,
  validateProfile,
  type FieldErrors,
} from '../../src/lib/validation';

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
  { value: 'system', label: 'System', icon: 'phone-portrait-outline' },
];

export default function ProfileScreen() {
  const { user, updateProfile, changePassword, logout } = useAuth();
  const { colors, preference, setPreference } = useTheme();
  const styles = useThemedStyles(makeStyles);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [vehiclePickerVisible, setVehiclePickerVisible] = useState(false);
  const [vehicleSaving, setVehicleSaving] = useState(false);

  const [pwOpen, setPwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwErrors, setPwErrors] = useState<FieldErrors>({});
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwNotice, setPwNotice] = useState<string | null>(null);
  const [pwSaving, setPwSaving] = useState(false);

  function startEdit() {
    setName(user?.name ?? '');
    setEmail(user?.email ?? '');
    setPhone(user?.phone ?? '');
    setErrors({});
    setFormError(null);
    setEditing(true);
  }

  async function handleSave() {
    const fieldErrors = validateProfile({ name, email, phone });
    setErrors(fieldErrors);
    setFormError(null);
    setNotice(null);
    if (Object.keys(fieldErrors).length > 0) return;

    setSaving(true);
    try {
      const payload: { name: string; email?: string; phone?: string } = {
        name: name.trim(),
      };
      const trimmedEmail = email.trim();
      const trimmedPhone = phone.trim().replace(/[\s\-()]/g, '');
      if (trimmedEmail) payload.email = trimmedEmail;
      if (trimmedPhone) payload.phone = trimmedPhone;

      await updateProfile(payload);
      setEditing(false);
      setNotice('Profile updated.');
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : 'Could not save profile. Try again.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleVehicleSelect(model: VehicleModel) {
    setVehicleSaving(true);
    setFormError(null);
    setNotice(null);
    try {
      await updateProfile({ vehicleModelId: model.id });
      setNotice('Vehicle updated.');
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : 'Could not update vehicle. Try again.',
      );
    } finally {
      setVehicleSaving(false);
    }
  }

  async function handlePasswordChange() {
    const fieldErrors = validateChangePassword({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    setPwErrors(fieldErrors);
    setPwError(null);
    setPwNotice(null);
    if (Object.keys(fieldErrors).length > 0) return;

    setPwSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setPwNotice('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (e) {
      setPwError(
        e instanceof Error ? e.message : 'Could not change password. Try again.',
      );
    } finally {
      setPwSaving(false);
    }
  }

  async function handleLogout() {
    await logout();
    router.replace('/(auth)/login');
  }

  const vehicle = user?.vehicle ?? null;

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.heading}>Profile</Text>
          <Text style={styles.subheading}>Manage your account & preferences</Text>
        </View>
        <View
          style={[
            styles.avatar,
            { backgroundColor: colors.primary },
          ]}
        >
          <Text style={[styles.avatarText, { color: colors.onPrimary }]}>
            {(user?.name ?? '?')
              .split(' ')
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() ?? '')
              .join('')}
          </Text>
        </View>
      </View>

      {/* Personal information */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={styles.cardTitle}>Personal information</Text>
        {editing ? (
          <>
            <FormError message={formError} />
            <FormNotice message={notice} />
            <Input
              label="Full name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              error={errors.name}
            />
            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              error={errors.email}
            />
            <Input
              label="Phone"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              error={errors.phone}
            />
            <View style={styles.buttonRow}>
              <View style={styles.buttonHalf}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setEditing(false)}
                  disabled={saving}
                />
              </View>
              <View style={styles.buttonHalf}>
                <Button title="Save" onPress={handleSave} loading={saving} />
              </View>
            </View>
          </>
        ) : (
          <>
            <FormNotice message={notice} />
            <ProfileRow label="Name" value={user?.name ?? '—'} />
            <ProfileRow label="Email" value={user?.email ?? '—'} />
            <ProfileRow label="Phone" value={user?.phone ?? '—'} />
            <ProfileRow label="Role" value={user?.role ?? '—'} />
            <View style={styles.actions}>
              <Button
                title="Edit profile"
                variant="secondary"
                onPress={startEdit}
              />
            </View>
          </>
        )}
      </View>

      {/* My activity */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={styles.cardTitle}>My activity</Text>
        <MenuRow
          icon="heart-outline"
          label="Favorite guides"
          hint="Saved on this device"
          onPress={() => router.push('/guides/favorites')}
        />
        <View style={[styles.menuRow, { borderBottomColor: colors.border }]}>
          <View
            style={[styles.menuIcon, { backgroundColor: colors.primarySoft }]}
          >
            <Ionicons name="time-outline" size={18} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuLabel}>Recently viewed</Text>
            <Text style={styles.menuHint}>
              Shown on the Home screen
            </Text>
          </View>
        </View>
      </View>

      {/* Settings */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={styles.cardTitle}>Appearance</Text>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((opt) => {
            const active = preference === opt.value;
            return (
              <Pressable
                key={opt.value}
                style={[
                  styles.themeOption,
                  {
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active
                      ? colors.primarySoft
                      : colors.surfaceAlt,
                  },
                ]}
                onPress={() => setPreference(opt.value)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Ionicons
                  name={opt.icon}
                  size={20}
                  color={active ? colors.primary : colors.muted}
                />
                <Text
                  style={[
                    styles.themeLabel,
                    { color: active ? colors.primary : colors.text },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Vehicle */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={styles.cardTitle}>Your vehicle</Text>
        <Pressable
          style={[
            styles.vehicleRow,
            { borderColor: colors.border, backgroundColor: colors.surfaceAlt },
          ]}
          onPress={() => setVehiclePickerVisible(true)}
          disabled={vehicleSaving}
          accessibilityRole="button"
        >
          <View
            style={[
              styles.vehicleIcon,
              { backgroundColor: colors.primarySoft },
            ]}
          >
            <Ionicons name="car-sport" size={22} color={colors.primary} />
          </View>
          <View style={styles.vehicleText}>
            <Text style={styles.vehicleLabel}>Selected vehicle</Text>
            <Text style={styles.vehicleName}>
              {vehicle
                ? `${vehicle.brand.name} ${vehicle.name}`
                : 'None selected'}
            </Text>
          </View>
          {vehicleSaving ? (
            <Text style={styles.vehicleSaving}>Saving…</Text>
          ) : (
            <Text style={[styles.vehicleChange, { color: colors.primary }]}>
              Change
            </Text>
          )}
        </Pressable>
        <FormError message={formError && !editing ? formError : null} />
      </View>

      {/* Account */}
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Pressable
          style={styles.sectionToggle}
          onPress={() => setPwOpen((v) => !v)}
          accessibilityRole="button"
        >
          <View style={styles.toggleText}>
            <Text style={styles.cardTitle}>Change password</Text>
            <Text style={styles.toggleHint}>
              Update your account password
            </Text>
          </View>
          <Ionicons
            name={pwOpen ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={colors.muted}
          />
        </Pressable>
        {pwOpen ? (
          <View style={styles.pwForm}>
            <FormError message={pwError} />
            <FormNotice message={pwNotice} />
            <Input
              label="Current password"
              value={currentPassword}
              onChangeText={setCurrentPassword}
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              error={pwErrors.currentPassword}
            />
            <Input
              label="New password"
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              error={pwErrors.newPassword}
            />
            <Input
              label="Confirm new password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              error={pwErrors.confirmPassword}
            />
            <Button
              title="Update password"
              onPress={handlePasswordChange}
              loading={pwSaving}
            />
          </View>
        ) : null}
      </View>

      <View
        style={[
          styles.card,
          styles.aboutCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={styles.aboutTitle}>AutoLink</Text>
        <Text style={styles.aboutBody}>
          Your vehicle companion — learn your car, maintain it, and get help
          when you need it. Version 1.0.0
        </Text>
      </View>

      <View style={styles.spacer} />
      <Button title="Log out" variant="danger" onPress={handleLogout} />

      <VehiclePicker
        visible={vehiclePickerVisible}
        title="Change vehicle"
        confirmLabel="Save vehicle"
        onSelect={(model) => void handleVehicleSelect(model)}
        onClose={() => setVehiclePickerVisible(false)}
      />
    </Screen>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function MenuRow({
  icon,
  label,
  hint,
  onPress,
  disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      style={[styles.menuRow, { borderBottomColor: colors.border }]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      <View
        style={[
          styles.menuIcon,
          { backgroundColor: colors.primarySoft },
        ]}
      >
        <Ionicons name={icon} size={18} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuLabel}>{label}</Text>
        {hint ? <Text style={styles.menuHint}>{hint}</Text> : null}
      </View>
      {!disabled ? (
        <Ionicons
          name="chevron-forward"
          size={18}
          color={colors.placeholder}
        />
      ) : null}
    </Pressable>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 16,
    },
    headerText: { flex: 1 },
    heading: { fontSize: 26, fontWeight: '800', color: c.text },
    subheading: { fontSize: 13, color: c.muted, marginTop: 2 },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { fontSize: 20, fontWeight: '800' },
    card: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: 18,
      marginBottom: 12,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: c.text,
      marginBottom: 8,
    },
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: 10,
      borderBottomWidth: 1,
      gap: 12,
    },
    rowLabel: { fontSize: 14, color: c.muted },
    rowValue: {
      fontSize: 14,
      fontWeight: '700',
      color: c.text,
      flexShrink: 1,
      textAlign: 'right',
    },
    actions: { marginTop: 16 },
    buttonRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
    buttonHalf: { flex: 1 },
    menuRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 11,
      borderBottomWidth: 1,
    },
    menuIcon: {
      width: 36,
      height: 36,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuLabel: { fontSize: 14, fontWeight: '700', color: c.text },
    menuHint: { fontSize: 12, color: c.muted, marginTop: 1 },
    themeRow: { flexDirection: 'row', gap: 8 },
    themeOption: {
      flex: 1,
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderRadius: 14,
      paddingVertical: 12,
    },
    themeLabel: { fontSize: 13, fontWeight: '700' },
    vehicleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 12,
      borderRadius: RADIUS.md,
      borderWidth: 1,
    },
    vehicleIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    vehicleText: { flex: 1 },
    vehicleLabel: {
      fontSize: 11,
      fontWeight: '800',
      color: c.muted,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    vehicleName: {
      fontSize: 15,
      fontWeight: '700',
      color: c.text,
      marginTop: 2,
    },
    vehicleChange: { fontSize: 13, fontWeight: '800' },
    vehicleSaving: { fontSize: 13, fontWeight: '700', color: c.muted },
    sectionToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    toggleText: { flex: 1 },
    toggleHint: { fontSize: 12, color: c.muted, marginTop: 2 },
    pwForm: { marginTop: 14 },
    aboutCard: { alignItems: 'center', paddingVertical: 20 },
    aboutTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: c.primary,
      letterSpacing: 0.3,
    },
    aboutBody: {
      fontSize: 13,
      color: c.muted,
      textAlign: 'center',
      marginTop: 6,
      lineHeight: 19,
    },
    spacer: { flex: 1 },
  });
