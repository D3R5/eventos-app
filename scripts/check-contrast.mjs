// Comprueba que los colores de src/ui/theme.ts cumplan el contraste de WCAG 2.2 AA.
// Texto: 4,5:1 (1.4.3). Bordes de controles y foco: 3:1 (1.4.11).
// Uso: npm run check:contrast
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/ui/theme.ts', import.meta.url), 'utf8');
const colors = Object.fromEntries(
  [...source.matchAll(/^\s+(\w+): '(#[0-9A-Fa-f]{6})'/gm)].map(([, name, hex]) => [name, hex]),
);

const channel = (value) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT = 4.5;
const UI = 3;
const pairs = [
  ['text', 'background', TEXT],
  ['text', 'surface', TEXT],
  ['text', 'primarySoft', TEXT],
  ['textMuted', 'surface', TEXT],
  ['textMuted', 'background', TEXT],
  ['textMuted', 'primarySoft', TEXT],
  ['primary', 'surface', TEXT],
  ['primary', 'primarySoft', TEXT],
  ['onPrimary', 'primary', TEXT],
  ['onPrimary', 'primaryPressed', TEXT],
  ['danger', 'surface', TEXT],
  ['danger', 'dangerSoft', TEXT],
  ['success', 'successSoft', TEXT],
  ['borderStrong', 'surface', UI],
  ['borderStrong', 'background', UI],
  ['primary', 'background', UI],
  ['focus', 'surface', UI],
  ['focus', 'background', UI],
];

let failed = 0;
for (const [fg, bg, min] of pairs) {
  if (!colors[fg] || !colors[bg]) {
    console.error(`Falta el color ${colors[fg] ? bg : fg} en theme.ts`);
    failed++;
    continue;
  }
  const value = ratio(colors[fg], colors[bg]);
  const ok = value >= min;
  if (!ok) failed++;
  console.log(`${ok ? '✓' : '✗'} ${value.toFixed(2)}:1 (mín. ${min}:1)  ${fg} sobre ${bg}`);
}

if (failed > 0) {
  console.error(`\n${failed} combinación(es) no cumplen WCAG AA.`);
  process.exit(1);
}
console.log('\nTodas las combinaciones cumplen WCAG 2.2 AA.');
