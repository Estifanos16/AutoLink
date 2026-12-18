import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../src/lib/auth';
import { Button, COLORS } from '../src/components/ui';

function LoadingScreen() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );
}

function SessionErrorScreen({
  onRetry,
  onSignOut,
}: {
  onRetry: () => void;
  onSignOut: () => void;
}) {
  return (
    <View style={styles.center}>
      <Text style={styles.errorTitle}>Can&apos;t reach AutoLink</Text>
      <Text style={styles.errorBody}>
        Check your internet connection and try again. Your session is saved on
        this device.
      </Text>
      <View style={styles.retryButton}>
        <Button title="Retry" onPress={onRetry} />
      </View>
      <Pressable onPress={onSignOut} hitSlop={8}>
        <Text style={styles.signOut}>Sign out instead</Text>
      </Pressable>
    </View>
  );
}

function NavigationGuard() {
  const { status, retrySession, logout } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (status !== 'authenticated' && status !== 'unauthenticated') return;

    const inAuthGroup = segments[0] === '(auth)';
    const inAppGroup = segments[0] === '(app)';

    if (status === 'unauthenticated' && inAppGroup) {
      router.replace('/(auth)/login');
    } else if (status === 'authenticated' && inAuthGroup) {
      router.replace('/(app)');
    }
  }, [status, segments, router]);

  if (status === 'loading') {
    return <LoadingScreen />;
  }

  if (status === 'error') {
    return (
      <SessionErrorScreen
        onRetry={retrySession}
        onSignOut={() => void logout()}
      />
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#fff' },
      }}
    />
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <NavigationGuard />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    padding: 24,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorBody: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  retryButton: { alignSelf: 'stretch', marginBottom: 8 },
  signOut: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '600',
    padding: 8,
  },
});
