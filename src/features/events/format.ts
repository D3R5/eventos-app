import type { Event } from '@/contracts';

const LOCALE = 'es-CL';

const dayFormat = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
const longDayFormat = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const timeFormat = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', hour12: false });
const monthFormat = new Intl.DateTimeFormat(LOCALE, { month: 'short' });

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Sáb 26 dic · 18:00 – 20:00" para tarjetas. */
export function formatEventWhen(startsAt: string, endsAt: string | null): string {
  const start = new Date(startsAt);
  const base = `${capitalize(dayFormat.format(start))} · ${timeFormat.format(start)}`;
  if (!endsAt) return base;
  const end = new Date(endsAt);
  return sameDay(start, end)
    ? `${base} – ${timeFormat.format(end)}`
    : `${base} – ${dayFormat.format(end)} ${timeFormat.format(end)}`;
}

/** Fecha completa para el detalle: "Sábado, 26 de diciembre de 2026". */
export function formatLongDay(iso: string): string {
  return capitalize(longDayFormat.format(new Date(iso)));
}

export function formatTimeRange(startsAt: string, endsAt: string | null): string {
  const start = timeFormat.format(new Date(startsAt));
  if (!endsAt) return `${start} h`;
  const end = new Date(endsAt);
  return sameDay(new Date(startsAt), end)
    ? `${start} – ${timeFormat.format(end)} h`
    : `${start} h – ${dayFormat.format(end)} ${timeFormat.format(end)} h`;
}

/** Bloque de fecha de la tarjeta: día y mes abreviado. */
export function dateBadge(iso: string): { day: string; month: string } {
  const date = new Date(iso);
  return { day: String(date.getDate()), month: monthFormat.format(date).replace('.', '').toUpperCase() };
}

export function formatDateTimeInput(date: Date): string {
  return `${capitalize(dayFormat.format(date))} ${date.getFullYear()} · ${timeFormat.format(date)}`;
}

const sectionDayFormat = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'short' });
const weekdayShortFormat = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' });
const dayMonthFormat = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });

/** Clave del día en hora local: "2026-12-26". */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Lunes de la semana de `date` (en Chile la semana empieza el lunes). */
export function startOfWeek(date: Date): Date {
  const day = startOfDay(date);
  const offset = (day.getDay() + 6) % 7;
  return addDays(day, -offset);
}

/** Encabezado de grupo: "Jueves, 27 dic". */
export function formatSectionDay(date: Date): string {
  return capitalize(sectionDayFormat.format(date).replace('.', ''));
}

/** "Lun" para la tira de días. */
export function formatWeekdayShort(date: Date): string {
  return capitalize(weekdayShortFormat.format(date).replace('.', ''));
}

/** "21 – 27 dic" o "29 dic – 4 ene". */
export function formatWeekRange(weekStart: Date): string {
  const end = addDays(weekStart, 6);
  const sameMonth = weekStart.getMonth() === end.getMonth();
  const from = sameMonth ? String(weekStart.getDate()) : dayMonthFormat.format(weekStart).replace('.', '');
  return `${from} – ${dayMonthFormat.format(end).replace('.', '')}`;
}

export function formatTime(iso: string): string {
  return timeFormat.format(new Date(iso));
}

type DurationPart = { value: number; short: string; one: string; many: string };

function durationParts(startsAt: string, endsAt: string | null): DurationPart[] | null {
  if (!endsAt) return null;
  const minutes = Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60_000);
  if (minutes <= 0) return null;
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  const parts: DurationPart[] = days > 0
    ? [{ value: days, short: 'd', one: 'día', many: 'días' }, { value: hours, short: 'h', one: 'hora', many: 'horas' }]
    : [{ value: hours, short: 'h', one: 'hora', many: 'horas' }, { value: rest, short: 'min', one: 'minuto', many: 'minutos' }];
  return parts.filter((part) => part.value > 0);
}

/** Duración corta: "45 min", "2 h", "2 h 30 min", "1 d 3 h". */
export function formatDuration(startsAt: string, endsAt: string | null): string | null {
  const parts = durationParts(startsAt, endsAt);
  return parts ? parts.map((part) => `${part.value} ${part.short}`).join(' ') : null;
}

/** Versión para lectores de pantalla: "dura 2 horas y 30 minutos". */
export function spokenDuration(startsAt: string, endsAt: string | null): string | null {
  const parts = durationParts(startsAt, endsAt);
  if (!parts) return null;
  return `dura ${parts.map((part) => `${part.value} ${part.value === 1 ? part.one : part.many}`).join(' y ')}`;
}

export function isPastEvent(event: Pick<Event, 'startsAt' | 'endsAt'>, now = Date.now()): boolean {
  return Date.parse(event.endsAt ?? event.startsAt) < now;
}

export function attendeesLabel(count: number): string {
  if (count === 0) return 'Sin asistentes aún';
  return count === 1 ? '1 asistente' : `${count} asistentes`;
}

/** Texto que comparte la API Share (redes sociales, WhatsApp, correo…). */
export function shareMessage(event: Event): string {
  return [
    event.title,
    `📅 ${formatLongDay(event.startsAt)}, ${formatTimeRange(event.startsAt, event.endsAt)}`,
    `📍 ${event.location}`,
    '',
    event.description,
  ].join('\n');
}
