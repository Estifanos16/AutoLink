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
import { LanguageProvider, useI18n } from '../src/lib/i18n';
import { ThemeProvider, useTheme } from '../src/lib/theme';
import { Button } from '../src/components/ui';

function LoadingScreen() {
  const { colors } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.primary} />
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
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      <Text style={[styles.errorTitle, { color: colors.text }]}>
        {t('session.cantReach')}
      </Text>
      <Text style={[styles.errorBody, { color: colors.muted }]}>
        {t('session.cantReachBody')}
      </Text>
      <View style={styles.retryButton}>
        <Button title={t('session.retry')} onPress={onRetry} />
      </View>
      <Pressable onPress={onSignOut} hitSlop={8}>
        <Text style={[styles.signOut, { color: colors.primary }]}>
          {t('session.signOutInstead')}
        </Text>
      </Pressable>
    </View>
  );
}

function NavigationGuard() {
  const { status, retrySession, logout } = useAuth();
  const { colors } = useTheme();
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
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}

function ThemedStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <ThemedStatusBar />
        <AuthProvider>
          <LanguageProvider>
            <NavigationGuard />
          </LanguageProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorBody: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  retryButton: { alignSelf: 'stretch', marginBottom: 8 },
  signOut: {
    fontSize: 14,
    fontWeight: '600',
    padding: 8,
  },
});
