import { Text as NativeText, type TextProps } from 'react-native';

import { A11Y_LANGUAGE } from './a11y';

/**
 * Text de React Native con el idioma declarado para el lector de pantalla.
 * Sin esto, VoiceOver lee los textos sueltos (subtítulos, descripciones) con la voz
 * del idioma de la app contenedora; en Expo Go, inglés.
 */
export function Text({ accessibilityLanguage = A11Y_LANGUAGE, ...props }: TextProps) {
  return <NativeText accessibilityLanguage={accessibilityLanguage} {...props} />;
}
