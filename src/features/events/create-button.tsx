import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { focusRing, useFocusRing } from '@/ui/focus';
import { colors, font, minTouch, radius, shadow, spacing } from '@/ui/theme';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Text } from '@/ui/text';

/** Botón flotante para crear un evento; es la acción principal de las listas. */
export function CreateEventButton() {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      {...focusProps}
      onPress={() => router.push('/event/new')}
      accessibilityRole="button"
      accessibilityLanguage={A11Y_LANGUAGE}
      accessibilityLabel="Crear evento"
      style={({ pressed }) => [styles.fab, pressed && styles.pressed, focused && focusRing]}
    >
      <Ionicons name="add" size={24} color={colors.onPrimary} />
      <Text style={styles.label}>Crear evento</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    minHeight: minTouch + 8,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    ...shadow,
    shadowOpacity: 0.2,
    elevation: 6,
  },
  pressed: {
    backgroundColor: colors.primaryPressed,
  },
  label: {
    color: colors.onPrimary,
    fontSize: font.bodyLarge,
    fontWeight: '700',
  },
});
