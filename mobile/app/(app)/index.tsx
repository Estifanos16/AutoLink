import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Card, COLORS, Screen } from '../../src/components/Screen';
import { useAuth } from '../../src/lib/auth';

const ACTIONS = [
  {
    title: 'Vehicle catalog',
    subtitle: 'Browse brands and models',
    href: '/vehicles',
  },
  {
    title: 'Maintenance & troubleshooting guides',
    subtitle: 'Practical car care articles',
    href: '/guides',
  },
  {
    title: 'Request assistance',
    subtitle: 'Get help with your vehicle',
    href: '/assistance/new',
  },
  {
    title: 'My assistance requests',
    subtitle: 'Track your request statuses',
    href: '/assistance',
  },
] as const;

export default function HomeScreen() {
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0] ?? 'Driver';

  return (
    <Screen>
      <Text style={styles.brand}>AutoLink</Text>
      <Text style={styles.greeting}>Welcome back, {firstName}</Text>
      <Text style={styles.subtitle}>
        Your vehicle companion — catalog, guides and roadside assistance.
      </Text>

      {ACTIONS.map((action) => (
        <Card key={action.href} onPress={() => router.push(action.href)}>
          <View style={styles.actionRow}>
            <View style={styles.actionText}>
              <Text style={styles.actionTitle}>{action.title}</Text>
              <Text style={styles.actionSubtitle}>{action.subtitle}</Text>
            </View>
            <Text style={styles.chevron}>›</Text>
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: {
    fontSize: 30,
    fontWeight: '800',
    color: COLORS.primary,
    marginTop: 8,
  },
  greeting: { fontSize: 20, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 14, color: '#6b7280', marginBottom: 8 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  actionText: { flex: 1 },
  actionTitle: { fontSize: 16, fontWeight: '600', color: '#111827' },
  actionSubtitle: { fontSize: 13, color: '#6b7280', marginTop: 2 },
  chevron: { fontSize: 22, color: '#9ca3af' },
});
