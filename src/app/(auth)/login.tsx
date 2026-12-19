import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import { errorMessage } from '@/lib/errors';
import { AuthLayout } from '@/features/session/auth-layout';
import { useSession } from '@/features/session/session-provider';
import { Button } from '@/ui/button';
import { TextField } from '@/ui/text-field';
import { colors, font, radius, spacing } from '@/ui/theme';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Text } from '@/ui/text';

export default function LoginScreen() {
  const { login } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const passwordRef = useRef<TextInputInstance>(null);

  const submit = async () => {
    const found = {
      email: email.trim() ? undefined : 'Escribe tu correo.',
      password: password ? undefined : 'Escribe tu contraseña.',
    };
    setErrors(found);
    setFormError(null);
    if (found.email || found.password) return;

    setSubmitting(true);
    try {
      // Al iniciar sesión, el layout raíz muestra la app automáticamente.
      await login({ email: email.trim(), password });
    } catch (caught) {
      setFormError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Inicia sesión" subtitle="Entra con tu cuenta para ver y crear eventos.">
      <TextField
        label="Correo"
        testID="login-email"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
      />
      <TextField
        ref={passwordRef}
        label="Contraseña"
        testID="login-password"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        password
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {formError && (
        <View style={styles.banner} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="alert" accessibilityLiveRegion="assertive">
          <Text style={styles.bannerText}>{formError}</Text>
        </View>
      )}
      <Button label="Iniciar sesión" onPress={submit} loading={submitting} />
      <Button
        label="¿No tienes cuenta? Crear cuenta"
        variant="ghost"
        onPress={() => router.replace('/register')}
        disabled={submitting}
      />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  banner: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  bannerText: {
    color: colors.danger,
    fontSize: font.body,
  },
});
