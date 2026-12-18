import { Stack } from 'expo-router';
import { COLORS } from '../../../src/components/ui';

export default function AssistanceLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: '#fff' },
        headerTitleStyle: { fontWeight: '800', color: COLORS.text },
        headerShadowVisible: false,
        headerTintColor: COLORS.primary,
      }}
    />
  );
}
