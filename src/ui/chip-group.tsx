import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { focusRing, useFocusRing } from './focus';
import { colors, font, minTouch, radius, spacing } from './theme';
import { A11Y_LANGUAGE } from './a11y';
import { Text } from './text';

export type ChipOption<T extends string> = { value: T; label: string };

type ChipGroupProps<T extends string> = {
  /** Nombre del grupo para lectores de pantalla, por ejemplo "Categoría". */
  label: string;
  options: readonly ChipOption<T>[];
  /** null: ninguna opción marcada (por ejemplo, cuando otro filtro tiene prioridad). */
  value: T | null;
  onChange: (value: T) => void;
  /** Muestra el nombre del grupo como título visible. */
  showLabel?: boolean;
  /** En una fila desplazable (filtros) o envolviendo en varias líneas (formulario). */
  layout?: 'scroll' | 'wrap';
};

/** Selección única con apariencia de "chips"; se anuncia como un grupo de opciones (radio). */
export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  showLabel = false,
  layout = 'scroll',
}: ChipGroupProps<T>) {
  const chips = options.map((option) => (
    <Chip
      key={option.value}
      label={option.label}
      selected={option.value === value}
      onPress={() => onChange(option.value)}
    />
  ));

  return (
    <View style={styles.container}>
      {showLabel && <Text style={styles.label}>{label}</Text>}
      <View accessibilityRole="radiogroup" accessibilityLanguage={A11Y_LANGUAGE} accessibilityLabel={label}>
        {layout === 'scroll' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {chips}
          </ScrollView>
        ) : (
          <View style={[styles.row, styles.wrap]}>{chips}</View>
        )}
      </View>
    </View>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      {...focusProps}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLanguage={A11Y_LANGUAGE}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipSelected,
        pressed && !selected && styles.chipPressed,
        focused && focusRing,
      ]}
    >
      {/* El estado elegido no depende solo del color: se agrega un ✓ (WCAG 1.4.1). */}
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {selected ? `✓ ${label}` : label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  label: {
    fontSize: font.body,
    fontWeight: '600',
    color: colors.text,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  wrap: {
    flexWrap: 'wrap',
  },
  chip: {
    minHeight: minTouch - 4,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipPressed: {
    backgroundColor: colors.primarySoft,
  },
  chipText: {
    fontSize: font.body,
    fontWeight: '600',
    color: colors.text,
  },
  chipTextSelected: {
    color: colors.onPrimary,
  },
});
