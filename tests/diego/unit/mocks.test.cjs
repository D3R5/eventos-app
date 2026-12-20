const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const test = require('node:test');
const { createMockAuth } = require('../../../.expo/diego-tests/build/services/mock/auth');
const { createMockStorage } = require('../../../.expo/diego-tests/build/services/mock/storage');
const { createMockEvents } = require('../../../.expo/diego-tests/build/services/mock/events');

function fixture() {
  const { auth, requireUserId, getUserId } = createMockAuth();
  const { storage, getOwnedImageUrl } = createMockStorage(requireUserId);
  const events = createMockEvents(getUserId, requireUserId, getOwnedImageUrl);
  const register = (name) => auth.register({
    displayName: name,
    email: name + '-' + randomUUID() + '@example.test',
    password: randomUUID(),
  });
  return { auth, storage, events, register };
}

const input = { title: ' Prueba móvil ', description: ' Evento ', category: ' Tecnología ',
  location: ' Santiago ', startsAt: '2032-03-01T12:00:00Z' };

test('M01 los mocks arrancan con datos aislados y mantienen la sesión y su suscripción', async () => {
  const { auth, events, register } = fixture();
  assert.equal((await events.list()).total, 1);
  assert.equal(await auth.getSession(), null);
  const changes = [];
  const unsubscribe = auth.subscribeToSession((session) => changes.push(session?.user.id ?? null));
  const { user, session } = await register('organizador');
  assert.equal(session.user.id, user.id);
  await auth.logout();
  unsubscribe();
  assert.deepEqual(changes, [user.id, null]);
  assert.equal(await fixture().auth.getSession(), null);
});

test('M02 CRUD, búsquedas sin tildes, filtros y paginación funcionan en memoria', async () => {
  const { events, register } = fixture();
  await register('organizador');
  const event = await events.create(input);
  assert.equal(event.title, 'Prueba móvil');
  assert.equal((await events.list({ search: 'PRUEBA MOVIL', category: 'tecnologia', pageSize: 1 })).items[0].id, event.id);
  assert.equal((await events.listCreatedByMe()).total, 1);
  assert.equal((await events.update(event.id, { location: 'Valparaíso' })).location, 'Valparaíso');
  await events.delete(event.id);
  assert.equal(await events.getById(event.id), null);
});

test('M03 fotos, permisos de propietario y asistencia idempotente se conservan', async () => {
  const { events, storage, register } = fixture();
  await register('organizador');
  const photo = await storage.uploadEventImage({ uri: 'file:///test.png', mimeType: 'image/png' });
  const event = await events.create({ ...input, photoPath: photo.path });
  assert.equal(event.photoUrl, photo.url);
  await register('asistente');
  await assert.rejects(events.delete(event.id), { code: 'FORBIDDEN' });
  await assert.rejects(events.create({ ...input, photoPath: photo.path }), { code: 'FORBIDDEN' });
  await events.attend(event.id);
  assert.equal((await events.attend(event.id)).attendeeCount, 1);
  assert.equal((await events.listAttending()).total, 1);
  await events.cancelAttendance(event.id);
  assert.equal((await events.cancelAttendance(event.id)).attendeeCount, 0);
});
