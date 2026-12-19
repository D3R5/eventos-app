import { useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  View,
  type TextInputInstance,
} from 'react-native';

import type { CreateEventInput, Event, EventCoordinates } from '@/contracts';
import { errorMessage } from '@/lib/errors';
import { Button } from '@/ui/button';
import { ChipGroup } from '@/ui/chip-group';
import { Text } from '@/ui/text';
import { TextField } from '@/ui/text-field';
import { colors, font, radius, spacing } from '@/ui/theme';

import { categoryFormOptions } from './categories';
import { DateTimeField } from './date-time-field';
import { A11Y_LANGUAGE } from '@/ui/a11y';

export type EventFormValues = {
  title: string;
  description: string;
  category: string;
  location: string;
  startsAt: Date;
  endsAt: Date | null;
  // Estos dos los completa la parte de periféricos (Enderson) con `renderAttachments`.
  coordinates: EventCoordinates | null;
  photoPath: string | null;
};

type Field = 'title' | 'description' | 'category' | 'location' | 'startsAt' | 'endsAt';
type FormErrors = Partial<Record<Field, string>>;

const TITLE_MAX = 120;

export function emptyEventValues(): EventFormValues {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(18, 0, 0, 0);
  return {
    title: '',
    description: '',
    category: '',
    location: '',
    startsAt: tomorrow,
    endsAt: null,
    coordinates: null,
    photoPath: null,
  };
}

export function valuesFromEvent(event: Event): EventFormValues {
  return {
    title: event.title,
    description: event.description,
    category: event.category,
    location: event.location,
    startsAt: new Date(event.startsAt),
    endsAt: event.endsAt ? new Date(event.endsAt) : null,
    coordinates: event.coordinates,
    photoPath: event.photoPath,
  };
}

export function toEventInput(values: EventFormValues): CreateEventInput {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    category: values.category,
    location: values.location.trim(),
    startsAt: values.startsAt.toISOString(),
    endsAt: values.endsAt ? values.endsAt.toISOString() : null,
    coordinates: values.coordinates,
    photoPath: values.photoPath,
  };
}

export function validateEvent(values: EventFormValues, { isNew }: { isNew: boolean }): FormErrors {
  const errors: FormErrors = {};
  const title = values.title.trim();
  if (!title) errors.title = 'Escribe un título.';
  else if (title.length > TITLE_MAX) errors.title = `Usa ${TITLE_MAX} caracteres como máximo.`;
  if (!values.description.trim()) errors.description = 'Cuenta de qué se trata el evento.';
  if (!values.category) errors.category = 'Elige una categoría.';
  if (!values.location.trim()) errors.location = 'Indica dónde será.';
  if (isNew && values.startsAt.getTime() < Date.now()) errors.startsAt = 'El inicio debe ser una fecha futura.';
  if (values.endsAt && values.endsAt <= values.startsAt) errors.endsAt = 'El término debe ser posterior al inicio.';
  return errors;
}

type EventFormProps = {
  initialValues: EventFormValues;
  isNew: boolean;
  submitLabel: string;
  onSubmit: (values: EventFormValues) => Promise<void>;
  onCancel: () => void;
  /** Espacio para foto y ubicación del dispositivo (parte de Enderson). */
  renderAttachments?: (values: EventFormValues, update: (patch: Partial<EventFormValues>) => void) => ReactNode;
};

export function EventForm({ initialValues, isNew, submitLabel, onSubmit, onCancel, renderAttachments }: EventFormProps) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const descriptionRef = useRef<TextInputInstance>(null);
  const locationRef = useRef<TextInputInstance>(null);

  const update = (patch: Partial<EventFormValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    // Al corregir un campo se quita su error, para no insistir con mensajes viejos.
    setErrors((current) => {
      const next = { ...current };
      for (const key of Object.keys(patch)) delete next[key as Field];
      return next;
    });
  };

  const submit = async () => {
    const found = validateEvent(values, { isNew });
    setErrors(found);
    setFormError(null);
    const count = Object.keys(found).length;
    if (count > 0) {
      AccessibilityInfo.announceForAccessibility(
        count === 1 ? 'Hay un campo por corregir.' : `Hay ${count} campos por corregir.`,
      );
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (caught) {
      const message = errorMessage(caught);
      setFormError(message);
      AccessibilityInfo.announceForAccessibility(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.required}>Todos los campos son obligatorios, salvo la hora de término.</Text>
        <Section title="Información">
          <TextField
            label="Título"
            testID="event-title"
            value={values.title}
            onChangeText={(title) => update({ title })}
            error={errors.title}
            hint={`${values.title.trim().length}/${TITLE_MAX}`}
            maxLength={TITLE_MAX + 20}
            placeholder="Ej.: Taller de fotografía"
            returnKeyType="next"
            onSubmitEditing={() => descriptionRef.current?.focus()}
            submitBehavior="submit"
          />
          <TextField
            ref={descriptionRef}
            label="Descripción"
            testID="event-description"
            value={values.description}
            onChangeText={(description) => update({ description })}
            error={errors.description}
            placeholder="¿De qué se trata? ¿Qué hay que llevar?"
            multiline
          />
          <ChipGroup
            label="Categoría"
            showLabel
            layout="wrap"
            options={categoryFormOptions}
            value={values.category}
            onChange={(category) => update({ category })}
          />
          {errors.category && (
            <Text style={styles.fieldError} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="alert">
              {errors.category}
            </Text>
          )}
        </Section>

        <Section title="Cuándo">
          <DateTimeField
            label="Inicio"
            value={values.startsAt}
            minimumDate={isNew ? new Date() : undefined}
            onChange={(startsAt) => update({ startsAt })}
            error={errors.startsAt}
          />
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel} nativeID="ends-switch-label">
              Agregar hora de término
            </Text>
            <Switch
              value={values.endsAt !== null}
              onValueChange={(on) =>
                update({ endsAt: on ? new Date(values.startsAt.getTime() + 2 * 60 * 60 * 1000) : null })
              }
              accessibilityLanguage={A11Y_LANGUAGE}
              accessibilityLabel="Agregar hora de término"
              // Apagado: borde fuerte (4,1:1) para que el interruptor se distinga del fondo (WCAG 1.4.11).
              trackColor={{ true: colors.primary, false: colors.borderStrong }}
              ios_backgroundColor={colors.borderStrong}
              thumbColor={colors.surface}
            />
          </View>
          {values.endsAt && (
            <DateTimeField
              label="Término"
              value={values.endsAt}
              minimumDate={values.startsAt}
              onChange={(endsAt) => update({ endsAt })}
              error={errors.endsAt}
            />
          )}
        </Section>

        <Section title="Dónde">
          <TextField
            ref={locationRef}
            label="Lugar"
            testID="event-location"
            value={values.location}
            onChangeText={(location) => update({ location })}
            error={errors.location}
            placeholder="Ej.: Centro Cultural, Santiago"
            returnKeyType="done"
          />
          {renderAttachments?.(values, update)}
        </Section>

        {formError && (
          <View style={styles.banner} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="alert">
            <Text style={styles.bannerText}>{formError}</Text>
          </View>
        )}

        <View style={styles.actions}>
          <Button label={submitLabel} icon="checkmark" onPress={submit} loading={submitting} />
          <Button label="Cancelar" variant="ghost" onPress={onCancel} disabled={submitting} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityLanguage={A11Y_LANGUAGE} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl * 2,
  },
  section: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  sectionTitle: {
    fontSize: font.title,
    fontWeight: '700',
    color: colors.text,
  },
  required: {
    fontSize: font.body,
    color: colors.textMuted,
  },
  fieldError: {
    fontSize: font.caption,
    color: colors.danger,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  switchLabel: {
    fontSize: font.body,
    color: colors.text,
  },
  banner: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  bannerText: {
    color: colors.danger,
    fontSize: font.body,
  },
  actions: {
    gap: spacing.sm,
  },
});
