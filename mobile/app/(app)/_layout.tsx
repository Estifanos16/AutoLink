import { Ionicons } from '@expo/vector-icons';
import { router, Tabs } from 'expo-router';
import { Pressable } from 'react-native';
import { COLORS } from '../../src/components/ui';

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  index: 'home',
  vehicles: 'car-sport',
  systems: 'cog',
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
        tabBarInactiveTintColor: '#94a3b8',
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopColor: COLORS.border,
          height: 62,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarIcon: ({ color, size, focused }) => (
          <Ionicons
            name={
              focused
                ? (ICONS[route.name] ?? 'ellipse')
                : (({
                    index: 'home-outline',
                    vehicles: 'car-sport-outline',
                    systems: 'cog-outline',
                    guides: 'book-outline',
                    assistance: 'construct-outline',
                    profile: 'person-outline',
                  } as Record<string, keyof typeof Ionicons.glyphMap>)[
                    route.name
                  ] ?? 'ellipse')
            }
            size={size}
            color={color as string}
          />
        ),
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="vehicles" options={{ title: 'Vehicles' }} />
      <Tabs.Screen name="systems" options={{ title: 'Systems' }} />
      <Tabs.Screen name="guides" options={{ title: 'Guides' }} />
      <Tabs.Screen name="assistance" options={{ title: 'Assistance' }} />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          href: null,
          headerShown: true,
          headerStyle: { backgroundColor: '#fff' },
          headerTitleStyle: { fontWeight: '800', color: COLORS.text },
          headerShadowVisible: false,
          headerLeft: () => (
            <Pressable
              onPress={() => router.back()}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={{ marginLeft: 8 }}
            >
              <Ionicons name="chevron-back" size={26} color={COLORS.primary} />
            </Pressable>
          ),
        }}
      />
    </Tabs>
  );
}
