import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from '../lib/theme';
import { useI18n } from '../lib/i18n';

export const RADIUS = { sm: 10, md: 14, lg: 20, pill: 999 } as const;
export { COLORS } from '../lib/theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger';
}

export function Button({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'primary',
}: ButtonProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const inactive = disabled || loading;
  const bg =
    variant === 'secondary'
      ? colors.surface
      : variant === 'accent'
        ? colors.accent
        : variant === 'danger'
          ? colors.danger
          : variant === 'ghost'
            ? 'transparent'
            : colors.primary;
  const labelColor =
    variant === 'primary' || variant === 'accent' || variant === 'danger'
      ? '#FFFFFF'
      : variant === 'secondary'
        ? colors.text
        : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg },
        variant === 'secondary' && styles.buttonBordered,
        pressed && !inactive && styles.buttonPressed,
        inactive && styles.buttonDisabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <Text style={[styles.buttonText, { color: labelColor }]}>{title}</Text>
      )}
    </Pressable>
  );
}

interface InputProps extends TextInputProps {
  label: string;
  error?: string;
}

export function Input({ label, error, style, secureTextEntry, ...props }: InputProps) {
  const styles = useThemedStyles(makeStyles);
  const { colors } = useTheme();
  const { t } = useI18n();
  const [hidden, setHidden] = useState(true);
  const isSecret = secureTextEntry === true;
  return (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          error ? styles.inputError : null,
        ]}
      >
        <TextInput
          placeholderTextColor={colors.placeholder}
          style={[styles.input, style]}
          secureTextEntry={isSecret ? hidden : secureTextEntry}
          {...props}
        />
        {isSecret ? (
          <Pressable
            onPress={() => setHidden((v) => !v)}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={
              hidden ? t('common.showPassword') : t('common.hidePassword')
            }
            style={styles.eye}
          >
            <Ionicons
              name={hidden ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.muted}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

export function FormError({ message }: { message: string | null }) {
  const styles = useThemedStyles(makeStyles);
  if (!message) return null;
  return (
    <View style={styles.formError} accessibilityRole="alert">
      <Text style={styles.formErrorText}>{message}</Text>
    </View>
  );
}

export function FormNotice({ message }: { message: string | null }) {
  const styles = useThemedStyles(makeStyles);
  if (!message) return null;
  return (
    <View style={styles.formNotice}>
      <Text style={styles.formNoticeText}>{message}</Text>
    </View>
  );
}

interface ChipProps {
  label: string;
  active: boolean;
  onPress: () => void;
}

export function Chip({ label, active, onPress }: ChipProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        active && { backgroundColor: colors.primary, borderColor: colors.primary },
        pressed && styles.chipPressed,
      ]}
    >
      <Text
        style={[
          styles.chipText,
          active && { color: colors.onPrimary },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const styles = useThemedStyles(makeStyles);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <Text style={[styles.avatarText, { fontSize: size * 0.38 }]}>
        {initials || '?'}
      </Text>
    </View>
  );
}

export function SectionHeader({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action}
    </View>
  );
}

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    button: {
      borderRadius: RADIUS.md,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 48,
    },
    buttonBordered: {
      borderWidth: 1,
      borderColor: c.border,
    },
    buttonPressed: {
      opacity: 0.85,
    },
    buttonDisabled: {
      opacity: 0.55,
    },
    buttonText: {
      fontSize: 16,
      fontWeight: '700',
    },
    inputGroup: {
      marginBottom: 14,
    },
    label: {
      fontSize: 13,
      fontWeight: '700',
      color: c.text,
      marginBottom: 6,
      letterSpacing: 0.2,
    },
    inputWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: RADIUS.sm,
      backgroundColor: c.surface,
    },
    input: {
      flex: 1,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: c.text,
    },
    inputError: {
      borderColor: c.danger,
    },
    eye: {
      paddingHorizontal: 12,
    },
    errorText: {
      color: c.danger,
      fontSize: 13,
      marginTop: 4,
      fontWeight: '500',
    },
    formError: {
      backgroundColor: c.dangerSoft,
      borderWidth: 1,
      borderColor: c.danger,
      borderRadius: RADIUS.sm,
      padding: 12,
      marginBottom: 14,
    },
    formErrorText: {
      color: c.danger,
      fontSize: 14,
      fontWeight: '600',
    },
    formNotice: {
      backgroundColor: c.successSoft,
      borderWidth: 1,
      borderColor: c.success,
      borderRadius: RADIUS.sm,
      padding: 12,
      marginBottom: 14,
    },
    formNoticeText: {
      color: c.success,
      fontSize: 14,
      fontWeight: '600',
    },
    chip: {
      borderRadius: RADIUS.pill,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: 14,
      paddingVertical: 8,
      backgroundColor: c.surface,
    },
    chipPressed: {
      opacity: 0.8,
    },
    chipText: { fontSize: 13, fontWeight: '600', color: c.text },
    avatar: {
      backgroundColor: c.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      color: c.onPrimary,
      fontWeight: '800',
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    sectionTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: c.text,
    },
  });
