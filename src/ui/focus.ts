import { useMemo, useState } from 'react';

import { colors } from './theme';

/**
 * Foco visible para teclado físico, switch access o control por voz (WCAG 2.1.1 y 2.4.7).
 * React Native no dibuja un anillo de foco por defecto en los Pressable.
 */
export function useFocusRing() {
  const [focused, setFocused] = useState(false);
  const focusProps = useMemo(
    () => ({ onFocus: () => setFocused(true), onBlur: () => setFocused(false) }),
    [],
  );
  return { focused, focusProps };
}

export const focusRing = {
  borderWidth: 3,
  borderColor: colors.focus,
} as const;
