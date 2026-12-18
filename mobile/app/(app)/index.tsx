import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Card,
  COLORS,
  Screen,
} from '../../src/components/Screen';
import { Avatar, RADIUS, SectionHeader } from '../../src/components/ui';
import { useAuth } from '../../src/lib/auth';
import type { VehicleSummary } from '../../src/lib/types';

const ACTIONS = [
  {
    title: 'Vehicle catalog',
    subtitle: 'Browse brands & models',
    href: '/vehicles',
    icon: 'car-sport' as const,
  },
  {
    title: 'Guides',
    subtitle: 'Maintenance & troubleshooting',
    href: '/guides',
    icon: 'book' as const,
  },
  {
    title: 'Request assistance',
    subtitle: 'Get help on the road',
    href: '/assistance/new',
    icon: 'construct' as const,
  },
  {
    title: 'My requests',
    subtitle: 'Track assistance status',
    href: '/assistance',
    icon: 'clipboard' as const,
  },
];

export default function HomeScreen() {
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0] ?? 'Driver';
  const vehicle: VehicleSummary | null = user?.vehicle ?? null;

  return (
    <Screen>
      <View style={styles.topBar}>
        <View style={styles.topBarText}>
          <Text style={styles.brand}>AutoLink</Text>
          <Text style={styles.greeting}>Welcome back, {firstName}</Text>
        </View>
        <Pressable
          onPress={() => router.push('/profile')}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          hitSlop={8}
        >
          <Avatar name={user?.name ?? 'Driver'} size={44} />
        </Pressable>
      </View>

      <Card onPress={() => router.push('/profile')}>
        <View style={styles.vehicleRow}>
          <View style={styles.vehicleIcon}>
            <Ionicons name="car-sport" size={26} color={COLORS.primary} />
          </View>
          <View style={styles.vehicleText}>
            <Text style={styles.vehicleLabel}>
              {vehicle ? 'Your vehicle' : 'No vehicle selected'}
            </Text>
            <Text style={styles.vehicleName}>
              {vehicle
                ? `${vehicle.brand.name} ${vehicle.name}`
                : 'Add your vehicle in Profile'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#cbd5e1" />
        </View>
      </Card>

      <SectionHeader title="Quick actions" />
      <View style={styles.grid}>
        {ACTIONS.map((action) => (
          <Pressable
            key={action.href}
            style={styles.actionCard}
            onPress={() => router.push(action.href)}
            accessibilityRole="button"
          >
            <View style={styles.actionIcon}>
              <Ionicons name={action.icon} size={22} color={COLORS.primary} />
            </View>
            <Text style={styles.actionTitle}>{action.title}</Text>
            <Text style={styles.actionSubtitle}>{action.subtitle}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 4,
  },
  topBarText: { flex: 1 },
  brand: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 0.3,
  },
  greeting: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.muted,
    marginTop: 2,
  },
  vehicleRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  vehicleIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vehicleText: { flex: 1 },
  vehicleLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  vehicleName: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    minHeight: 120,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  actionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  actionSubtitle: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 3,
    lineHeight: 16,
  },
});
