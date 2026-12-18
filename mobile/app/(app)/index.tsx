import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, COLORS } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';

export default function HomeScreen() {
  const { user, logout } = useAuth();

  async function handleLogout() {
    await logout();
    router.replace('/(auth)/login');
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>AutoLink</Text>
      <Text style={styles.greeting}>Welcome back, {user?.name ?? 'Driver'}</Text>
      <Text style={styles.meta}>
        {user?.email ?? user?.phone ?? ''} · {user?.role ?? ''}
      </Text>
      <View style={styles.spacer} />
      <Button title="Log out" variant="secondary" onPress={handleLogout} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 24,
    justifyContent: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.primary,
    marginBottom: 8,
  },
  greeting: {
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
  },
  meta: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  spacer: { flex: 1 },
});
