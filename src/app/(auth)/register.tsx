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

const MIN_PASSWORD = 8;

type Errors = { name?: string; email?: string; password?: string; confirm?: string };

export default function RegisterScreen() {
  const { register } = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const submit = async () => {
    const found: Errors = {};
    if (!name.trim()) found.name = 'Escribe tu nombre.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) found.email = 'Escribe un correo válido.';
    if (password.length < MIN_PASSWORD) found.password = `Usa al menos ${MIN_PASSWORD} caracteres.`;
    if (confirm !== password) found.confirm = 'Las contraseñas no coinciden.';
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const result = await register({ displayName: name.trim(), email: email.trim(), password });
      // Si el backend pide confirmar el correo, no hay sesión todavía.
      if (!result.session) {
        setPendingConfirmation(true);
        setSubmitting(false);
      }
    } catch (caught) {
      setFormError(errorMessage(caught));
      setSubmitting(false);
    }
  };

  if (pendingConfirmation) {
    return (
      <AuthLayout title="Revisa tu correo" subtitle={`Te enviamos un enlace a ${email.trim()} para activar tu cuenta.`}>
        <Button label="Ir a iniciar sesión" onPress={() => router.replace('/login')} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Crea tu cuenta" subtitle="Organiza eventos y anótate en los que te interesan.">
      <TextField
        label="Nombre"
        value={name}
        onChangeText={setName}
        error={errors.name}
        autoComplete="name"
        textContentType="name"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        submitBehavior="submit"
      />
      <TextField
        ref={emailRef}
        label="Correo"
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
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        hint={`Al menos ${MIN_PASSWORD} caracteres.`}
        password
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        submitBehavior="submit"
      />
      <TextField
        ref={confirmRef}
        label="Repite la contraseña"
        value={confirm}
        onChangeText={setConfirm}
        error={errors.confirm}
        password
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {formError && (
        <View style={styles.banner} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="alert" accessibilityLiveRegion="assertive">
          <Text style={styles.bannerText}>{formError}</Text>
        </View>
      )}
      <Button label="Crear cuenta" onPress={submit} loading={submitting} />
      <Button
        label="¿Ya tienes cuenta? Inicia sesión"
        variant="ghost"
        onPress={() => router.replace('/login')}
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
