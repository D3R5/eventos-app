import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, font, radius, spacing } from '@/ui/theme';
import { A11Y_LANGUAGE } from '@/ui/a11y';
import { Text } from '@/ui/text';

type SummaryItem = { label: string; value: number | null };

/** Resumen con números grandes. Se lee como una sola frase en el lector de pantalla. */
export function SummaryCard({ items }: { items: SummaryItem[] }) {
  const shown = (value: number | null) => (value === null ? '–' : String(value));
  const spoken = `Resumen: ${items.map((item) => `${item.label} ${shown(item.value)}`).join(', ')}`;

  return (
    <View style={styles.card} accessible accessibilityLanguage={A11Y_LANGUAGE} accessibilityLabel={spoken}>
      {items.map((item, index) => (
        <Fragment key={item.label}>
          {index > 0 && <View style={styles.divider} />}
          <View style={styles.item}>
            <Text style={styles.value}>{shown(item.value)}</Text>
            <Text style={styles.label}>{item.label}</Text>
          </View>
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.primary,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  divider: {
    width: StyleSheet.hairlineWidth * 2,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  value: {
    fontSize: font.heading,
    fontWeight: '800',
    color: colors.onPrimary,
  },
  label: {
    fontSize: font.caption,
    fontWeight: '600',
    color: colors.onPrimary,
    textAlign: 'center',
  },
});
