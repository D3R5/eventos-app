import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, font, radius, spacing } from '@/ui/theme';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Text } from '@/ui/text';

/** Marco común de inicio de sesión y registro: marca arriba, formulario en una tarjeta. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand} accessible accessibilityLanguage={A11Y_LANGUAGE} accessibilityLabel="Eventos">
            <View style={styles.logo}>
              <Ionicons name="calendar" size={28} color={colors.onPrimary} />
            </View>
            <Text style={styles.brandName}>Eventos</Text>
          </View>
          <Text style={styles.title} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
          <View style={styles.card}>{children}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: font.title,
    fontWeight: '800',
    color: colors.text,
  },
  title: {
    fontSize: font.display,
    fontWeight: '800',
    color: colors.text,
  },
  subtitle: {
    fontSize: font.bodyLarge,
    color: colors.textMuted,
    marginBottom: spacing.lg,
  },
  card: {
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
});
