import { Link, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button, FormError, Input } from '../../src/components/ui';
import { AuthScaffold } from '../../src/features/auth/AuthScaffold';
import { useAuth } from '../../src/lib/auth';
import { validateRegister, type FieldErrors } from '../../src/lib/validation';

export default function RegisterScreen() {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    const values = { name, email, phone, password };
    const fieldErrors = validateRegister(values);
    setErrors(fieldErrors);
    setFormError(null);
    if (Object.keys(fieldErrors).length > 0) return;

    setLoading(true);
    try {
      await register({
        name: name.trim(),
        password,
        ...(email.trim() ? { email: email.trim() } : {}),
        ...(phone.trim() ? { phone: phone.trim().replace(/[\s\-()]/g, '') } : {}),
      });
      router.replace('/(app)');
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Registration failed. Try again.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScaffold
      title="Create account"
      subtitle="Register as a driver to get started"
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
      <Button title="Create account" onPress={handleSubmit} loading={loading} />
      <Link href="/(auth)/login" style={styles.link}>
        <Text style={styles.linkText}>
          Already have an account? <Text style={styles.linkBold}>Sign in</Text>
        </Text>
      </Link>
    </AuthScaffold>
  );
}

const styles = StyleSheet.create({
  link: { marginTop: 16, alignSelf: 'center' },
  linkText: { color: '#6b7280', fontSize: 14 },
  linkBold: { color: '#2563eb', fontWeight: '600' },
});
