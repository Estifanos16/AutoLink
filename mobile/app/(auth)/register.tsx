import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, FormError, Input } from '../../src/components/ui';
import { VehiclePicker } from '../../src/components/VehiclePicker';
import { AuthScaffold } from '../../src/features/auth/AuthScaffold';
import { useAuth } from '../../src/lib/auth';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../src/lib/theme';
import type { VehicleModel } from '../../src/lib/types';
import { validateRegister, type FieldErrors } from '../../src/lib/validation';

export default function RegisterScreen() {
  const { register } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [vehicle, setVehicle] = useState<VehicleModel | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    const values = {
      name,
      email,
      phone,
      password,
      confirmPassword,
      vehicleModelId: vehicle?.id ?? '',
    };
    const fieldErrors = validateRegister(values);
    setErrors(fieldErrors);
    setFormError(null);
    if (Object.keys(fieldErrors).length > 0) return;

    setLoading(true);
    try {
      await register({
        name: name.trim(),
        password,
        vehicleModelId: vehicle!.id,
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(phone.trim() ? { phone: phone.trim().replace(/[\s\-()]/g, '') } : {}),
      });
      router.replace('/(app)');
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Registration failed. Try again.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScaffold
      title="Create account"
      subtitle="Register as a driver and tell us about your vehicle"
    >
      <FormError message={formError} />
      <Input
        label="Full name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        error={errors.name}
      />
      <Input
        label="Email (optional if phone provided)"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        error={errors.email}
      />
      <Input
        label="Phone (optional if email provided)"
        value={phone}
        onChangeText={setPhone}
        autoComplete="tel"
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        error={errors.phone}
      />
      {errors.contact ? <FormError message={errors.contact} /> : null}
      <Input
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        error={errors.password}
      />
      <Input
        label="Confirm password"
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        error={errors.confirmPassword}
      />

      <Text style={styles.vehicleLabel}>Your vehicle</Text>
      <Pressable
        style={[styles.vehicleButton, errors.vehicle && styles.vehicleError]}
        onPress={() => setPickerVisible(true)}
        accessibilityRole="button"
      >
        <Ionicons
          name="car-sport"
          size={20}
          color={vehicle ? colors.primary : colors.muted}
        />
        <Text
          style={[styles.vehicleText, !vehicle && styles.vehiclePlaceholder]}
          numberOfLines={1}
        >
          {vehicle
            ? `${vehicle.brand.name} ${vehicle.name}`
            : 'Select brand & model'}
        </Text>
        {vehicle ? (
          <Pressable
            onPress={() => setVehicle(null)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear vehicle selection"
          >
            <Ionicons name="close-circle" size={20} color={colors.muted} />
          </Pressable>
        ) : (
          <Ionicons name="chevron-forward" size={18} color={colors.placeholder} />
        )}
      </Pressable>
      {errors.vehicle ? (
        <Text style={styles.vehicleErrorText}>{errors.vehicle}</Text>
      ) : null}

      <View style={{ height: 8 }} />
      <Button title="Create account" onPress={handleSubmit} loading={loading} />
      <Link href="/(auth)/login" style={styles.link}>
        <Text style={styles.linkText}>
          Already have an account? <Text style={styles.linkBold}>Sign in</Text>
        </Text>
      </Link>

      <VehiclePicker
        visible={pickerVisible}
        onSelect={(model) => setVehicle(model)}
        onClose={() => setPickerVisible(false)}
      />
    </AuthScaffold>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
  vehicleLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: c.text,
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  vehicleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: c.surface,
    marginBottom: 4,
  },
  vehicleError: { borderColor: c.danger },
  vehicleText: { flex: 1, fontSize: 16, fontWeight: '600', color: c.text },
  vehiclePlaceholder: { color: c.muted, fontWeight: '500' },
  vehicleErrorText: {
    color: c.danger,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 10,
    fontWeight: '500',
  },
  link: { marginTop: 16, alignSelf: 'center' },
  linkText: { color: c.muted, fontSize: 14 },
  linkBold: { color: c.primary, fontWeight: '700' },
});
