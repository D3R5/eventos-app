const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { createTestClient } = require('../harness.cjs');
const { translateError } = require('../../../.expo/diego-tests/build/services/supabase/errors');
const { ServiceError } = require('../../../.expo/diego-tests/build/contracts');

const owner = randomUUID();
const eventId = randomUUID();
const email = 'persona@example.test';
const testPassword = randomUUID();
const startsAt = '2032-03-01T09:00:00-03:00';
const eventInput = { title: ' Taller ', description: ' Práctica ', location: ' Santiago ',
  category: ' Tecnología ', startsAt };

function setup({ authError, databaseError, foreignOwner, signedPath } = {}) {
  const user = { id: owner, email, aud: 'authenticated', user_metadata: { display_name: ' Persona ' } };
  const token = [
    Buffer.from('{}').toString('base64url'),
    Buffer.from(JSON.stringify({ sub: owner, exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url'),
    randomUUID(),
  ].join('.');
  const session = { access_token: token, refresh_token: randomUUID(), token_type: 'bearer', expires_in: 3600, user };
  const row = {
    id: eventId, owner_id: foreignOwner ?? owner, title: 'Taller', description: 'Práctica',
    location: 'Santiago', category: 'Tecnología', starts_at: startsAt, ends_at: null,
    latitude: -33.45, longitude: -70.66, created_at: startsAt, updated_at: startsAt,
    photo_path: signedPath ?? null,
  };
  const calls = [];
  const client = createTestClient('https://test.invalid', randomUUID(), {
    fetch(input, init) {
      const url = new URL(input);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(init.body) : undefined;
      const headers = new Headers(init?.headers);
      calls.push({ url, method, body, headers });
      const json = (payload, status = 200, extra = {}) => new Response(JSON.stringify(payload), {
        status, headers: { 'content-type': 'application/json', ...extra },
      });
      if (url.pathname.endsWith('/signup')) return json(user);
      if (url.pathname.endsWith('/token')) return authError
        ? json({ code: authError, message: 'fixture' }, 400, { 'x-supabase-api-version': '2024-01-01' })
        : json(session);
      if (url.pathname.endsWith('/logout')) return new Response(null, { status: 204 });
      if (url.pathname.endsWith('/event_attendance_summary')) {
        return json([{ event_id: eventId, attendee_count: 2, is_attending: true }]);
      }
      if (url.pathname.includes('/object/sign/')) {
        return json([{ path: signedPath, signedURL: '/fixture/image.png' }]);
      }
      if (databaseError) return json({ code: databaseError, message: 'fixture' }, 409);
      if (method === 'POST') return json(row, 201);
      if (method === 'PATCH') return json([{ ...row, ...body }]);
      if (url.searchParams.get('offset') === '4') return json({ code: 'PGRST103' }, 416);
      return json([row], 200, { 'content-range': '0-0/1' });
    },
  });
  return { ...client, calls, login: () => client.auth.login({ email: ' PERSONA@example.test ', password: testPassword }) };
}

test('U01 traduce Auth, PostgreSQL y Storage sin exponer errores internos', () => {
  for (const [backend, expected] of [
    [{ code: 'email_not_confirmed' }, 'UNAUTHENTICATED'],
    [{ code: 'invalid_credentials' }, 'INVALID_CREDENTIALS'],
    [{ code: '42501' }, 'FORBIDDEN'],
    [{ code: '23505' }, 'CONFLICT'],
    [{ code: '23503' }, 'NOT_FOUND'],
    [{ code: '23514' }, 'INVALID_INPUT'],
    [{ statusCode: '413' }, 'INVALID_INPUT'],
  ]) {
    const error = translateError(backend, 'fallo operativo');
    assert.ok(error instanceof ServiceError);
    assert.equal(error.code, expected);
  }
  assert.equal(translateError({}, 'fallo operativo').message, 'fallo operativo');
});

test('U02 registro valida datos, normaliza y admite confirmación de correo', async () => {
  const { auth, calls } = setup();
  await assert.rejects(auth.register({ email: 'invalido', displayName: ' ', password: 'x' }), { code: 'INVALID_INPUT' });
  assert.equal(calls.length, 0);
  const registration = await auth.register({ email: ' PERSONA@example.test ', displayName: ' Persona ',
    password: testPassword });
  assert.equal(registration.session, null);
  assert.deepEqual(registration.user, { id: owner, email, displayName: 'Persona' });
  assert.equal(calls[0].body.email, email);
  assert.equal(calls[0].body.data.display_name, 'Persona');
});

test('U03 login mapea el usuario y transforma un correo sin confirmar', async () => {
  const ok = setup();
  assert.deepEqual((await ok.login()).user, { id: owner, email, displayName: 'Persona' });
  await ok.auth.logout();
  assert.equal(await ok.auth.getSession(), null);
  const unconfirmed = setup({ authError: 'email_not_confirmed' });
  await assert.rejects(unconfirmed.login(), { code: 'UNAUTHENTICATED' });
});

test('U04 repositorio real rechaza ausencia de sesión y entradas inválidas antes de REST', async () => {
  const { events, login, calls } = setup();
  await assert.rejects(events.list(), { code: 'UNAUTHENTICATED' });
  await login();
  await assert.rejects(events.list({ page: 0 }), { code: 'INVALID_INPUT' });
  await assert.rejects(events.list({ pageSize: 101 }), { code: 'INVALID_INPUT' });
  await assert.rejects(events.list({ startsFrom: startsAt, startsBefore: startsAt }), { code: 'INVALID_INPUT' });
  await assert.rejects(events.create({ ...eventInput, startsAt: '2032-02-30T00:00:00Z' }), { code: 'INVALID_INPUT' });
  await assert.rejects(events.create({ ...eventInput, coordinates: { latitude: 100, longitude: 0 } }), { code: 'INVALID_INPUT' });
  await assert.rejects(events.getById('invalido'), { code: 'INVALID_INPUT' });
  assert.equal(calls.filter(({ url }) => url.pathname.includes('/rest/')).length, 0);
});

test('U05 repositorio mapea UTC, GPS, totales y URL y serializa cambios parciales', async () => {
  const signedPath = owner + '/' + randomUUID() + '.png';
  const { events, login, calls } = setup({ signedPath });
  await login();
  const detail = await events.getById(eventId);
  assert.deepEqual(detail.coordinates, { latitude: -33.45, longitude: -70.66 });
  assert.equal(detail.startsAt, '2032-03-01T12:00:00.000Z');
  assert.equal(detail.attendeeCount, 2);
  assert.equal(detail.isAttending, true);
  assert.equal(detail.photoPath, signedPath);
  assert.ok(detail.photoUrl);
  await events.create(eventInput);
  const create = calls.find(({ method, url }) => method === 'POST' && url.pathname.endsWith('/events'));
  assert.equal(create.body.owner_id, owner);
  assert.equal(create.body.title, 'Taller');
  assert.equal(create.body.starts_at, '2032-03-01T12:00:00.000Z');
  const updated = await events.update(eventId, { coordinates: null, photoPath: null });
  assert.equal(updated.coordinates, null);
  assert.equal(updated.photoUrl, null);
  assert.deepEqual(calls.find(({ method }) => method === 'PATCH').body,
    { latitude: null, longitude: null, photo_path: null });
});

test('U06 filtros escapan sintaxis de búsqueda y recuperan el total fuera de rango', async () => {
  const { events, login, calls } = setup();
  await login();
  await events.list({ search: 'a, "b" .*', category: 'A+B' });
  const query = calls.find(({ url }) => url.searchParams.has('or')).url.searchParams;
  assert.ok(query.get('or').includes('title.imatch."'));
  assert.ok(query.get('or').includes('\\"'));
  assert.equal(query.get('category'), 'imatch.^A\\+B$');
  assert.deepEqual(await events.list({ page: 5, pageSize: 1 }),
    { items: [], page: 5, pageSize: 1, total: 1, hasNextPage: false });
});

test('U07 las mutaciones ajenas se bloquean y los conflictos de REST se traducen', async () => {
  const foreign = setup({ foreignOwner: randomUUID() });
  await foreign.login();
  await assert.rejects(foreign.events.update(eventId, { title: 'Cambio' }), { code: 'FORBIDDEN' });
  await assert.rejects(foreign.events.delete(eventId), { code: 'FORBIDDEN' });
  assert.ok(!foreign.calls.some(({ method }) => ['DELETE', 'PATCH'].includes(method)));
  const conflict = setup({ databaseError: '23505' });
  await conflict.login();
  await assert.rejects(conflict.events.create(eventInput), { code: 'CONFLICT' });
});

test('U08 Storage valida sesión, esquema de URI y MIME', async () => {
  const { photos, login, calls } = setup();
  await assert.rejects(photos.uploadEventImage({ uri: 'file:///test.png', mimeType: 'image/png' }), { code: 'UNAUTHENTICATED' });
  await login();
  await assert.rejects(photos.uploadEventImage({ uri: 'https://test.invalid/a', mimeType: 'image/png' }), { code: 'INVALID_INPUT' });
  await assert.rejects(photos.uploadEventImage({ uri: 'file:///test.pdf', mimeType: 'application/pdf' }), { code: 'INVALID_INPUT' });
  assert.ok(!calls.some(({ url }) => url.pathname.startsWith('/storage/')));
});
