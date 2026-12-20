# Contratos de la app de eventos

## Importaciones

```ts
import { services, createMockServices } from '@/services';
import { ServiceError } from '@/contracts';
import type {
  Event, CreateEventInput, UpdateEventInput, EventFilters, EventPage,
  EventRepository, UserProfile, AuthService, AuthSession, LocalImage, ImageStorage,
} from '@/contracts';
```

La app comparte `services` entre pantallas y hooks. Para un ejemplo o prueba aislada, `createMockServices()` crea una instancia independiente con sus propios datos. En el modo mock los datos y la sesión se reinician al recrear la instancia o reiniciar la app.

Con la URL y clave publicable configuradas, esa misma instancia de `services` usa Supabase. Los ejemplos con la cuenta ficticia corresponden al mock. Consulta [la configuración de Supabase](SUPABASE_SETUP.md) para usar cuentas reales de prueba.

## Eventos y asistencia

| Método en `services.events` | Comportamiento |
| --- | --- |
| `list(filters?)` | Lista paginada. Supabase requiere sesión. |
| `getById(id)` | Consulta por ID. Supabase requiere sesión. Devuelve `null` si el evento no existe. |
| `listCreatedByMe(filters?)` | Lista paginada del usuario autenticado como propietario. |
| `listAttending(filters?)` | Lista paginada de eventos a los que se apuntó el usuario autenticado. |
| `create(input)` | El usuario autenticado pasa a ser propietario. Devuelve el evento creado. |
| `update(id, input)` | Edición parcial reservada al propietario. Devuelve el evento actualizado. |
| `delete(id)` | Borrado reservado al propietario. El mock también elimina sus registros de asistencia. |
| `attend(id)` | Registra la asistencia del usuario autenticado. Devuelve el evento actualizado. |
| `cancelAttendance(id)` | Retira la asistencia del usuario autenticado. Devuelve el evento actualizado. |

Asistir y cancelar son operaciones idempotentes para un evento existente. `attendeeCount` es el total de asistentes y `isAttending` corresponde a la sesión actual. Una sesión anónima recibe `isAttending: false`. Usa `ownerId === session?.user.id` para orientar los controles de la interfaz. El adaptador comprueba el permiso al ejecutar la operación.

Para crear, envía `title`, `description`, `category`, `location` y `startsAt`. Puedes agregar `endsAt`, `coordinates` con `latitude` y `longitude`, y `photoPath`. La categoría es texto. Las fechas de entrada usan ISO 8601 con zona horaria y las salidas se normalizan a UTC. Si envías `endsAt`, debe ser posterior al inicio. En una edición, los campos omitidos se conservan. Envía `null` para quitar la fecha de término, las coordenadas o la foto. Los identificadores son opacos.

Todos los listados aceptan `search` en título, descripción y lugar, `category` por coincidencia exacta, y el rango `startsFrom` inclusivo y `startsBefore` exclusivo. La búsqueda y el filtro de categoría ignoran tildes y mayúsculas en el mock. Los resultados se ordenan por inicio ascendente y luego por ID. `page` empieza en 1 y `pageSize` admite de 1 a 100, con valor predeterminado de 20. La respuesta contiene `items`, `page`, `pageSize`, `total` filtrado y `hasNextPage`.

```ts
const firstPage = await services.events.list({
  search: 'santiago',
  category: 'Tecnología',
  page: 1,
  pageSize: 10,
});

if (firstPage.hasNextPage) {
  const nextPage = await services.events.list({
    search: 'santiago',
    category: 'Tecnología',
    page: firstPage.page + 1,
    pageSize: 10,
  });
}
```

## Autenticación

`register({ email, password, displayName })` devuelve `user` y `session`. El mock inicia sesión de inmediato. La sesión puede ser `null` en un adaptador que requiera confirmación por correo. `login({ email, password })` devuelve la sesión. `logout()` la cierra y `getSession()` lee la sesión actual o devuelve `null`. `subscribeToSession(listener)` informa cambios posteriores a la suscripción y devuelve una función para desuscribirse. Lee `getSession()` para obtener el estado inicial. La sesión expone el perfil de usuario, con ID, correo y nombre visible.

La cuenta ficticia `organizador@example.test`, con contraseña de prueba `eventos-demo`, es dueña del evento precargado. Registra otro usuario para probar asistencia y permisos. Usa solo datos ficticios en los mocks, que conservan los datos de registro en memoria.

Las pantallas pueden importar `useAuth` desde `@/auth/AuthProvider`. El layout raíz ya monta el proveedor. El hook devuelve `session`, `isLoading`, `error`, `register`, `login` y `logout`. `isLoading` corresponde a la restauración inicial y `error` a un fallo al restaurar. Las llamadas de registro e inicio de sesión devuelven sus resultados o rechazan con un error que la pantalla puede mostrar. Si el registro devuelve `session: null`, indica al usuario que confirme el correo en el navegador y luego vuelva a la app para iniciar sesión.

## Imágenes

`storage.uploadEventImage({ uri, mimeType })` requiere sesión y recibe una URI local, por ejemplo `file://` o `content://`, y un MIME `image/*`. Devuelve `path` para guardar en el evento y `url` para previsualizar. El mock devuelve la URI recibida como URL y simula el registro y la propiedad de la imagen sin leer archivos ni transferir datos. Envía el campo `photoPath` al crear o editar un evento.

El adaptador de Supabase lee un archivo local JPEG, PNG o WebP de hasta 5 MiB. Conserva `path` como referencia estable. Las URL firmadas caducan a los cinco minutos. Una consulta nueva obtiene una URL vigente. Si la foto no se puede firmar, el evento conserva `photoPath` y devuelve `photoUrl: null`. Tras una subida exitosa, el adaptador puede devolver la URI local como recurso de previsualización si falla la firma.

```ts
async function createWithImage(image: LocalImage) {
  await services.auth.login({
    email: 'organizador@example.test',
    password: 'eventos-demo',
  });

  const { path } = await services.storage.uploadEventImage(image);
  return services.events.create({
    title: 'Taller de apps móviles',
    description: 'Sesión práctica para principiantes.',
    category: 'Tecnología',
    location: 'Santiago',
    startsAt: new Date(Date.now() + 86_400_000).toISOString(),
    photoPath: path,
  });
}
```

## Errores

Las operaciones del mock rechazan con `ServiceError`. Usa `error instanceof ServiceError` y `error.code` para decidir qué mostrar.

Supabase usa estos mismos códigos para errores conocidos. Para fallos de red, límites de solicitudes y otros errores operativos, muestra el mensaje del `Error` sin depender de un código de dominio.

| Código | Cuándo se usa |
| --- | --- |
| `INVALID_INPUT` | Datos de evento, registro, imagen o filtros inválidos. |
| `INVALID_CREDENTIALS` | Datos de inicio de sesión incorrectos. |
| `UNAUTHENTICATED` | La operación requiere una sesión. |
| `FORBIDDEN` | El evento o la imagen pertenecen a otra cuenta. |
| `NOT_FOUND` | Falta el evento que se intenta modificar o una imagen vinculada. El detalle devuelve `null`. |
| `CONFLICT` | El correo ya está registrado en el mock. |

## Integración del equipo

- **Diego** mantiene los contratos, el proveedor de sesión y los adaptadores de autenticación, eventos y almacenamiento.
- **Ezequiel** puede reemplazar la ruta temporal en `src/app/` y usar el contrato para navegación, pantallas, formularios y accesibilidad. Coordina con Enderson el consumo de los hooks de eventos para que pantallas y caché compartan el mismo flujo de datos.
- **Enderson** consume `services.events` desde sus hooks y entrega las imágenes locales a `services.storage`. Usa los metadatos del listado para paginar y la cuenta ficticia como punto de partida para los flujos de prueba. El GPS, los permisos, la compresión, la caché, la actualización optimista, Maestro y GitHub Actions quedan en su parte.
