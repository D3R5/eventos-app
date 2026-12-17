import { ServiceError } from '../../contracts';
import type { CreateEventInput, Event, EventFilters, EventRepository } from '../../contracts';
import { demoOrganizerId } from './auth';

type EventData = Omit<Event, 'attendeeCount' | 'isAttending'>;

function dateValue(value: string): number {
  const time = Date.parse(value);
  const day = value.slice(0, 10);
  const midnight = Date.parse(`${day}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value) ||
      !Number.isFinite(time) || !Number.isFinite(midnight) ||
      new Date(midnight).toISOString().slice(0, 10) !== day) {
    throw new ServiceError('INVALID_INPUT', 'Usa una fecha ISO 8601 con zona horaria.');
  }
  return time;
}

function normalizeEvent(input: CreateEventInput) {
  const title = input.title.trim();
  const description = input.description.trim();
  const category = input.category.trim();
  const location = input.location.trim();
  if (!title || !description || !category || !location) {
    throw new ServiceError('INVALID_INPUT', 'Completa el título, descripción, categoría y lugar.');
  }

  const start = dateValue(input.startsAt);
  const end = input.endsAt == null ? null : dateValue(input.endsAt);
  if (end !== null && end <= start) {
    throw new ServiceError('INVALID_INPUT', 'La fecha de término debe ser posterior al inicio.');
  }

  const coordinates = input.coordinates ?? null;
  if (coordinates && (
    !Number.isFinite(coordinates.latitude) || Math.abs(coordinates.latitude) > 90 ||
    !Number.isFinite(coordinates.longitude) || Math.abs(coordinates.longitude) > 180
  )) {
    throw new ServiceError('INVALID_INPUT', 'Las coordenadas están fuera de rango.');
  }

  return {
    title, description, category, location,
    startsAt: new Date(start).toISOString(),
    endsAt: end === null ? null : new Date(end).toISOString(),
    coordinates: coordinates && { ...coordinates },
    photoPath: input.photoPath ?? null,
  };
}

function normalizeSearch(value: string): string {
  return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function createMockEvents(
  getUserId: () => string | null,
  requireUserId: () => string,
  getOwnedImageUrl: (path: string, ownerId: string) => string,
): EventRepository {
  const now = new Date().toISOString();
  const sample: EventData = {
    id: 'mock-event-1',
    ownerId: demoOrganizerId,
    title: 'Encuentro de tecnología',
    description: 'Conversaciones y demostraciones de proyectos móviles.',
    category: 'Tecnología',
    location: 'Santiago',
    coordinates: null,
    startsAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    endsAt: null,
    photoPath: null,
    photoUrl: null,
    createdAt: now,
    updatedAt: now,
  };
  const events = new Map<string, EventData>([[sample.id, sample]]);
  const attendees = new Map<string, Set<string>>();
  let nextEventId = 2;

  function toEvent(event: EventData, userId: string | null): Event {
    const eventAttendees = attendees.get(event.id);
    return {
      ...event,
      coordinates: event.coordinates && { ...event.coordinates },
      attendeeCount: eventAttendees?.size ?? 0,
      isAttending: userId !== null && (eventAttendees?.has(userId) ?? false),
    };
  }

  function find(eventId: string): EventData {
    const event = events.get(eventId);
    if (!event) throw new ServiceError('NOT_FOUND', 'El evento no existe.');
    return event;
  }

  function findOwned(eventId: string, userId: string): EventData {
    const event = find(eventId);
    if (event.ownerId !== userId) {
      throw new ServiceError('FORBIDDEN', 'Solo el propietario puede modificar el evento.');
    }
    return event;
  }

  function list(
    filters: EventFilters = {},
    userId: string | null,
    include: (event: EventData) => boolean = () => true,
  ) {
    const { page = 1, pageSize = 20 } = filters;
    const offset = (page - 1) * pageSize;
    if (!Number.isSafeInteger(page) || page < 1 ||
        !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100 ||
        !Number.isSafeInteger(offset + pageSize)) {
      throw new ServiceError('INVALID_INPUT', 'Usa una página positiva y un tamaño entre 1 y 100.');
    }

    const search = normalizeSearch(filters.search ?? '');
    const category = normalizeSearch(filters.category ?? '');
    const from = filters.startsFrom === undefined ? -Infinity : dateValue(filters.startsFrom);
    const before = filters.startsBefore === undefined ? Infinity : dateValue(filters.startsBefore);
    if (from >= before) throw new ServiceError('INVALID_INPUT', 'El rango de fechas debe ser creciente.');

    const matching = [...events.values()].filter((event) =>
      include(event) &&
      (!category || normalizeSearch(event.category) === category) &&
      (!search || [event.title, event.description, event.location].some(
        (value) => normalizeSearch(value).includes(search),
      )) &&
      Date.parse(event.startsAt) >= from && Date.parse(event.startsAt) < before,
    );
    matching.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id));

    return {
      items: matching.slice(offset, offset + pageSize).map((event) => toEvent(event, userId)),
      page,
      pageSize,
      total: matching.length,
      hasNextPage: offset + pageSize < matching.length,
    };
  }

  return {
    async list(filters) {
      return list(filters, getUserId());
    },
    async getById(eventId) {
      const event = events.get(eventId);
      return event ? toEvent(event, getUserId()) : null;
    },
    async listCreatedByMe(filters) {
      const userId = requireUserId();
      return list(filters, userId, (event) => event.ownerId === userId);
    },
    async listAttending(filters) {
      const userId = requireUserId();
      return list(filters, userId, (event) => attendees.get(event.id)?.has(userId) ?? false);
    },
    async create(input) {
      const ownerId = requireUserId();
      const data = normalizeEvent(input);
      const photoUrl = data.photoPath === null ? null : getOwnedImageUrl(data.photoPath, ownerId);
      const timestamp = new Date().toISOString();
      const event = {
        ...data, photoUrl, ownerId,
        id: `mock-event-${nextEventId++}`,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      events.set(event.id, event);
      return toEvent(event, ownerId);
    },
    async update(eventId, input) {
      const userId = requireUserId();
      const original = findOwned(eventId, userId);
      // El valor undefined equivale a omitir el campo. null borra los campos opcionales.
      const data = normalizeEvent({
        title: input.title ?? original.title,
        description: input.description ?? original.description,
        category: input.category ?? original.category,
        location: input.location ?? original.location,
        startsAt: input.startsAt ?? original.startsAt,
        endsAt: input.endsAt === undefined ? original.endsAt : input.endsAt,
        coordinates: input.coordinates === undefined ? original.coordinates : input.coordinates,
        photoPath: input.photoPath === undefined ? original.photoPath : input.photoPath,
      });
      const photoUrl = data.photoPath === null ? null : getOwnedImageUrl(data.photoPath, userId);
      const event = { ...original, ...data, photoUrl, updatedAt: new Date().toISOString() };
      events.set(eventId, event);
      return toEvent(event, userId);
    },
    async delete(eventId) {
      findOwned(eventId, requireUserId());
      events.delete(eventId);
      attendees.delete(eventId);
    },
    async attend(eventId) {
      const userId = requireUserId();
      const event = find(eventId);
      const eventAttendees = attendees.get(eventId) ?? new Set<string>();
      eventAttendees.add(userId);
      attendees.set(eventId, eventAttendees);
      return toEvent(event, userId);
    },
    async cancelAttendance(eventId) {
      const userId = requireUserId();
      const event = find(eventId);
      attendees.get(eventId)?.delete(userId);
      return toEvent(event, userId);
    },
  };
}
