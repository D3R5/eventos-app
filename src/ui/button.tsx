import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { focusRing, useFocusRing } from './focus';
import { colors, font, minTouch, radius, spacing } from './theme';
import { A11Y_LANGUAGE } from './a11y';
import { Text } from './text';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

export type IconName = ComponentProps<typeof Ionicons>['name'];

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  /** Texto para lectores de pantalla cuando la etiqueta visible no basta. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

const palette: Record<Variant, { background: string; pressed: string; text: string; border: string }> = {
  primary: { background: colors.primary, pressed: colors.primaryPressed, text: colors.onPrimary, border: colors.primary },
  secondary: { background: colors.surface, pressed: colors.primarySoft, text: colors.primary, border: colors.primary },
  danger: { background: colors.surface, pressed: colors.dangerSoft, text: colors.danger, border: colors.danger },
  ghost: { background: 'transparent', pressed: colors.overlay, text: colors.primary, border: 'transparent' },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ButtonProps) {
  const tone = palette[variant];
  const inactive = disabled || loading;
  const { focused, focusProps } = useFocusRing();

  return (
    <Pressable
      {...focusProps}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLanguage={A11Y_LANGUAGE}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: pressed ? tone.pressed : tone.background, borderColor: tone.border },
        inactive && styles.inactive,
        focused && focusRing,
        style,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={tone.text} />
        ) : (
          icon && <Ionicons name={icon} size={20} color={tone.text} accessible={false} />
        )}
        <Text style={[styles.label, { color: tone.text }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: minTouch,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  label: {
    fontSize: font.bodyLarge,
    fontWeight: '600',
  },
  inactive: {
    opacity: 0.5,
  },
});
