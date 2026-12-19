import Ionicons from '@expo/vector-icons/Ionicons';
import { useId, useState, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';

import { focusRing, useFocusRing } from './focus';
import { colors, font, minTouch, radius, spacing } from './theme';
import { A11Y_LANGUAGE } from './a11y';
import { Text } from './text';

type TextFieldProps = Omit<TextInputProps, 'style' | 'secureTextEntry'> & {
  label: string;
  /** Mensaje de error del campo; se anuncia a los lectores de pantalla. */
  error?: string;
  /** Ayuda visible debajo del campo (por ejemplo, el largo mínimo). */
  hint?: string;
  /** Campo de contraseña con botón para mostrarla u ocultarla. */
  password?: boolean;
  ref?: Ref<TextInputInstance>;
};

export function TextField({ label, error, hint, password = false, ref, multiline, ...inputProps }: TextFieldProps) {
  const id = useId();
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);
  const description = error ?? hint;

  return (
    <View style={styles.container}>
      <Text nativeID={`${id}-label`} style={styles.label}>
        {label}
      </Text>
      <View
        style={[
          styles.inputRow,
          focused && styles.inputFocused,
          error !== undefined && styles.inputError,
        ]}
      >
        <TextInput
          {...inputProps}
          ref={ref}
          multiline={multiline}
          secureTextEntry={password && hidden}
          accessibilityLanguage={A11Y_LANGUAGE}
          accessibilityLabel={label}
          accessibilityLabelledBy={`${id}-label`}
          accessibilityHint={description}
          placeholderTextColor={colors.textMuted}
          onFocus={(event) => {
            setFocused(true);
            inputProps.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            inputProps.onBlur?.(event);
          }}
          style={[styles.input, multiline && styles.multiline]}
        />
        {password && <PasswordToggle hidden={hidden} onToggle={() => setHidden((value) => !value)} />}
      </View>
      {error !== undefined ? (
        <Text style={styles.error} accessibilityLiveRegion="polite" accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="alert">
          {error}
        </Text>
      ) : (
        hint !== undefined && <Text style={styles.hint}>{hint}</Text>
      )}
    </View>
  );
}

function PasswordToggle({ hidden, onToggle }: { hidden: boolean; onToggle: () => void }) {
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      {...focusProps}
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLanguage={A11Y_LANGUAGE}
      accessibilityLabel={hidden ? 'Mostrar contraseña' : 'Ocultar contraseña'}
      style={[styles.toggle, focused && focusRing]}
    >
      <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={22} color={colors.textMuted} />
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
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: minTouch,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  inputFocused: {
    borderWidth: 2.5,
    borderColor: colors.primary,
  },
  inputError: {
    borderColor: colors.danger,
  },
  input: {
    flex: 1,
    minHeight: minTouch,
    paddingHorizontal: spacing.md,
    fontSize: font.bodyLarge,
    color: colors.text,
  },
  multiline: {
    minHeight: 110,
    paddingTop: spacing.md,
    textAlignVertical: 'top',
  },
  toggle: {
    width: minTouch,
    height: minTouch,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  error: {
    fontSize: font.caption,
    color: colors.danger,
    fontWeight: '600',
  },
  hint: {
    fontSize: font.caption,
    color: colors.textMuted,
  },
});
