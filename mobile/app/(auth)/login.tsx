import { Link, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button, FormError, Input } from '../../src/components/ui';
import { useTheme, useThemedStyles, type ThemeColors } from '../../src/lib/theme';
import { AuthScaffold } from '../../src/features/auth/AuthScaffold';
import { useAuth } from '../../src/lib/auth';
import { validateLogin, type FieldErrors } from '../../src/lib/validation';

export default function LoginScreen() {
  const { login } = useAuth();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    const fieldErrors = validateLogin({ identifier, password });
    setErrors(fieldErrors);
    setFormError(null);
    if (Object.keys(fieldErrors).length > 0) return;

    setLoading(true);
    try {
      await login(identifier.trim(), password);
      router.replace('/(app)');
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Login failed. Try again.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthScaffold
      title="Welcome back"
      subtitle="Sign in with your email or phone number"
    >
      <FormError message={formError} />
      <Input
        label="Email or phone"
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        autoComplete="username"
        keyboardType="email-address"
        textContentType="username"
        error={errors.identifier}
      />
      <Input
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        error={errors.password}
      />
      <Button title="Sign in" onPress={handleSubmit} loading={loading} />
      <Link href="/(auth)/register" style={styles.link}>
        <Text style={styles.linkText}>
          Don&apos;t have an account?{' '}
          <Text style={[styles.linkBold, { color: colors.primary }]}>Register</Text>
        </Text>
      </Link>
    </AuthScaffold>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    link: { marginTop: 16, alignSelf: 'center' },
    linkText: { color: c.muted, fontSize: 14 },
    linkBold: { fontWeight: '700' },
  });
