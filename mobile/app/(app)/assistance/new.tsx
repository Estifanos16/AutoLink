import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, FormError, Input, RADIUS } from '../../../src/components/ui';
import { Screen } from '../../../src/components/Screen';
import { createAssistanceRequest } from '../../../src/features/assistance/api';
import { useAuth } from '../../../src/lib/auth';
import { useI18n } from '../../../src/lib/i18n';
import { validateAssistanceDescription } from '../../../src/lib/validation';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../../../src/lib/theme';

export default function NewAssistanceScreen() {
  const { token } = useAuth();
  const { colors } = useTheme();
  const { t } = useI18n();
  const styles = useThemedStyles(makeStyles);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  async function handleSubmit() {
    const errors = validateAssistanceDescription(description, t);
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
      setError(e instanceof Error ? e.message : t('assistance.submissionFailed'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: t('assistance.requestAssistance') }} />
      <Screen>
        <Text style={styles.pageTitle}>{t('assistance.requestAssistance')}</Text>
        <View
          style={[
            styles.introCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.introIcon,
              { backgroundColor: colors.primarySoft },
            ]}
          >
            <Ionicons name="construct" size={26} color={colors.primary} />
          </View>
          <Text style={styles.introTitle}>{t('assistance.describeProblem')}</Text>
          <Text style={styles.introText}>
            {t('assistance.describeProblemText')}
          </Text>
        </View>
        <FormError message={error} />
        <Input
          label={t('assistance.describeIssue')}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={6}
          placeholder={t('assistance.issuePlaceholder')}
          style={styles.multiline}
          textAlignVertical="top"
          error={fieldError}
        />
        <Text style={styles.hint}>
          {t('assistance.minCharsHint')}
        </Text>
        <Button title={t('assistance.submitRequest')} onPress={handleSubmit} loading={loading} />
      </Screen>
    </>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    pageTitle: { fontSize: 26, fontWeight: '800', color: c.text, marginBottom: 4 },
    introCard: {
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      padding: 18,
      alignItems: 'center',
      gap: 8,
      marginBottom: 4,
    },
    introIcon: {
      width: 52,
      height: 52,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    introTitle: { fontSize: 16, fontWeight: '800', color: c.text },
    introText: {
      fontSize: 13,
      color: c.muted,
      textAlign: 'center',
      lineHeight: 19,
    },
    multiline: { minHeight: 140, paddingTop: 12 },
    hint: { fontSize: 13, color: c.muted, marginTop: -6, marginBottom: 16 },
  });
