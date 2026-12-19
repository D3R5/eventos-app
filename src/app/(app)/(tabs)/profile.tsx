import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useSession } from '@/features/session/session-provider';
import { services } from '@/services';
import { Button } from '@/ui/button';
import { focusRing, useFocusRing } from '@/ui/focus';
import { colors, font, minTouch, radius, shadow, spacing } from '@/ui/theme';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Text } from '@/ui/text';

type Counts = { created: number | null; attending: number | null };

export default function ProfileScreen() {
  const { session, logout } = useSession();
  const [counts, setCounts] = useState<Counts>({ created: null, attending: null });
  const [loggingOut, setLoggingOut] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([
        services.events.listCreatedByMe({ pageSize: 1 }),
        services.events.listAttending({ pageSize: 1 }),
      ])
        .then(([created, attending]) => {
          if (active) setCounts({ created: created.total, attending: attending.total });
        })
        .catch(() => {
          // Los contadores son informativos: si fallan, se muestran como "–".
        });
      return () => {
        active = false;
      };
    }, []),
  );

  if (!session) return null;
  const { displayName, email } = session.user;
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');

  const confirmLogout = () => {
    Alert.alert('Cerrar sesión', '¿Quieres cerrar tu sesión en este dispositivo?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Cerrar sesión',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          try {
            await logout();
          } catch {
            setLoggingOut(false);
            Alert.alert('No pudimos cerrar la sesión', 'Inténtalo de nuevo.');
          }
        },
      },
    ]);
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header} accessible accessibilityLanguage={A11Y_LANGUAGE} accessibilityLabel={`${displayName}, ${email}`}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>{initials}</Text>
        </View>
        <Text style={styles.name} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="header">
          {displayName}
        </Text>
        <Text style={styles.email}>{email}</Text>
      </View>

      <View style={styles.stats}>
        <Stat
          label="Eventos creados"
          value={counts.created}
          onPress={() => router.navigate('/mine')}
        />
        <Stat
          label="Asistiré"
          value={counts.attending}
          onPress={() => router.navigate('/mine')}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="header">
          Accesibilidad
        </Text>
        <Text style={styles.paragraph}>
          La app respeta el tamaño de letra del sistema y funciona con TalkBack (Android) y VoiceOver (iOS). Puedes
          ajustarlos en la configuración de accesibilidad de tu teléfono.
        </Text>
      </View>

      <Button label="Cerrar sesión" icon="log-out-outline" variant="danger" onPress={confirmLogout} loading={loggingOut} />
    </ScrollView>
  );
}

function Stat({ label, value, onPress }: { label: string; value: number | null; onPress: () => void }) {
  const shown = value === null ? '–' : String(value);
  const { focused, focusProps } = useFocusRing();
  return (
    <Pressable
      {...focusProps}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLanguage={A11Y_LANGUAGE}
      accessibilityLabel={`${label}: ${shown}`}
      accessibilityHint="Abre Mis eventos"
      style={({ pressed }) => [styles.stat, pressed && styles.statPressed, focused && focusRing]}
    >
      <Text style={styles.statValue}>{shown}</Text>
      <View style={styles.statLabelRow}>
        <Text style={styles.statLabel}>{label}</Text>
        <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  header: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  initials: {
    color: colors.onPrimary,
    fontSize: font.display,
    fontWeight: '800',
  },
  name: {
    fontSize: font.heading,
    fontWeight: '800',
    color: colors.text,
  },
  email: {
    fontSize: font.body,
    color: colors.textMuted,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stat: {
    flex: 1,
    minHeight: minTouch * 2,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    gap: spacing.xs,
    ...shadow,
  },
  statPressed: {
    backgroundColor: colors.primarySoft,
  },
  statValue: {
    fontSize: font.heading,
    fontWeight: '800',
    color: colors.primary,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statLabel: {
    fontSize: font.body,
    color: colors.textMuted,
  },
  section: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  sectionTitle: {
    fontSize: font.title,
    fontWeight: '700',
    color: colors.text,
  },
  paragraph: {
    fontSize: font.body,
    lineHeight: 22,
    color: colors.textMuted,
  },
});
