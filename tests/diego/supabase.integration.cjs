const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createTestClient } = require('./harness.cjs');

const anonymousOnly = process.argv.includes('--anon');
const registrationOnly = process.argv.includes('--registro');
const mode = anonymousOnly ? 'anonimo' : registrationOnly ? 'registro' : 'dos-usuarios';
const marker = 'diego-f4-' + randomUUID();
const testDirectory = '.expo/diego-tests';
const output = { mode, marker, checks: [], eventIds: [], photoPaths: [] };
const ownerEmail = 'propietario@example.com';
const attendeeEmail = 'asistente@example.com';
const bucket = 'event-photos';
const image = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64',
);

function saveReport() {
  fs.mkdirSync(testDirectory, { recursive: true });
  const report = JSON.stringify(output, null, 2) + '\n';
  fs.writeFileSync(path.join(testDirectory, mode + '.json'), report);
  return report;
}

class CheckError extends Error {}
function expect(condition, reason) {
  if (!condition) throw new CheckError(reason);
}

async function step(id, run) {
  if (!run) {
    output.checks.push({ id, state: 'pendiente' });
    return false;
  }
  try {
    const evidence = await run();
    output.checks.push({ id, state: 'aprobada', ...(evidence && { evidence }) });
    return true;
  } catch (error) {
    const code = ['INVALID_INPUT', 'INVALID_CREDENTIALS', 'UNAUTHENTICATED', 'FORBIDDEN',
      'NOT_FOUND', 'CONFLICT'].includes(error?.code) ? error.code : undefined;
    output.checks.push({ id, state: 'fallida',
      reason: error instanceof CheckError ? error.message : code ?? 'Error de la operación' });
    return false;
  }
}

function noRowsOrDenied(response) {
  return response.error?.code === '42501' ||
    (!response.error && Array.isArray(response.data) && response.data.length === 0);
}

async function forbidden(run) {
  try { await run(); } catch (error) {
    expect(error.code === 'FORBIDDEN', 'El repositorio debe devolver FORBIDDEN');
    return;
  }
  expect(false, 'El repositorio permitió la operación ajena');
}

async function readLocalInput() {
  let body = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) body += chunk;
  return JSON.parse(body);
}

async function main() {
  saveReport();
  const names = ['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'];
  const local = require('@expo/env').parseEnv(fs.readFileSync('.env.local', 'utf8'));
  const url = new URL(local[names[0]]?.trim());
  const key = local[names[1]]?.trim();
  expect(url.protocol === 'https:' && /^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname) &&
    !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash &&
    /^sb_publishable_[\w-]+$/.test(key ?? ''), 'Se requiere la URL HTTPS del proyecto y su clave publicable');

  const possiblePhotos = new Set();
  const request = async (input, init = {}) => {
    const target = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
    expect(target.origin === url.origin, 'Origen inesperado');
    const objectPrefix = '/storage/v1/object/' + bucket + '/';
    if (init.method === 'POST' && target.pathname.startsWith(objectPrefix)) {
      possiblePhotos.add(decodeURIComponent(target.pathname.slice(objectPrefix.length)));
      output.photoPaths = [...possiblePhotos];
      saveReport();
    }
    return fetch(input, { ...init, redirect: 'error', signal: AbortSignal.timeout(12000) });
  };
  const client = (values) => createTestClient(url.origin, key, { fetch: request, values });
  const anon = client();

  if (registrationOnly) {
    await step('I16-registro-real', async () => {
      const input = await readLocalInput();
      const email = input.email?.trim().toLowerCase();
      expect(email && ![ownerEmail, attendeeEmail].includes(email), 'Usa un correo temporal distinto de las cuentas existentes');
      try {
        const result = await anon.auth.register({ email, password: input.password, displayName: marker });
        output.registrationUserId = result.user.id;
        expect(result.user.displayName === marker, 'El registro no devolvió el perfil temporal esperado');
        if (result.session) {
          const profile = await anon.sdk.from('profiles').select('display_name').eq('id', result.user.id).single();
          expect(!profile.error && profile.data.display_name === marker, 'El perfil temporal no se generó');
        }
        return { confirmationRequired: result.session === null, manualAccountCleanupRequired: true };
      } finally {
        delete input.password;
        await anon.auth.logout();
      }
    });
    return;
  }

  await step('I01-conexion-y-acceso-anonimo', async () => {
    const settings = await request(url.origin + '/auth/v1/settings', { headers: { apikey: key } });
    expect(settings.status === 200, 'Auth no respondió con HTTP 200');
    const responses = await Promise.all([
      anon.sdk.from('profiles').select('id').limit(1),
      anon.sdk.from('events').select('id').limit(1),
      anon.sdk.from('event_attendees').select('event_id').limit(1),
      anon.sdk.rpc('event_attendance_summary', { event_ids: [] }),
    ]);
    expect(responses.every(({ error, status }) => error?.code === '42501' && [401, 403].includes(status)),
      'Las tablas y el RPC deben rechazar al rol anónimo con 42501');
    return { auth: settings.status, protected: responses.map(({ status }) => status) };
  });
  if (anonymousOnly) return;

  const passwords = await readLocalInput();
  expect([ownerEmail, attendeeEmail].every((email) => typeof passwords[email] === 'string' && passwords[email].length),
    'Faltan las contraseñas locales de las dos cuentas');

  const owner = client();
  const attendee = client();
  let a, b, first, second, photo;
  let imageFile;
  try {
    const signedIn = await step('I02-login-y-perfiles', async () => {
      const sessionA = await owner.auth.login({ email: ownerEmail, password: passwords[ownerEmail] });
      a = sessionA.user.id;
      const sessionB = await attendee.auth.login({ email: attendeeEmail, password: passwords[attendeeEmail] });
      b = sessionB.user.id;
      expect(a !== b, 'Se requieren dos usuarios distintos');
      for (const [account, id] of [[owner, a], [attendee, b]]) {
        const response = await account.sdk.from('profiles').select('id,display_name').limit(2);
        expect(!response.error && response.data.length === 1 && response.data[0].id === id, 'Cada cuenta debe ver solo su perfil');
      }
    });
    delete passwords[ownerEmail];
    delete passwords[attendeeEmail];
    await step('I03-persistencia-y-renovacion', a && (async () => {
      const restored = client(owner.values);
      expect((await restored.auth.getSession())?.user.id === a, 'La sesión persistida no se restauró');
      const previous = (await restored.sdk.auth.getSession()).data.session;
      const renewed = await restored.sdk.auth.refreshSession();
      expect(!renewed.error && renewed.data.session?.user.id === a &&
        renewed.data.session.refresh_token !== previous?.refresh_token,
      'Auth no renovó la sesión y rotó el refresh token');
      const current = await owner.sdk.auth.getUser();
      expect(!current.error && current.data.user.id === a, 'El cliente original no leyó la sesión renovada');
    }));
    if (!signedIn) {
      for (const id of integrationSteps) await step(id);
      return;
    }

    const input = { title: marker + ' (a.*)', description: marker, category: marker,
      location: 'Santiago', startsAt: '2032-03-02T20:00:00Z' };
    const created = await step('I04-crear-y-consultar-eventos', async () => {
      first = await owner.events.create({ ...input, coordinates: { latitude: -33.45, longitude: -70.66 } });
      output.eventIds.push(first.id);
      saveReport();
      second = await owner.events.create({ ...input, title: marker + ' segundo', startsAt: '2032-03-03T20:00:00Z' });
      output.eventIds.push(second.id);
      saveReport();
      const detail = await attendee.events.getById(first.id);
      expect(detail?.ownerId === a && detail.coordinates?.latitude === -33.45 &&
        detail.startsAt === '2032-03-02T20:00:00.000Z', 'Detalle o mapeo de evento incorrecto');
    });
    await step('I05-busqueda-filtros-y-paginacion', created && (async () => {
      const literal = await attendee.events.list({ search: '(a.*)', category: marker });
      expect(literal.total === 1 && literal.items[0]?.id === first.id, 'La búsqueda literal debe devolver un evento');
      const filters = { search: marker.toUpperCase(), category: marker.toUpperCase(), pageSize: 1 };
      const page1 = await owner.events.listCreatedByMe(filters);
      const page2 = await owner.events.listCreatedByMe({ ...filters, page: 2 });
      const page3 = await owner.events.listCreatedByMe({ ...filters, page: 3 });
      expect(page1.total === 2 && page1.hasNextPage && page1.items[0]?.id === first.id &&
        page2.total === 2 && !page2.hasNextPage && page2.items[0]?.id === second.id &&
        page3.items.length === 0 && page3.total === 2, 'Orden o paginación incorrectos');
      const range = await attendee.events.list({ category: marker, startsFrom: input.startsAt,
        startsBefore: '2032-03-03T20:00:00Z' });
      expect(range.total === 1 && range.items[0]?.id === first.id, 'Rango de fechas incorrecto');
    }));
    await step('I06-edicion-y-validaciones-sql', first && (async () => {
      const edited = await owner.events.update(first.id, { location: 'Valparaíso', coordinates: null });
      expect(edited.location === 'Valparaíso' && edited.coordinates === null, 'Edición parcial incorrecta');
      const validation = await owner.sdk.from('events').update({ latitude: -33.45 }).eq('id', first.id);
      expect(validation.error?.code === '23514', 'PostgreSQL debe rechazar coordenadas incompletas');
    }));
    const attended = await step('I07-asistencia-idempotente', first && (async () => {
      const repeated = await Promise.all([attendee.events.attend(first.id), attendee.events.attend(first.id)]);
      expect(repeated.every((event) => event.isAttending && event.attendeeCount === 1), 'El total debe seguir en uno');
      const rows = await attendee.sdk.from('event_attendees').select('event_id').eq('event_id', first.id);
      const listed = await attendee.events.listAttending({ category: marker });
      expect(!rows.error && rows.data.length === 1 && listed.items[0]?.id === first.id, 'La asistencia debe aparecer una sola vez');
    }));
    await step('I08-impedir-edicion-borrado-y-traspaso', first && (async () => {
      await forbidden(() => attendee.events.update(first.id, { location: 'Ajeno' }));
      await forbidden(() => attendee.events.delete(first.id));
      expect(noRowsOrDenied(await attendee.sdk.from('events').update({ location: 'Ajeno' }).eq('id', first.id).select('id')),
        'RLS permitió editar un evento ajeno');
      expect(noRowsOrDenied(await attendee.sdk.from('events').delete().eq('id', first.id).select('id')),
        'RLS permitió eliminar un evento ajeno');
      expect((await owner.sdk.from('events').update({ owner_id: b }).eq('id', first.id)).error?.code === '42501',
        'El propietario pudo transferir el evento');
      expect((await owner.events.getById(first.id))?.ownerId === a, 'El dueño del evento cambió');
    }));
    await step('I09-impedir-cambios-en-perfil-y-asistencia-ajenos', attended && (async () => {
      // Un valor nulo activa NOT NULL si el filtro RLS fallara, sin cambiar la cuenta existente.
      const profile = await attendee.sdk.from('profiles').update({ display_name: null }).eq('id', a).select('id');
      expect(noRowsOrDenied(profile), 'El perfil ajeno alcanzó la operación UPDATE');
      const ownView = await owner.sdk.from('event_attendees').select('event_id').eq('event_id', first.id);
      expect(!ownView.error && ownView.data.length === 0, 'El propietario puede ver filas de asistencia ajenas');
      const write = await owner.sdk.from('event_attendees').update({ created_at: null })
        .eq('event_id', first.id).eq('user_id', b).select('event_id');
      expect(noRowsOrDenied(write), 'Modificación de asistencia ajena permitida');
      const deletion = await owner.sdk.from('event_attendees').delete().eq('event_id', first.id).eq('user_id', b).select('event_id');
      expect(noRowsOrDenied(deletion) && (await attendee.events.getById(first.id))?.isAttending, 'La asistencia ajena se eliminó');
    }));
    await step('I10-cancelacion-idempotente', attended && (async () => {
      await attendee.events.cancelAttendance(first.id);
      const canceled = await attendee.events.cancelAttendance(first.id);
      expect(!canceled.isAttending && canceled.attendeeCount === 0, 'La asistencia no se canceló');
    }));
    const uploaded = await step('I11-subida-lectura-y-permisos-de-foto', first && (async () => {
      imageFile = path.join(testDirectory, marker + '.png');
      fs.writeFileSync(imageFile, image, { flag: 'wx' });
      photo = await owner.photos.uploadEventImage({ uri: pathToFileURL(path.resolve(imageFile)).href, mimeType: 'image/png' });
      expect(photo.path.startsWith(a + '/'), 'La foto quedó fuera de la carpeta del propietario');
      const otherBucket = attendee.sdk.storage.from(bucket);
      const privateRead = await otherBucket.download(photo.path);
      const privateSign = await otherBucket.createSignedUrl(photo.path, 60);
      expect(privateRead.error && privateSign.error, 'Una foto sin vincular quedó visible para otro usuario');
      const deniedPath = a + '/' + randomUUID() + '.png';
      const crossUpload = await otherBucket.upload(deniedPath, image, { contentType: 'image/png' });
      expect(crossUpload.error, 'Se pudo subir a una carpeta ajena');
      const linked = await owner.events.update(first.id, { photoPath: photo.path });
      expect(linked.photoPath === photo.path, 'La foto no se vinculó al evento');
      const foreignDelete = await otherBucket.remove([photo.path]);
      const ownerDelete = await owner.sdk.storage.from(bucket).remove([photo.path]);
      expect([foreignDelete, ownerDelete].every(({ data, error }) => error || data?.length === 0),
        'Storage indicó que se eliminó una foto vinculada');
      const download = await otherBucket.download(photo.path);
      expect(!download.error && Buffer.from(await download.data.arrayBuffer()).equals(image),
        'Otro usuario autenticado no pudo leer la foto vinculada o el contenido cambió');
    }));
    await step('I12-url-firmada-y-lectura-anonima', uploaded && (async () => {
      const event = await attendee.events.getById(first.id);
      expect(event?.photoUrl, 'No se emitió URL firmada para una foto vinculada');
      const signed = await request(event.photoUrl);
      expect(signed.ok && Buffer.from(await signed.arrayBuffer()).equals(image), 'La URL firmada no devolvió la imagen');
      const direct = await anon.sdk.storage.from(bucket).download(photo.path);
      const anonSign = await anon.sdk.storage.from(bucket).createSignedUrl(photo.path, 60);
      expect(direct.error && anonSign.error, 'El rol anónimo pudo obtener la foto o firmarla');
      return { signed: signed.status };
    }));
    await step('I13-borrado-y-cascada', first && (async () => {
      await attendee.events.attend(first.id);
      await owner.events.delete(first.id);
      expect(await attendee.events.getById(first.id) === null, 'El evento borrado sigue visible');
      const rows = await attendee.sdk.from('event_attendees').select('event_id').eq('event_id', first.id);
      expect(!rows.error && rows.data.length === 0, 'Quedaron asistencias del evento borrado');
    }));
  } finally {
    delete passwords[ownerEmail];
    delete passwords[attendeeEmail];
    output.eventIds = [first?.id, second?.id].filter(Boolean);
    output.photoPaths = [...possiblePhotos];
    if (imageFile) fs.rmSync(imageFile, { force: true });
    await step('I14-limpieza-de-fixtures', a && (async () => {
      const accounts = [[owner, a], [attendee, b]].filter(([, id]) => id);
      let clean = true;
      for (const [account, id] of accounts) {
        const deleted = await account.sdk.from('events').delete()
          .eq('owner_id', id).eq('category', marker).eq('description', marker).select('id');
        clean &&= !deleted.error;
      }
      const remaining = await owner.sdk.from('events').select('id').eq('category', marker).eq('description', marker);
      clean &&= !remaining.error && remaining.data.length === 0;
      for (const pathname of possiblePhotos) {
        for (const [account] of accounts) await account.sdk.storage.from(bucket).remove([pathname]);
        const [ownerList, attendeeList] = await Promise.all(accounts.map(([account]) =>
          account.sdk.storage.from(bucket).list(pathname.split('/')[0], { search: pathname.split('/')[1] })));
        clean &&= [ownerList, attendeeList].filter(Boolean).every(({ data, error }) =>
          !error && !data.some(({ name }) => name === pathname.split('/')[1]));
      }
      expect(clean, 'Quedaron datos por verificar. Usa el marcador y las rutas del informe');
    }));
    await step('I15-logout', a && (async () => {
      for (const [account, id] of [[owner, a], [attendee, b]]) {
        if (!id) continue;
        await account.auth.logout();
        expect(await client(account.values).auth.getSession() === null, 'La sesión descartable sigue almacenada');
      }
    }));
  }
}

const integrationSteps = ['I04-crear-y-consultar-eventos', 'I05-busqueda-filtros-y-paginacion',
  'I06-edicion-y-validaciones-sql', 'I07-asistencia-idempotente', 'I08-impedir-edicion-borrado-y-traspaso',
  'I09-impedir-cambios-en-perfil-y-asistencia-ajenos', 'I10-cancelacion-idempotente',
  'I11-subida-lectura-y-permisos-de-foto', 'I12-url-firmada-y-lectura-anonima', 'I13-borrado-y-cascada'];

// El informe usa únicamente resultados controlados. Se descartan los diagnósticos del SDK.
for (const method of ['log', 'warn', 'error', 'info', 'debug']) console[method] = () => {};
main().catch((error) => {
  output.checks.push({ id: 'ejecucion', state: 'fallida',
    reason: error instanceof CheckError ? error.message : 'Configuración o entrada local inválida' });
}).finally(() => {
  process.stdout.write(saveReport());
  if (output.checks.some(({ state }) => state !== 'aprobada')) process.exitCode = 1;
});
