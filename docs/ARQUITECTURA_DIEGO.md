# Arquitectura e integración de Eventos

**Diego Rivera · Criterios 1, 2 y 8**

Este documento explica la base móvil, los patrones aplicados y la comunicación con Supabase. El enunciado original solicita Ionic. La autorización comunicada por el equipo permite utilizar React Native, Expo y TypeScript con una justificación técnica. La división asigna a Diego la arquitectura, la seguridad y el acceso a datos. El diseño de pantallas, el uso de periféricos y las pruebas E2E pertenecen a las demás partes del informe. [Enunciado, páginas 1 a 4](Examen%20transversal_código%20%282%29.pdf) · [División del equipo](../README.md#integrantes).

## Criterio 1. Fundamentos y arquitectura del framework

**React** organiza la aplicación como un árbol de componentes declarativos. Cada componente devuelve JSX, que describe qué se monta para sus props y su estado actual. React programa una nueva renderización cuando cambia el estado o el valor de un contexto consumido. **React Native** usa el modelo de React para renderizar vistas de Android e iOS y acceder a capacidades de cada plataforma. En la arquitectura actual, el renderizador calcula el árbol y sus cambios, confirma el resultado y lo monta en vistas nativas. La app escribe su lógica en TypeScript y utiliza componentes y APIs de React Native como `AppState`. [React](https://react.dev/learn/describing-the-ui) · [Componentes nativos](https://reactnative.dev/docs/intro-react-native-components) · [Ciclo de renderizado](https://reactnative.dev/architecture/render-pipeline).

**Expo** aporta la CLI, la configuración de la app y módulos como `expo-file-system` y `expo-crypto`. Estas dependencias permiten leer la imagen local y generar el identificador de su ruta. Expo Router traduce la estructura de `src/app/` a rutas y layouts. `RootLayout` se monta desde `src/app/_layout.tsx` y `Slot` representa la ruta hija activa. Esta base reduce la configuración nativa y permite compartir el código entre Android e iOS. [Expo Router](https://docs.expo.dev/router/introduction/) · [Expo FileSystem](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/).

**TypeScript** comprueba tipos durante el desarrollo. El modo estricto de `tsconfig.json` hace explícitos valores como `session: AuthSession | null` o `photoUrl: string | null`. `src/contracts/events.ts` define los datos del dominio en camelCase y `src/services/supabase/database.ts` tipa las filas de PostgreSQL y el RPC en snake_case. La comprobación estática convive con validaciones en tiempo de ejecución del adaptador y restricciones SQL. [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/2/basic-types.html).

### Conceptos aplicados en el código

| Concepto | Ejemplo real |
| --- | --- |
| Componentes y props | [`AuthProvider`](../src/auth/AuthProvider.tsx) es un componente de función. Recibe la prop `children` mediante `PropsWithChildren`. El [layout raíz](../src/app/_layout.tsx) le entrega `<Slot />` como hijo. |
| Estado | `useState` conserva `session`, `isLoading` y `error`. Durante el inicio, `isLoading` indica que se está recuperando la sesión. Un cambio de Auth actualiza los tres valores. |
| Efectos y ciclo de vida | El primer `useEffect` suscribe a cambios y llama a `auth.getSession()`. La bandera `receivedChange` evita que una lectura inicial tardía sobrescriba una sesión más reciente. El segundo efecto escucha `AppState` para iniciar o detener la renovación del SDK. Ambos limpian sus suscripciones. |
| Context API y hook propio | `createContext` define `AuthContext`, `useMemo` estabiliza el valor publicado según sus dependencias y `useAuth` usa `useContext` para leerlo. El contexto expone sesión y operaciones de Auth. |

Fuentes de los conceptos de React. [Props](https://react.dev/learn/passing-props-to-a-component) · [Estado](https://react.dev/reference/react/useState) · [Efectos](https://react.dev/reference/react/useEffect) · [Contexto](https://react.dev/reference/react/useContext).

### Arquitectura de la aplicación

```mermaid
flowchart LR
    R["Expo Router · RootLayout / Slot"] --> P["AuthProvider · useAuth"]
    R --> C["Contratos de dominio"]
    P --> S["services · selección de implementación"]
    C --> S
    S --> M["Mocks en memoria"]
    S --> A["Adaptadores Supabase"]
    A --> U["Auth · sesión y JWT"]
    A --> D["REST Data API · PostgREST"]
    A --> F["Storage privado · event-photos"]
    D --> B["PostgreSQL · tablas, RLS y RPC"]
    U --> B
```

Los consumidores comparten las interfaces de `src/contracts/`. [`services/index.ts`](../src/services/index.ts) es el punto de composición que selecciona los adaptadores reales cuando ambas variables de Supabase están configuradas y crea los mocks cuando las dos faltan. Una configuración parcial produce un error de configuración. El dominio conserva las mismas firmas aunque cambie el origen de los datos, con diferencias explícitas como la sesión obligatoria para leer eventos en Supabase y la búsqueda con distinción de tildes en el adaptador real. [Contrato de la API](API_CONTRACT.md).

## Criterio 2. Patrones utilizados

| Patrón | Aplicación y evidencia |
| --- | --- |
| Repository | [`EventRepository`](../src/contracts/events.ts) reúne `list`, `getById`, `create`, `update`, `delete`, `attend` y `cancelAttendance`, entre otras operaciones. [`createMockEvents`](../src/services/mock/events.ts) y [`createSupabaseEvents`](../src/services/supabase/events.ts) cumplen la misma interfaz. El consumidor trabaja con eventos del dominio. |
| Adapter | En `events.ts`, `eventFields` traduce entrada del dominio a columnas y `toEvent` reúne fila, coordenadas, asistencia y URL. [`createSupabaseAuth`](../src/services/supabase/auth.ts) transforma `Session` y `User` del SDK a `AuthSession` y `UserProfile`. [`createSupabaseStorage`](../src/services/supabase/photos.ts) transforma la URI local en bytes y devuelve `StoredImage`. [`translateError`](../src/services/supabase/errors.ts) traduce fallos conocidos. |
| Provider / Context | `AuthProvider` administra la restauración, la suscripción y el ciclo de renovación. `useAuth` permite consumir la sesión desde componentes descendientes. El estado de sesión permanece en un punto común del árbol. |
| Composición | El layout anida `Slot` dentro de `AuthProvider`. `src/services/index.ts` también compone servicios que comparten el cliente Supabase o, en emulación, comparten estado de identidad con funciones del mock. |

El fragmento de [`src/app/_layout.tsx`](../src/app/_layout.tsx) muestra la composición de React que conecta el enrutador con el proveedor.

```tsx
return (
  <AuthProvider>
    <Slot />
  </AuthProvider>
);
```

Los contratos limitan la dependencia de pantallas y hooks respecto al SDK. Los mocks permiten trabajar en paralelo y repetir escenarios sin red. Los adaptadores encapsulan el transporte y el formato externo. Las pruebas unitarias, con mocks y de integración real evalúan garantías distintas. [Pruebas de Diego](PRUEBAS_DIEGO.md).

En el adaptador REST, [`attend`](../src/services/supabase/events.ts) convierte la intención de asistir en una inserción que ignora conflictos de la clave compuesta. La confirmación posterior lee el agregado de asistencia.

```ts
const { error } = await client.from('event_attendees').upsert(
  { event_id: eventId, user_id: userId },
  { onConflict: 'event_id,user_id', ignoreDuplicates: true },
);
```

## Criterio 8. Integración con servicios web

### Elección del backend

Supabase integra **PostgreSQL**, **Auth**, **REST Data API** y **Storage** en un mismo proyecto. PostgreSQL expresa la integridad del dominio con claves, restricciones, transacciones y RLS. Auth gestiona usuarios, contraseña, confirmación y tokens. PostgREST expone las tablas y funciones habilitadas mediante HTTPS. Storage administra los bytes y protege el acceso con políticas sobre `storage.objects`. Este conjunto permite integrar el cliente móvil directamente con el backend y conservar las comprobaciones de permisos del lado del servidor. [Data API](https://supabase.com/docs/guides/api) · [Arquitectura de Auth](https://supabase.com/docs/guides/auth/architecture) · [PostgreSQL y RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html) · [Acceso a Storage](https://supabase.com/docs/guides/storage/security/access-control).

### Flujo HTTP y autenticación

[`client.ts`](../src/services/supabase/client.ts) crea el cliente tipado con la URL HTTPS y la clave publicable. El encabezado `apikey` identifica la aplicación. Con una sesión vigente, el SDK envía el JWT de acceso en `Authorization: Bearer …`. Supabase valida el JWT y PostgreSQL usa `auth.uid()` para evaluar las reglas de fila. La app persiste la sesión del SDK mediante AsyncStorage y coordina la renovación en primer plano. El contexto expone el perfil de sesión, sin exponer los tokens. La sesión consume el nombre de los metadatos de Auth. `profiles` es el registro relacional que se verificó por REST con el usuario autenticado. [Claves y sesiones](https://supabase.com/docs/guides/getting-started/api-keys) · [JWT de Supabase](https://supabase.com/docs/guides/auth/jwts) · [Cliente JavaScript](https://supabase.com/docs/reference/javascript/initializing).

```mermaid
sequenceDiagram
    actor Persona
    participant App as AuthProvider y AuthService
    participant SDK as SDK y AsyncStorage
    participant Auth as Supabase Auth
    participant REST as Data API y PostgreSQL
    opt Registro nuevo
        Persona->>App: register
        App->>SDK: signUp con display_name
        SDK->>Auth: POST /auth/v1/signup
        Auth-->>SDK: Usuario y sesión según configuración
        Note over Persona,Auth: Si se exige confirmación, confirmar en navegador y volver a la app
    end
    Persona->>App: login
    App->>SDK: signInWithPassword
    SDK->>Auth: POST /auth/v1/token con grant_type=password
    Auth-->>SDK: JWT de acceso y token de renovación
    SDK-->>App: Sesión mapeada a UserProfile
    SDK->>REST: GET /rest/v1/events con JWT
    REST-->>SDK: Filas autorizadas por RLS
    opt Renovación
        SDK->>Auth: POST /auth/v1/token con grant_type=refresh_token
        Auth-->>SDK: Sesión renovada
    end
    Persona->>App: logout
    SDK->>Auth: POST /auth/v1/logout con alcance local
    SDK-->>App: Sesión eliminada
```

| Operación | HTTP y recurso | Implementación |
| --- | --- | --- |
| Leer | `GET /rest/v1/events` y `GET /rest/v1/profiles` en la verificación | `getRow`, `list` y prueba I02. El SDK serializa filtros, orden, rango y conteo. |
| Crear evento o asistencia | `POST /rest/v1/events`, `POST /rest/v1/event_attendees` | `create` y `attend`. Asistir usa `upsert` con `ignoreDuplicates: true` y la PK compuesta. |
| Editar y borrar | `PATCH /rest/v1/events` y `DELETE` en `/rest/v1/events` o `/rest/v1/event_attendees` | `update`, `delete` y `cancelAttendance`. |
| Obtener agregados | `POST /rest/v1/rpc/event_attendance_summary` | `getAttendance` consulta por lote el total y si asiste el usuario actual. |
| Gestionar fotos | `POST /storage/v1/object/event-photos/…` y `POST /storage/v1/object/sign/event-photos` para firma y `GET` con URL firmada | `uploadEventImage` y `signPhotoPaths`. |

Las respuestas de éxito incluyen `200` para lecturas y operaciones con representación, `201` en creaciones y `204` en mutaciones sin representación. Una página parcial puede devolver `206`. Los errores de entrada pueden devolver `400`. Los problemas de autenticación o permisos pueden devolver `401` o `403`. Una restricción de unicidad o referencia puede devolver `409`. Un filtro RLS puede afectar cero filas sin que HTTP devuelva `403`. Por eso la suite comprueba además que la fila permanezca intacta. El adaptador transforma fallos conocidos en `ServiceError`. `getById` devuelve `null` si la consulta no encuentra el evento. Los resultados reales incluyen `401/42501` para recursos protegidos sin sesión y `200` al descargar una foto firmada. [Errores de PostgREST](https://docs.postgrest.org/en/stable/references/errors.html) · [Pruebas](PRUEBAS_DIEGO.md).

### Modelo relacional

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : "genera perfil"
    PROFILES ||--o{ EVENTS : "posee"
    PROFILES ||--o{ EVENT_ATTENDEES : "asiste"
    EVENTS ||--o{ EVENT_ATTENDEES : "registra"
    AUTH_USERS {
      uuid id PK
    }
    PROFILES {
      uuid id PK, FK
      text display_name
    }
    EVENTS {
      uuid id PK
      uuid owner_id FK
      text title
      text category
      text location
      float latitude
      float longitude
      timestamptz starts_at
      timestamptz ends_at
      text photo_path
    }
    EVENT_ATTENDEES {
      uuid event_id PK, FK
      uuid user_id PK, FK
      timestamptz created_at
    }
```

La [migración de esquema](../supabase/migrations/20261217000100_schema_and_rls.sql) crea el perfil con un trigger al registrar usuarios no anónimos. `profiles.id` referencia a `auth.users.id` y `events.owner_id` a `profiles.id`. La tabla intermedia une eventos y perfiles con la PK `(event_id, user_id)`, que evita duplicados. El borrado en cascada elimina las asistencias si se borra el evento y elimina el perfil, sus eventos y sus asistencias si se borra su cuenta. Las restricciones controlan fechas, textos requeridos y el par de coordenadas. Los índices apoyan las consultas por fecha, propietario y asistencia.

### RLS, propiedad y fotos privadas

- **Eventos y perfiles.** Se retiran privilegios a `anon`. Los usuarios registrados leen el catálogo y solo crean eventos a nombre propio. Para editar se comprueba el dueño en el adaptador y en RLS. `owner_id` carece de permiso de actualización. Cada usuario lee su perfil y puede actualizar su nombre visible.
- **Asistencias.** El usuario consulta y elimina solo sus registros y solo puede insertar a nombre propio. El RPC restringido a usuarios autenticados devuelve agregados sin exponer filas ajenas.
- **Fotos.** La [migración de Storage](../supabase/migrations/20261217000200_event_photos.sql) crea `event-photos` como bucket privado con JPEG, PNG y WebP hasta 5 MiB. Cada objeto se sube con una ruta única `<id-del-usuario>/<uuid>.<ext>`. El trigger valida que una foto vinculada exista y sea del dueño del evento. Otros usuarios autenticados pueden leerla una vez vinculada. Su dueño puede borrarla cuando no tenga referencias.
- **Vigencia.** La fila guarda `photo_path`. El adaptador solicita una URL firmada por cinco minutos. Quien tenga esa URL puede usarla hasta que expire. El acceso anónimo a la ruta privada y la firma sin sesión están bloqueados. La eliminación de una fila no elimina automáticamente el archivo. [Buckets privados y URLs firmadas](https://supabase.com/docs/guides/storage/buckets/fundamentals).

## Auditoría del alcance

| Criterio | Estado | Base de la conclusión |
| --- | --- | --- |
| 1. Conceptos, componentes y arquitectura | **Cumplido en el alcance de Diego.** | React, React Native, Expo Router y TypeScript están descritos y vinculados al layout, `AuthProvider`, la configuración y los contratos. |
| 2. Patrones con ejemplos del framework | **Cumplido en el alcance de Diego.** | Repository, Adapter, Provider/Context y composición se identifican en implementaciones del repositorio y en el árbol real de React. |
| 8. Comunicación y manipulación de datos externos | **Cumplido en los servicios y parcialmente verificado en el cliente móvil.** | 15 comprobaciones ante Supabase real cubren autenticación de cuentas existentes, datos, permisos y fotos. La persistencia se probó con almacenamiento en memoria para Node y la renovación con el SDK real. Quedan pendientes el registro de una cuenta nueva en el servicio real y las verificaciones en Android de AsyncStorage, AppState y las imágenes locales. |

El puntaje de 32 puntos corresponde al reparto interno del equipo. La evaluación final depende de la rúbrica de la plataforma. Las capturas disponibles y las pendientes se identifican en el [índice de evidencias](EVIDENCIAS_DIEGO.md).
