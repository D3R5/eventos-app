import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { focusRing, useFocusRing } from '@/ui/focus';
import { colors, font, minTouch, radius, spacing } from '@/ui/theme';

import { formatDateTimeInput } from './format';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Text } from '@/ui/text';

type DateTimeFieldProps = {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
  minimumDate?: Date;
  error?: string;
};

/**
 * Fecha y hora con el selector nativo de cada sistema.
 * Android: dos diálogos seguidos (fecha y luego hora). iOS: selector compacto en línea.
 */
export function DateTimeField({ label, value, onChange, minimumDate, error }: DateTimeFieldProps) {
  const { focused, focusProps } = useFocusRing();
  const openAndroid = () => {
    DateTimePickerAndroid.open({
      value,
      mode: 'date',
      minimumDate,
      onValueChange: (_event, date) => {
        DateTimePickerAndroid.open({
          value: date,
          mode: 'time',
          is24Hour: true,
          onValueChange: (_timeEvent, dateTime) => onChange(dateTime),
        });
      },
    });
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      {Platform.OS === 'ios' ? (
        <View style={[styles.field, error !== undefined && styles.fieldError]}>
          <DateTimePicker
            value={value}
            mode="datetime"
            display="compact"
            // La app es de tema claro: sin esto, con el iPhone en modo oscuro el selector
            // muestra texto blanco sobre gris claro (contraste insuficiente).
            themeVariant="light"
            locale="es-CL"
            minimumDate={minimumDate}
            accentColor={colors.primary}
            accessibilityLanguage={A11Y_LANGUAGE}
            accessibilityLabel={label}
            onValueChange={(_event, date) => onChange(date)}
          />
        </View>
      ) : (
        <Pressable
          {...focusProps}
          onPress={openAndroid}
          accessibilityRole="button"
          accessibilityLanguage={A11Y_LANGUAGE}
          accessibilityLabel={`${label}: ${formatDateTimeInput(value)}`}
          accessibilityHint="Abre el selector de fecha y luego el de hora"
          style={({ pressed }) => [styles.field, styles.androidField, pressed && styles.pressed, error !== undefined && styles.fieldError, focused && focusRing]}
        >
          <Ionicons name="calendar-outline" size={20} color={colors.primary} />
          <Text style={styles.value}>{formatDateTimeInput(value)}</Text>
        </Pressable>
      )}
      {error !== undefined && (
        <Text style={styles.error} accessibilityLiveRegion="polite" accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="alert">
          {error}
        </Text>
      )}
    </View>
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
  field: {
    minHeight: minTouch,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.sm,
  },
  androidField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  fieldError: {
    borderColor: colors.danger,
  },
  value: {
    fontSize: font.bodyLarge,
    color: colors.text,
  },
  error: {
    fontSize: font.caption,
    color: colors.danger,
    fontWeight: '600',
  },
});
