import { Stack } from 'expo-router';

import { colors, font } from '@/ui/theme';

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { color: colors.text, fontSize: font.bodyLarge, fontWeight: '700' },
        headerStyle: { backgroundColor: colors.surface },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="event/[id]" options={{ title: 'Evento' }} />
      <Stack.Screen name="event/new" options={{ title: 'Nuevo evento', presentation: 'modal' }} />
      <Stack.Screen name="event/edit/[id]" options={{ title: 'Editar evento', presentation: 'modal' }} />
    </Stack>
  );
}
