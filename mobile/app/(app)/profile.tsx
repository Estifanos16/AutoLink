import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Button,
  COLORS,
  FormError,
  FormNotice,
  Input,
  RADIUS,
} from '../../src/components/ui';
import { Screen } from '../../src/components/Screen';
import { VehiclePicker } from '../../src/components/VehiclePicker';
import { useAuth } from '../../src/lib/auth';
import type { VehicleModel } from '../../src/lib/types';
import {
  validateChangePassword,
  validateProfile,
  type FieldErrors,
} from '../../src/lib/validation';

export default function ProfileScreen() {
  const { user, updateProfile, changePassword, logout } = useAuth();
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
          <Text style={styles.subheading}>Manage your account</Text>
        </View>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.name ?? '?')
              .split(' ')
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() ?? '')
              .join('')}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Account</Text>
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

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Your vehicle</Text>
        <Pressable
          style={styles.vehicleRow}
          onPress={() => setVehiclePickerVisible(true)}
          disabled={vehicleSaving}
          accessibilityRole="button"
        >
          <View style={styles.vehicleIcon}>
            <Ionicons name="car-sport" size={22} color={COLORS.primary} />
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
            <Text style={styles.vehicleChange}>Change</Text>
          )}
        </Pressable>
        <FormError message={formError && !editing ? formError : null} />
      </View>

      <View style={styles.card}>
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
            color={COLORS.muted}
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

      <View style={styles.spacer} />
      <Button title="Log out" variant="secondary" onPress={handleLogout} />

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
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerText: { flex: 1 },
  heading: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  subheading: { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 12,
  },
  rowLabel: { fontSize: 14, color: COLORS.muted },
  rowValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    flexShrink: 1,
    textAlign: 'right',
  },
  actions: { marginTop: 16 },
  buttonRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  buttonHalf: { flex: 1 },
  vehicleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#f8fafc',
  },
  vehicleIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleText: { flex: 1 },
  vehicleLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  vehicleName: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginTop: 2 },
  vehicleChange: { fontSize: 13, fontWeight: '800', color: COLORS.primary },
  vehicleSaving: { fontSize: 13, fontWeight: '700', color: COLORS.muted },
  sectionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toggleText: { flex: 1 },
  toggleHint: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  pwForm: { marginTop: 14 },
  spacer: { flex: 1 },
});
