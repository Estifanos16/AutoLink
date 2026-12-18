import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, COLORS, FormError, Input } from '../../../src/components/ui';
import { RADIUS, Screen } from '../../../src/components/Screen';
import { createAssistanceRequest } from '../../../src/features/assistance/api';
import { useAuth } from '../../../src/lib/auth';
import { validateAssistanceDescription } from '../../../src/lib/validation';

export default function NewAssistanceScreen() {
  const { token } = useAuth();
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    const errors = validateAssistanceDescription(description);
    setFieldError(errors.description);
    setError(null);
    if (errors.description || !token) return;

    setLoading(true);
    try {
      const created = await createAssistanceRequest(
        description.trim(),
        token,
      );
      router.replace(`/assistance/${created.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Submission failed. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Request assistance' }} />
      <Screen>
        <View style={styles.introCard}>
          <View style={styles.introIcon}>
            <Ionicons name="construct" size={26} color={COLORS.accent} />
          </View>
          <Text style={styles.introTitle}>Describe the problem</Text>
          <Text style={styles.introText}>
            Tell us what&apos;s happening with your vehicle. Our team will
            review your request and update its status.
          </Text>
        </View>
        <FormError message={error} />
        <Input
          label="Describe the issue"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={6}
          placeholder="e.g. My car won't start and I hear a clicking sound…"
          style={styles.multiline}
          textAlignVertical="top"
          error={fieldError}
        />
        <Text style={styles.hint}>
          Minimum 10 characters, up to 2000.
        </Text>
        <Button title="Submit request" onPress={handleSubmit} loading={loading} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  introCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  introIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  introTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  introText: {
    fontSize: 13,
    color: COLORS.muted,
    textAlign: 'center',
    lineHeight: 19,
  },
  multiline: { minHeight: 140, paddingTop: 12 },
  hint: { fontSize: 13, color: COLORS.muted, marginTop: -6, marginBottom: 16 },
});
