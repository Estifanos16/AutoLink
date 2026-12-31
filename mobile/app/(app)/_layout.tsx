import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useI18n } from '../../src/lib/i18n';
import { useTheme } from '../../src/lib/theme';

const ICONS: Record<string, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  index: { active: 'home', inactive: 'home-outline' },
  vehicles: { active: 'car-sport', inactive: 'car-sport-outline' },
  systems: { active: 'cog', inactive: 'cog-outline' },
  guides: { active: 'book', inactive: 'book-outline' },
  profile: { active: 'person', inactive: 'person-outline' },
};

export default function AppLayout() {
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <Tabs
      screenOptions={({ route }) => {
        const icons = ICONS[route.name] ?? ICONS.index;
        return {
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.placeholder,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            height: 64,
            paddingTop: 6,
            paddingBottom: 10,
          },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? icons.active : icons.inactive}
              size={size}
              color={color as string}
            />
          ),
        };
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="vehicles" options={{ title: t('tabs.garage') }} />
      <Tabs.Screen name="systems" options={{ title: t('tabs.systems') }} />
      <Tabs.Screen name="guides" options={{ title: t('tabs.guides') }} />
      <Tabs.Screen name="assistance" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile') }} />
    </Tabs>
  );
}
