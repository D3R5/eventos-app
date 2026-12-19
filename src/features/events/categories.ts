import type { ChipOption } from '@/ui/chip-group';

/** Categorías que ofrece la interfaz. El contrato acepta cualquier texto. */
export const EVENT_CATEGORIES = [
  'Tecnología',
  'Música',
  'Deporte',
  'Cultura',
  'Educación',
  'Gastronomía',
  'Otro',
] as const;

export const ALL_CATEGORIES = 'todas';

export const categoryFilterOptions: ChipOption<string>[] = [
  { value: ALL_CATEGORIES, label: 'Todas' },
  ...EVENT_CATEGORIES.map((category) => ({ value: category, label: category })),
];

export const categoryFormOptions: ChipOption<string>[] = EVENT_CATEGORIES.map((category) => ({
  value: category,
  label: category,
}));
