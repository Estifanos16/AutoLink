import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, FormError, Input } from '../../src/components/ui';
import { Card, Screen } from '../../src/components/Screen';
import { useAuth } from '../../src/lib/auth';
import { validateProfile, type FieldErrors } from '../../src/lib/validation';

export default function ProfileScreen() {
  const { user, updateProfile, logout } = useAuth();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  async function handleLogout() {
    await logout();
    router.replace('/(auth)/login');
  }

  return (
    <Screen>
      <Text style={styles.heading}>Profile</Text>

      <Card>
        {editing ? (
          <>
            <FormError message={formError} />
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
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
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
            <ProfileRow label="Name" value={user?.name ?? '—'} />
            <ProfileRow label="Email" value={user?.email ?? '—'} />
            <ProfileRow label="Phone" value={user?.phone ?? '—'} />
            <ProfileRow label="Role" value={user?.role ?? '—'} />
            <View style={styles.actions}>
              <Button title="Edit profile" variant="secondary" onPress={startEdit} />
            </View>
          </>
        )}
      </Card>

      <View style={styles.spacer} />
      <Button title="Log out" variant="secondary" onPress={handleLogout} />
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
  heading: { fontSize: 24, fontWeight: '800', color: '#111827' },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
    gap: 12,
  },
  rowLabel: { fontSize: 14, color: '#6b7280' },
  rowValue: { fontSize: 14, fontWeight: '600', color: '#111827', flexShrink: 1, textAlign: 'right' },
  actions: { marginTop: 16 },
  buttonRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  buttonHalf: { flex: 1 },
  spacer: { flex: 1 },
  notice: { color: '#15803d', fontSize: 14, fontWeight: '600', marginBottom: 8 },
});
