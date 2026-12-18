import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { COLORS } from '../../src/components/ui';

const ICONS: Record<
  string,
  keyof typeof Ionicons.glyphMap
> = {
  index: 'home',
  vehicles: 'car-sport',
  guides: 'book',
  assistance: 'construct',
  profile: 'person',
};

export default function AppLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: '#9ca3af',
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopColor: '#e5e7eb',
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarIcon: ({ color, size }) => (
          <Ionicons
            name={ICONS[route.name] ?? 'ellipse'}
            size={size}
            color={color as string}
          />
        ),
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="vehicles" options={{ title: 'Vehicles' }} />
      <Tabs.Screen name="guides" options={{ title: 'Guides' }} />
      <Tabs.Screen name="assistance" options={{ title: 'Assistance' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
