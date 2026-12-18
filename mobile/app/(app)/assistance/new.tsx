import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button, FormError, Input } from '../../../src/components/ui';
import { Screen } from '../../../src/components/Screen';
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
          Minimum 10 characters. Our team will review your request and update
          its status.
        </Text>
        <Button title="Submit request" onPress={handleSubmit} loading={loading} />
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  multiline: { minHeight: 140, paddingTop: 12 },
  hint: { fontSize: 13, color: '#6b7280', marginTop: -6, marginBottom: 16 },
});
