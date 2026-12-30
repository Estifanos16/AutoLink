import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../lib/theme';
import {
  LANGUAGES,
  LANGUAGE_LABELS,
  useI18n,
  type LanguageCode,
} from '../lib/i18n';
import { RADIUS } from './ui';

/**
 * Segmented English / አማርኛ selector bound to the system language
 * preference (interface + content). Used in Settings and auth screens.
 */
export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage, t } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.wrap}>
      {!compact ? (
        <Text style={styles.label}>{t('profile.language')}</Text>
      ) : null}
      <View style={styles.row}>
        {LANGUAGES.map((lang) => {
          const active = language === lang;
          return (
            <Pressable
              key={lang}
              style={[
                styles.option,
                {
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primarySoft : colors.surface,
                },
              ]}
              onPress={() => setLanguage(lang)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  styles.optionText,
                  { color: active ? colors.primary : colors.text },
                ]}
              >
                {LANGUAGE_LABELS[lang]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

interface ContentLanguageToggleProps {
  /** Currently requested content language for this item. */
  value: LanguageCode;
  onChange: (lang: LanguageCode) => void;
  /** Language the API actually served (falls back to 'en'). */
  servedLanguage?: LanguageCode;
  /** Languages that have stored translations for this item. */
  availableLanguages?: LanguageCode[];
}

/**
 * Per-content language override. Independent from the system language
 * preference — it only affects the item currently being viewed.
 */
export function ContentLanguageToggle({
  value,
  onChange,
  servedLanguage,
  availableLanguages,
}: ContentLanguageToggleProps) {
  const { language: systemLang, t } = useI18n();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const fallbackNote =
    servedLanguage !== undefined && servedLanguage !== value
      ? t('contentLang.translationUnavailable', {
          lang: LANGUAGE_LABELS[value],
        })
      : null;

  return (
    <View style={styles.contentWrap}>
      <Text style={styles.label}>{t('contentLang.label')}</Text>
      <View style={styles.row}>
        {LANGUAGES.map((lang) => {
          const active = value === lang;
          const missing =
            !active &&
            availableLanguages !== undefined &&
            !availableLanguages.includes(lang);
          return (
            <Pressable
              key={lang}
              style={[
                styles.option,
                styles.contentOption,
                {
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primarySoft : colors.surface,
                },
              ]}
              onPress={() => onChange(lang)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[
                  styles.optionText,
                  { color: active ? colors.primary : colors.text },
                  missing && styles.missingText,
                ]}
              >
                {LANGUAGE_LABELS[lang]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {fallbackNote ? (
        <Text style={[styles.note, { color: colors.muted }]}>{fallbackNote}</Text>
      ) : null}
      {/* Keep the system language visible for clarity */}
      <Text style={[styles.note, { color: colors.muted }]}>
        {t('profile.languageHint')}:{' '}
        {LANGUAGE_LABELS[systemLang]}
      </Text>
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    wrap: { gap: 8 },
    contentWrap: { gap: 6, alignItems: 'flex-start' },
    label: {
      fontSize: 13,
      fontWeight: '700',
      color: c.muted,
      letterSpacing: 0.2,
    },
    row: { flexDirection: 'row', gap: 8 },
    option: {
      flex: 1,
      alignItems: 'center',
      borderWidth: 1,
      borderRadius: RADIUS.md,
      paddingVertical: 10,
      paddingHorizontal: 8,
    },
    contentOption: { flex: 0, minWidth: 110 },
    optionText: { fontSize: 14, fontWeight: '700' },
    missingText: { opacity: 0.55 },
    note: { fontSize: 12, lineHeight: 17 },
  });
