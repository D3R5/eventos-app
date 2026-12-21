# Periféricos, optimización y pruebas

**Responsable:** Enderson Torres · **Criterios de la rúbrica:** 3 (comparación de frameworks), 7 (periféricos) y 9 (optimización), más las pruebas automatizadas

Este documento describe lo que se implementó realmente en `eventos-app`. Los resultados de ejecución se indican al final; lo que no se pudo ejecutar en este entorno queda marcado como pendiente de evidencia.

---

## 1. Comparación de frameworks (criterio 3)

| Criterio | React Native + Expo | Flutter | Desarrollo nativo (Kotlin/Swift) |
| --- | --- | --- | --- |
| Lenguaje | JavaScript/TypeScript | Dart | Kotlin + Swift |
| Código compartido | Un código para Android e iOS | Un código para Android e iOS | Dos bases de código |
| Render | Componentes nativos reales | Motor propio (Skia/Impeller) | Componentes nativos |
| Acceso a periféricos | Módulos oficiales de Expo y librerías nativas | Plugins del ecosistema | Acceso directo y total |
| Ecosistema y contratación | Muy amplio (JS/TS) | Amplio y creciente | Específico por plataforma |
| Curva de entrada | Baja si ya se sabe TS/React | Requiere aprender Dart | Requiere dos tecnologías |
| Rendimiento | Bueno; suficiente para listas, formularios y fotos | Muy bueno | El máximo |
| Integración con la API REST | `fetch`/SDK de Supabase en JS | Cliente HTTP en Dart | Cliente HTTP nativo |

**Justificación de la elección:** el equipo ya desarrolló las evaluaciones anteriores con React Native, Expo y TypeScript, por lo que reutiliza arquitectura, componentes accesibles y conocimientos en lugar de partir de cero. La app es principalmente formularios, listas paginadas, autenticación y periféricos (cámara y GPS): el rendimiento de Flutter o del nativo no aporta una ventaja decisiva aquí, mientras que cambiar de lenguaje implicaría un costo de aprendizaje y de reescritura de la interfaz que Ezequiel ya desarrolló. Expo permite además resolver cámara, ubicación y compresión con módulos compatibles con el SDK, y Maestro prueba el mismo flujo en Android e iOS. Supabase (elegido por Diego) se integra de forma natural desde TypeScript.

---

## 2. Justificación tecnológica

- **Expo (SDK 58):** administra las versiones compatibles de los módulos nativos mediante `npx expo install`, declara permisos con *config plugins* y permite probar en dispositivo sin compilar desde cero. Se añadieron `expo-image-picker`, `expo-location` y `expo-image-manipulator`; `package-lock.json` fija las versiones y `npm run check` verifica compatibilidad.
- **TypeScript estricto:** los contratos de Diego (`Event`, `EventPage`, `EventRepository`, `ImageStorage`) se consumen sin duplicarlos. `tsc --noEmit` con `strict: true` comprueba que las utilidades, hooks y pantallas respeten esos contratos.
- **Expo Router:** la navegación existente (pestañas, detalle y formularios modales) ya está definida en `src/app/`; la integración de periféricos se hizo dentro de esas rutas sin alterar el flujo.
- **AsyncStorage:** se eligió sobre Expo SQLite porque los datos cacheados son documentos JSON pequeños (páginas de eventos y eventos individuales), no consultas relacionales. Incluye `getAllKeys`/`multiRemove`, lo que permite borrar la caché por usuario al cerrar sesión. SQLite habría añadido esquema y migraciones sin beneficio para este volumen.
- **Maestro:** pruebas E2E declarativas en YAML, legibles y mantenibles, con selectores por texto, `testID`, permisos de `launchApp` y `addMedia`. No requiere escribir código de prueba dentro de la app.
- **GitHub Actions:** integración continua reproducible con `npm ci` y `npm run check`; el job de E2E con emulador queda separado y se dispara manualmente porque es pesado y depende de la UI del sistema operativo. Ningún workflow contiene secretos.

---

## 3. Integración de periféricos (criterio 7)

Punto de integración: `EventForm` ya exponía `renderAttachments(values, update)`; se creó `src/features/events/event-attachments.tsx` y se conectó en `src/app/(app)/event/new.tsx` y `src/app/(app)/event/edit/[id].tsx`. No se modificó `EventFormValues` ni los contratos.

### Cámara y galería

- Se piden permisos con `ImagePicker.requestCameraPermissionsAsync()` y `requestMediaLibraryPermissionsAsync()` antes de abrir cada selector (`launchCameraAsync` / `launchImageLibraryAsync` con `mediaTypes: ['images']`).
- Si el permiso se deniega, se muestra un mensaje en línea (`accessibilityRole="alert"`), se anuncia con `AccessibilityInfo` y **el formulario sigue utilizable**.
- En **Android 13+** la galería abre el selector de fotos del sistema y no requiere permiso global de fotos; el mensaje de permiso denegado de galería aplica en versiones anteriores/iOS, donde el sistema sí lo exige.
- Si el usuario cancela el selector, no se cambia nada. Los errores al abrir o procesar la imagen también se muestran en línea.
- Vista previa: se muestra la URI local comprimida al elegir una foto nueva; al editar sin cambiarla se muestra `event.photoUrl` (prop `existingPhotoUrl`). Se puede **cambiar** (cámara o galería) y **quitar** la foto.
- Accesibilidad: etiquetas en español, botones con `accessibilityLabel` descriptivo y anuncios de estado.

### Compresión y gestión de la fotografía

1. `src/lib/image-compressor.ts` usa la API contextual de `expo-image-manipulator`: `ImageManipulator.manipulate(uri)` → `resize` solo si el lado mayor supera **1280 px** → `renderAsync()` → `saveAsync({ format: JPEG, compress: 0.7 })`.
2. La URI local comprimida se guarda temporalmente en `values.photoPath`.
3. Al guardar el formulario, `resolvePhotoPath` (`src/lib/photo.ts`) la sube con el servicio existente de Diego: `services.storage.uploadEventImage({ uri, mimeType: 'image/jpeg' })`, y reemplaza el valor por el `path` que devuelve el contrato. Si la foto ya era un `photoPath` del backend (edición sin cambio), no se sube de nuevo.
4. La subida es **diferida**: si se cancela el formulario no quedan archivos huérfanos. Si la subida falla, el error aparece en el banner del formulario.

### GPS

- `Location.requestForegroundPermissionsAsync()`; si se deniega, mensaje claro y la ubicación sigue siendo opcional (el campo «Lugar» de texto no se bloquea).
- Se obtiene la posición con `getCurrentPositionAsync({ accuracy: Balanced })` con un tiempo máximo de 15 s; si tarda o falla se intenta `getLastKnownPositionAsync()` antes de reportar error.
- Se guardan `coordinates: { latitude, longitude }` en `values` y se envían mediante `toEventInput`; el contrato/mock valida rangos. Se muestran con 5 decimales y se pueden actualizar o quitar.
- Todos los mensajes de denegación/error indican que el usuario puede escribir el lugar a mano.

### Permisos y configuración

`app.json` declara los *plugins* de `expo-image-picker` (fotos y cámara) y `expo-location` (ubicación en uso) con textos en español, además de `ios.bundleIdentifier` y `android.package` (`com.eventosapp.mobile`) para compilaciones propias.

---

### Ubicación del lugar del evento (agregado por Ezequiel)

Al probar en el teléfono se vio que «Usar mi ubicación» guarda dónde está quien crea el evento, no dónde será. Por eso se agregó **«Buscar el lugar en el mapa»**: toma el texto de «Lugar», lo convierte en coordenadas con `Location.geocodeAsync` (el servicio de mapas del sistema: Apple Maps en iOS, Google en Android, sin clave ni cuenta) y muestra la dirección encontrada con `Location.reverseGeocodeAsync` para que el usuario confirme que es la correcta. Si después se cambia el texto de «Lugar», se avisa que hay que volver a buscarlo. «Usar mi ubicación» se mantiene para cuando el evento se crea estando en el lugar, y ahora completa «Lugar» con la dirección si estaba vacío. En el detalle, «Ver en el mapa» abre esas coordenadas en la app de mapas.

## 4. Optimización (criterio 9)

### Caché local y funcionamiento sin conexión

- `src/lib/cache.ts` implementa lectura/escritura JSON en AsyncStorage con marca de tiempo, copia en memoria como respaldo, borrado por prefijo y actualización por prefijo.
- `src/features/events/event-cache.ts` define claves con namespace **`u:<userId>`** (listas por `scope` + filtros, y detalle por evento), de modo que una cuenta no lee datos de otra.
- `useEventList` y `useEvent` usan **caché primero**: si hay copia local se muestra de inmediato (`fromCache: true`) y en paralelo se revalida contra los servicios. Si la revalidación falla, se conserva lo visible y se muestra el aviso de error; si no hay nada, se muestra el estado de error con «Reintentar».
- `event-list.tsx` y el detalle muestran el aviso «Mostrando datos guardados. Se actualizará al recuperar la conexión.».
- Invalidación: crear invalida las listas y guarda el detalle; editar y asistir actualizan el detalle y reemplazan el evento en las listas cacheadas; eliminar lo quita de detalle y listas. Al cerrar sesión se borra la caché del usuario (`session-provider.tsx`).
- **Límite honesto:** la caché es solo de lectura local; no hay cola de sincronización. Una acción hecha sin conexión no se encola ni se reporta como sincronizada. Además, con los servicios simulados en memoria los datos se reinician al cerrar la app, por lo que un evento cacheado puede ya no existir en el backend y la mutación fallará (se revierte y se avisa). Con Supabase la caché mantiene su utilidad.

### Paginación

`useEventList` usa `page`, `pageSize` (10), `total` y `hasNextPage` del contrato: carga la primera página, agrega al acercarse al final (`onEndReached`) o con el botón accesible «Cargar más eventos», evita solicitudes repetidas (`loadingMore`, `hasNextPage`), deduplica por `id`, descarta respuestas viejas (`requestId`) y guarda en caché las páginas acumuladas.

### Asistencia optimista

`src/features/events/use-attendance.ts`:
1. Invierte `isAttending` y ajusta `attendeeCount` (±1) en el acto.
2. Llama a `attend`/`cancelAttendance` (idempotentes según el contrato) con reintentos.
3. Confirma con la respuesta del servidor o revierte al estado anterior y avisa del error.
4. `busyRef` y el botón deshabilitado bloquean dobles pulsaciones.
`useEvent` mantiene la caché sincronizada al cambiar el estado, incluida la reversión.

### Compresión de imágenes

Descrita en la sección 3: máximo 1280 px de lado mayor y JPEG al 70 %, lo que reduce peso y resolución antes de subir manteniendo calidad visual aceptable.

### Reintentos

`src/lib/retry.ts` aplica **backoff exponencial** (400 ms base, tope 4 s, hasta 3 intentos para lecturas/mutaciones idempotentes; 2 para paginación), con bandera de cancelación al cambiar de filtro o desmontar. Los `ServiceError` (validación, permisos, sesión, no encontrado) **no se reintentan**. `createEvent` no se reintenta automáticamente para no duplicar eventos. Con los mocks todos los fallos son `ServiceError`; la política de reintentos se ejercita cuando Diego integre Supabase y los fallos de red lleguen como errores genéricos.

### Hook reutilizable

`src/hooks/useEvents.ts` compone `useEventList` (sin duplicar listado, paginación ni caché) y expone `createEvent`, `updateEvent`, `deleteEvent`, `attendEvent` y `cancelAttendance` con reintentos y actualización de caché. Las pantallas actuales siguen usando `useEventList`/`useEvent`/`useAttendance`; Ezequiel puede consumir `useEvents` como punto de entrada único sin conocer los servicios.

---

## 5. Estrategia de pruebas

### Verificación estática y de proyecto

| Comando | Qué comprueba | Resultado en este entorno |
| --- | --- | --- |
| `npm run typecheck` | TypeScript estricto en todo `src/` | ✓ sin errores |
| `npm run check:deps` | Compatibilidad de dependencias con Expo SDK 58 | ✓ «Dependencies are up to date» |
| `npm run check` | Ambas anteriores | ✓ |
| `npm run check:contrast` | Contraste WCAG 2.2 AA del tema | ✓ 18 combinaciones cumplen |

### Pruebas E2E con Maestro (`.maestro/`)

| Flujo | Cubre |
| --- | --- |
| `login.yaml` | Abrir app, iniciar sesión con la cuenta demo y ver el listado con el evento precargado. |
| `login-invalid.yaml` | Credenciales incorrectas: mensaje del contrato y permanencia en login. |
| `create-event.yaml` | Login → crear evento → título, descripción, categoría y lugar → GPS → foto de galería (con `addMedia`) → publicar → detalle. |
| `attend-event.yaml` | Login → detalle del evento → «Asistiré» → botón «Cancelar asistencia», texto «Tú estás anotado» y etiqueta «Asistirás» al volver. |
| `permissions-denied.yaml` | Con permisos denegados: mensajes de cámara y ubicación (respondiendo «Don't allow/No permitir» en el diálogo del sistema); en Android 13+ el selector de galería se abre y se cierra; el formulario sigue disponible. |

Para ejecutarlas: `npm run test:e2e` con Maestro CLI instalado y la app compilada en emulador/dispositivo (`appId: com.eventosapp.mobile`). Con Expo Go hay que ajustar `appId` a `host.exp.exponent`. Los flujos cierran el aviso inicial del menú de desarrollo (`Continue/Continuar`) si aparece y responden los diálogos de permiso del sistema.

### Integración continua (GitHub Actions)

- `.github/workflows/ci.yml` (push a `main` y pull requests): `npm ci`, `npm run check`, `npm run check:contrast`.
- `.github/workflows/e2e-android.yml` (`workflow_dispatch`): `expo prebuild` Android, `gradlew assembleDebug`, emulador API 33 con `android-emulator-runner` y ejecución de Maestro. Se dejó manual por duración y porque el selector de fotos es UI del sistema.
- Sin secretos en YAML ni en el código.

### Estado real y pendientes de evidencia

- **Ejecutado aquí (19-12-2026):**
  - `npm ci`, instalación de módulos con `npx expo install`, `npm run check`, `npm run check:contrast` y `npx expo config` (resultados de la tabla).
  - App abierta y navegada en **Expo Go 58.0.7** sobre el emulador **`E2E_API34_Pixel6` (Android 14)** con Metro local (`adb reverse tcp:8081`).
  - **Maestro 2.13.0** contra Expo Go (copia adaptada de los flujos con `appId: host.exp.exponent`, deep link `exp://127.0.0.1:8081` y cierre del aviso inicial del menú de desarrollo; los YAML del repo conservan `com.eventosapp.mobile`). Pasaron **4 de 5 flujos**: `login.yaml`, `login-invalid.yaml`, `attend-event.yaml` y `permissions-denied.yaml` (cámara y ubicación denegadas desde el diálogo del sistema; en Android 14 la galería abre el selector de fotos del sistema y el flujo lo cierra).
  - **Bug real detectado y corregido durante la ejecución:** al entrar a la app tras el login, `useFocusEffect` no emitía el primer foco (`expo-router/js-tabs` + `Stack.Protected`) y la lista y el resumen quedaban en «Cargando…»/«-». Se añadió carga inicial por montaje en `use-event-list.ts` y `use-events-overview.ts`, y por ID en `use-event.ts`, manteniendo el reenfoque para revalidar.
- **Pendiente de evidencia:**
  - `create-event.yaml` (GPS + foto + publicación) no llegó a completarse en esta sesión; hay que repetirlo. El paso de galería ahora espera el selector (`Photos|Fotos|Recent|Recientes`) y toca la miniatura en `25%,33%`; puede requerir ajuste según la versión de Android.
  - Correr los 5 flujos sobre un build propio (`com.eventosapp.mobile`) y ejecutar `.github/workflows/e2e-android.yml` en GitHub Actions (los workflows aún no se ejecutaron en GitHub). El job usa API 33, por lo que el layout del selector de fotos puede variar respecto de API 34.
- **Escenarios que los mocks actuales no permiten probar de punta a punta:** pérdida de conexión, error de API inyectado, recuperación desde caché tras reiniciar y reversión de la asistencia optimista. Los mocks son en memoria y no usan red; además solo hay un evento semilla, insuficiente para probar paginación real (>10). Quedan cubiertos por diseño y código, y podrán probarse al integrar Supabase o con un doble de prueba que inyecte fallos.
- **Pruebas manuales recomendadas en dispositivo:** permitir/denegar cámara, fotos y ubicación; cancelar el selector; comprobar compresión y peso; activar modo avión con datos ya cacheados; doble toque en «Asistiré»; editar y quitar foto; y VoiceOver/TalkBack sobre los nuevos botones (el informe de interfaz de Ezequiel ya describe la metodología de accesibilidad).

---

## 6. Archivos tocados y coordinación

- **Nuevos:** `src/lib/{retry,cache,image-compressor,photo}.ts`, `src/features/events/{event-attachments,event-cache,use-attendance}.tsx|ts`, `src/hooks/useEvents.ts`, `.maestro/*.yaml`, `.github/workflows/{ci,e2e-android}.yml`, este informe.
- **Modificados (aditivo, coordinado con lo previsto en `docs/INTERFAZ.md`):** `package.json` (4 dependencias y script `test:e2e`), `app.json` (plugins, permisos, identificadores), `src/features/events/use-event-list.ts` y `use-event.ts` (caché/reintentos y carga inicial por montaje, manteniendo sus tipos de retorno, con `fromCache` añadido), `src/features/events/use-events-overview.ts` (carga inicial por montaje, misma firma), `src/app/(app)/event/{new,edit/[id],[id]}.tsx` (periféricos, subida diferida, asistencia optimista, aviso de caché), `src/features/events/event-list.tsx` (aviso de caché), `src/features/events/event-form.tsx` y `src/app/(auth)/login.tsx` (solo `testID` para Maestro), `src/features/session/session-provider.tsx` (borrar caché del usuario al cerrar sesión), `README.md`.
- **Sin cambios:** `src/contracts/*`, `src/services/*`, `src/ui/*`.
