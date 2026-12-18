import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '../src/lib/auth';
import { COLORS } from '../src/components/ui';

export default function Index() {
  const { status } = useAuth();

  if (status === 'loading' || status === 'error') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <Redirect href={status === 'authenticated' ? '/(app)' : '/(auth)/login'} />
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
});
