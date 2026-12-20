import type { SupabaseClient } from '@supabase/supabase-js';
import { ServiceError } from '../../contracts';
import type { Event, EventFilters, EventRepository, UpdateEventInput } from '../../contracts';
import { requireUserId } from './auth';
import type { AttendanceSummary, Database, EventRow, EventUpdate } from './database';
import { translateError } from './errors';
import { signPhotoPaths } from './photos';

const uuidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

function validateId(id: string) {
  if (!uuidPattern.test(id)) throw new ServiceError('INVALID_INPUT', 'El identificador del evento no es válido.');
}

function isoDate(value: string): string {
  const day = value.slice(0, 10);
  const midnight = Date.parse(`${day}T00:00:00Z`);
  const timestamp = Date.parse(value);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value) ||
      !Number.isFinite(timestamp) || !Number.isFinite(midnight) ||
      new Date(midnight).toISOString().slice(0, 10) !== day) {
    throw new ServiceError('INVALID_INPUT', 'Usa una fecha ISO 8601 con zona horaria.');
  }
  return new Date(timestamp).toISOString();
}

function eventFields(input: UpdateEventInput): EventUpdate {
  const fields: EventUpdate = {};
  for (const field of ['title', 'description', 'category', 'location'] as const) {
    const value = input[field];
    if (value === undefined) continue;
    const trimmed = value.trim();
    if (!trimmed) throw new ServiceError('INVALID_INPUT', 'Completa el título, descripción, categoría y lugar.');
    fields[field] = trimmed;
  }
  if (input.startsAt !== undefined) fields.starts_at = isoDate(input.startsAt);
  if (input.endsAt !== undefined) fields.ends_at = input.endsAt === null ? null : isoDate(input.endsAt);
  if (input.coordinates !== undefined) {
    const { latitude, longitude } = input.coordinates ?? { latitude: null, longitude: null };
    if (latitude !== null && (!Number.isFinite(latitude) || Math.abs(latitude) > 90) ||
        longitude !== null && (!Number.isFinite(longitude) || Math.abs(longitude) > 180)) {
      throw new ServiceError('INVALID_INPUT', 'Las coordenadas están fuera de rango.');
    }
    fields.latitude = latitude;
    fields.longitude = longitude;
  }
  if (input.photoPath !== undefined) fields.photo_path = input.photoPath;
  return fields;
}

function toEvent(
  row: EventRow,
  attendance: AttendanceSummary | undefined,
  urls: Map<string, string>,
): Event {
  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    description: row.description,
    category: row.category,
    location: row.location,
    coordinates: row.latitude === null || row.longitude === null ? null : {
      latitude: row.latitude,
      longitude: row.longitude,
    },
    startsAt: new Date(row.starts_at).toISOString(),
    endsAt: row.ends_at === null ? null : new Date(row.ends_at).toISOString(),
    photoPath: row.photo_path,
    photoUrl: row.photo_path === null ? null : urls.get(row.photo_path) ?? null,
    attendeeCount: attendance?.attendee_count ?? 0,
    isAttending: attendance?.is_attending ?? false,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

// Los valores se tratan como texto, incluso si incluyen sintaxis de regex o PostgREST.
function literalPattern(value: string): string {
  return value.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}

function quotedFilter(value: string): string {
  return '"' + value.replace(/[\\"]/g, '\\$&') + '"';
}

export function createSupabaseEvents(client: SupabaseClient<Database>): EventRepository {
  async function getAttendance(rows: EventRow[]) {
    if (rows.length === 0) return new Map<string, AttendanceSummary>();
    const { data, error } = await client.rpc('event_attendance_summary', {
      event_ids: rows.map(({ id }) => id),
    });
    if (error) throw translateError(error, 'No se pudo consultar la asistencia.');
    return new Map(data.map((summary) => [summary.event_id, summary]));
  }

  async function enrich(rows: EventRow[]) {
    const [attendance, urls] = await Promise.all([
      getAttendance(rows),
      signPhotoPaths(client, rows.flatMap((row) => row.photo_path ? [row.photo_path] : [])),
    ]);
    return rows.map((row) => toEvent(row, attendance.get(row.id), urls));
  }

  async function getRow(eventId: string) {
    validateId(eventId);
    const { data, error } = await client.from('events').select('*').eq('id', eventId).maybeSingle();
    if (error) throw translateError(error, 'No se pudo consultar el evento.');
    return data;
  }

  async function requireEvent(eventId: string, ownerId?: string) {
    const row = await getRow(eventId);
    if (!row) throw new ServiceError('NOT_FOUND', 'El evento no existe.');
    if (ownerId && row.owner_id !== ownerId) {
      throw new ServiceError('FORBIDDEN', 'Solo el propietario puede modificar el evento.');
    }
    return row;
  }

  async function list(scope: 'all' | 'created' | 'attending', filters: EventFilters = {}) {
    const userId = await requireUserId(client);
    const { page = 1, pageSize = 20 } = filters;
    const offset = (page - 1) * pageSize;
    if (!Number.isSafeInteger(page) || page < 1 ||
        !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100 ||
        !Number.isSafeInteger(offset + pageSize)) {
      throw new ServiceError('INVALID_INPUT', 'Usa una página positiva y un tamaño entre 1 y 100.');
    }

    const from = filters.startsFrom === undefined ? undefined : isoDate(filters.startsFrom);
    const before = filters.startsBefore === undefined ? undefined : isoDate(filters.startsBefore);
    if (from && before && from >= before) {
      throw new ServiceError('INVALID_INPUT', 'El rango de fechas debe ser creciente.');
    }

    const query = scope === 'attending'
      ? client.from('events').select('*,event_attendees!inner()', { count: 'exact' })
          .eq('event_attendees.user_id', userId)
      : client.from('events').select('*', { count: 'exact' });
    if (scope === 'created') query.eq('owner_id', userId);

    const search = filters.search?.trim();
    if (search) {
      const pattern = quotedFilter(literalPattern(search));
      query.or(['title', 'description', 'location'].map((column) => `${column}.imatch.${pattern}`).join(','));
    }
    const category = filters.category?.trim();
    if (category) query.filter('category', 'imatch', `^${literalPattern(category)}$`);
    if (from) query.gte('starts_at', from);
    if (before) query.lt('starts_at', before);

    const { data, count, error } = await query
      .order('starts_at').order('id').range(offset, offset + pageSize - 1);
    if (error?.code === 'PGRST103' && offset > 0) {
      const firstRow = await query.range(0, 0);
      if (firstRow.error) throw translateError(firstRow.error, 'No se pudo contar los eventos.');
      return { items: [], page, pageSize, total: firstRow.count ?? 0, hasNextPage: false };
    }
    if (error) throw translateError(error, 'No se pudo listar los eventos.');
    const total = count ?? 0;
    return { items: await enrich(data), page, pageSize, total, hasNextPage: offset + pageSize < total };
  }

  return {
    list: (filters) => list('all', filters),
    listCreatedByMe: (filters) => list('created', filters),
    listAttending: (filters) => list('attending', filters),
    async getById(eventId) {
      await requireUserId(client);
      const row = await getRow(eventId);
      return row ? (await enrich([row]))[0] : null;
    },
    async create(input) {
      const ownerId = await requireUserId(client);
      const fields = eventFields(input);
      const { data, error } = await client.from('events').insert({
        ...fields,
        owner_id: ownerId,
        title: input.title.trim(),
        description: input.description.trim(),
        category: input.category.trim(),
        location: input.location.trim(),
        starts_at: isoDate(input.startsAt),
      }).select().single();
      if (error) throw translateError(error, 'No se pudo crear el evento.');
      const urls = await signPhotoPaths(client, data.photo_path ? [data.photo_path] : []);
      return toEvent(data, undefined, urls);
    },
    async update(eventId, input) {
      const ownerId = await requireUserId(client);
      const row = await requireEvent(eventId, ownerId);
      const fields = eventFields(input);
      if (Object.keys(fields).length === 0) return (await enrich([row]))[0];
      const attendance = await getAttendance([row]);
      const { data, error } = await client.from('events').update(fields)
        .eq('id', eventId).eq('owner_id', ownerId).select().maybeSingle();
      if (error) throw translateError(error, 'No se pudo editar el evento.');
      if (!data) throw new ServiceError('NOT_FOUND', 'El evento ya no existe.');
      const urls = await signPhotoPaths(client, data.photo_path ? [data.photo_path] : []);
      return toEvent(data, attendance.get(eventId), urls);
    },
    async delete(eventId) {
      const ownerId = await requireUserId(client);
      await requireEvent(eventId, ownerId);
      const { data, error } = await client.from('events').delete()
        .eq('id', eventId).eq('owner_id', ownerId).select('id').maybeSingle();
      if (error) throw translateError(error, 'No se pudo borrar el evento.');
      if (!data) throw new ServiceError('NOT_FOUND', 'El evento ya no existe.');
    },
    async attend(eventId) {
      const userId = await requireUserId(client);
      validateId(eventId);
      const { error } = await client.from('event_attendees').upsert(
        { event_id: eventId, user_id: userId },
        { onConflict: 'event_id,user_id', ignoreDuplicates: true },
      );
      if (error) throw translateError(error, 'No se pudo registrar la asistencia.');
      return (await enrich([await requireEvent(eventId)]))[0];
    },
    async cancelAttendance(eventId) {
      const userId = await requireUserId(client);
      validateId(eventId);
      const { error } = await client.from('event_attendees').delete()
        .eq('event_id', eventId).eq('user_id', userId);
      if (error) throw translateError(error, 'No se pudo cancelar la asistencia.');
      return (await enrich([await requireEvent(eventId)]))[0];
    },
  };
}
