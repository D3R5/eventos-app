import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, type IconName } from './button';
import { colors, font, spacing } from './theme';
import { A11Y_LANGUAGE } from './a11y';
import { Text } from './text';

type StateViewProps =
  | { kind: 'loading'; message?: string }
  | {
      kind: 'empty' | 'error';
      title: string;
      message?: string;
      icon?: IconName;
      action?: { label: string; onPress: () => void };
    };

/** Estados de carga, vacío y error, con el mismo diseño en todas las pantallas. */
export function StateView(props: StateViewProps) {
  if (props.kind === 'loading') {
    return (
      <View style={styles.container} accessibilityRole="progressbar" accessibilityLanguage={A11Y_LANGUAGE} accessibilityLabel={props.message ?? 'Cargando'}>
        <ActivityIndicator size="large" color={colors.primary} />
        {props.message && <Text style={styles.message}>{props.message}</Text>}
      </View>
    );
  }

  const isError = props.kind === 'error';
  const icon = props.icon ?? (isError ? 'cloud-offline-outline' : 'calendar-outline');

  return (
    <View style={styles.container} accessibilityLiveRegion={isError ? 'polite' : 'none'}>
      <View style={[styles.iconCircle, isError && styles.iconCircleError]}>
        <Ionicons name={icon} size={32} color={isError ? colors.danger : colors.primary} accessible={false} />
      </View>
      <Text style={styles.title} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="header">
        {props.title}
      </Text>
      {props.message && <Text style={styles.message}>{props.message}</Text>}
      {props.action && (
        <Button
          label={props.action.label}
          onPress={props.action.onPress}
          variant={isError ? 'secondary' : 'primary'}
          style={styles.action}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl * 1.5,
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  iconCircleError: {
    backgroundColor: colors.dangerSoft,
  },
  title: {
    fontSize: font.title,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  message: {
    fontSize: font.body,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  action: {
    marginTop: spacing.sm,
    alignSelf: 'stretch',
  },
});
