// Tokens de diseño: ningún componente escribe colores ni tamaños "a mano".
// WCAG 2.2 AA: texto ≥ 4,5:1 (1.4.3) y bordes de controles ≥ 3:1 (1.4.11).
// Los valores se comprobaron con `scripts/check-contrast.mjs` (npm run check:contrast).
export const colors = {
  background: '#F6F5FA',
  surface: '#FFFFFF',
  text: '#1E1B2E',
  textMuted: '#57536A',
  /** Separadores decorativos (no identifican un control). */
  border: '#D3CFE0',
  /** Borde de campos, chips y selectores: 4,1:1 sobre blanco. */
  borderStrong: '#7F7A93',
  /** Anillo de foco para navegación con teclado (2.4.7). */
  focus: '#1E1B2E',
  primary: '#5432D3',
  primaryPressed: '#4426B3',
  primarySoft: '#ECE8FB',
  onPrimary: '#FFFFFF',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
  success: '#17663A',
  successSoft: '#E3F4EA',
  overlay: 'rgba(30, 27, 46, 0.06)',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

// Escala tipográfica: cada nivel es claramente distinto del anterior (jerarquía visual).
export const font = {
  caption: 13,
  body: 15,
  bodyLarge: 17,
  title: 20,
  heading: 26,
  display: 32,
} as const;

// Zona táctil mínima recomendada por Material Design (48 dp) y Apple (44 pt).
export const minTouch = 48;

export const shadow = {
  shadowColor: '#1E1B2E',
  shadowOpacity: 0.06,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 2,
} as const;
