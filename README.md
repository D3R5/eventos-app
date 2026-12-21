# Eventos — App móvil de gestión de eventos

**Examen transversal · Desarrollo de Aplicaciones Móviles · Instituto Profesional San Sebastián**
Docente: Boris Belmar · Diciembre de 2026

Aplicación móvil para crear, buscar y asistir a eventos, hecha con **React Native, Expo, Expo Router y TypeScript**, con **Supabase** como API REST con autenticación. Funciona en Android e iOS.

## Funcionalidades

- **Cuentas:** registro, inicio y cierre de sesión, y sesión recuperada al abrir la app (Supabase Auth).
- **Eventos:** crear, editar y eliminar (solo el organizador), con categoría, fecha y hora, lugar, foto y ubicación GPS.
- **Asistencia:** «Asistiré» y «Cancelar asistencia», con contador de asistentes.
- **Explorar:** resumen de la semana, tira de días, búsqueda, filtros por fecha y categoría, lista paginada y agrupada por día; pestaña «Mis eventos» y perfil.
- **Periféricos:** cámara y galería con compresión de la foto; ubicación del evento buscando la dirección escrita en el mapa o con el GPS si ya estás en el lugar; «Ver en el mapa» y «Agregar a mi calendario».
- **Sin conexión:** caché local por usuario, asistencia instantánea con reversión si falla y reintentos automáticos.
- **Seguridad:** políticas RLS en PostgreSQL; cada usuario solo puede modificar lo suyo. Ninguna clave secreta en la app.
- **Accesibilidad:** WCAG 2.2 nivel AA, probada con VoiceOver.

## Integrantes

| Integrante | Responsabilidad | Documentación |
| --- | --- | --- |
| **Diego Rivera** ([@D3R5](https://github.com/D3R5)) | Arquitectura, contratos, Supabase (autenticación, API REST, base de datos, RLS y fotos) | [Arquitectura](docs/ARQUITECTURA_DIEGO.md) · [Contrato de la API](docs/API_CONTRACT.md) · [Configurar Supabase](docs/SUPABASE_SETUP.md) · [Pruebas](docs/PRUEBAS_DIEGO.md) · [Evidencias](docs/EVIDENCIAS_DIEGO.md) |
| **Ezequiel Tobar** ([@ezequieltobar](https://github.com/ezequieltobar)) | Interfaz, navegación, componentes y accesibilidad | [Interfaz y accesibilidad](docs/INTERFAZ.md) |
| **Enderson Torres** ([@3nd3rs0n](https://github.com/3nd3rs0n)) | Periféricos, caché, optimización y pruebas E2E | [Periféricos y optimización](docs/PERIFERICOS_Y_OPTIMIZACION.md) |

## Cómo probarla

Requiere Node.js 22.13 o superior, npm y Expo Go compatible con SDK 58.

```sh
npm ci
npm start
```

Escanea el código QR con Expo Go (Android) o con la cámara (iOS). En la terminal de VS Code o en PowerShell, usa `npm.cmd` si la política de ejecución bloquea `npm.ps1`. `npm run android` abre la app en un emulador Android configurado.

- **Con datos de prueba (sin configurar nada):** si no hay claves de Supabase, la app usa servicios simulados en memoria. Inicia sesión con `organizador@example.test` / `eventos-demo` o registra una cuenta nueva. Los datos se reinician al cerrar la app.
- **Con Supabase:** copia `.env.example` como `.env.local`, completa la URL y la clave publicable del proyecto y reinicia con `npx expo start --clear`. La [guía de configuración](docs/SUPABASE_SETUP.md) explica cómo crear la base de datos.

## Verificaciones

| Comando | Qué comprueba |
| --- | --- |
| `npm run check` | TypeScript estricto y compatibilidad de dependencias con Expo |
| `npm test` | Pruebas unitarias de los servicios y con datos simulados |
| `npm run check:contrast` | Contraste de colores según WCAG 2.2 AA |
| `npm run test:e2e` | Flujos de punta a punta con Maestro (requiere emulador) |

El CI de GitHub Actions ejecuta las tres primeras en cada push y pull request.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `src/app/` | Rutas de Expo Router: inicio de sesión, pestañas, detalle y formularios. |
| `src/features/` | Pantallas y lógica de interfaz por funcionalidad (eventos, sesión). |
| `src/ui/` | Tema visual y componentes reutilizables accesibles. |
| `src/contracts/` | Tipos, interfaces y errores compartidos. |
| `src/auth/` | Proveedor de autenticación y acceso a la sesión desde React. |
| `src/services/` | Servicios de Supabase y simulados, y el punto que elige cuál usar. |
| `src/lib/` | Caché, reintentos, compresión de imágenes y utilidades. |
| `supabase/migrations/` | Esquema PostgreSQL, RLS y configuración del bucket de fotos. |
| `.maestro/` · `tests/` | Pruebas E2E y pruebas de servicios. |
| `docs/` | Documentación técnica de cada parte y capturas. |

## Fuera de alcance

Por indicación del docente, no se implementaron las notificaciones push ni la sincronización en tiempo real entre dispositivos. La integración con calendarios se limita a agregar un evento al calendario del teléfono.

## Elección tecnológica

React Native permite compartir el código de la app entre Android e iOS y utilizar componentes nativos. Expo facilita el arranque y la integración de módulos móviles para cámara y ubicación. TypeScript permite que pantallas, hooks y servicios compartan los mismos tipos. Expo Router define las rutas en el sistema de archivos. [Documentación de Expo Router](https://docs.expo.dev/router/introduction/).

Los contratos separan el acceso a datos de la interfaz. El repositorio concentra las operaciones de eventos y los mocks permiten desarrollar en paralelo. Supabase Auth administra la identidad. PostgreSQL y la API REST gestionan eventos y asistencias, y Storage guarda las fotos. Supabase aplica las políticas de acceso.

Para activar Supabase, aplica las migraciones siguiendo la [guía de configuración](docs/SUPABASE_SETUP.md), copia `.env.example` a `.env.local` y completa la URL HTTPS y la clave publicable. Reinicia Expo después de cambiar esos valores. Si dejas ambos vacíos, arrancan los mocks. Los valores `EXPO_PUBLIC_*` son visibles en el paquete de la app. Mantén las claves de servidor fuera del proyecto.

`npm test` ejecuta las pruebas unitarias de los servicios y las pruebas con mocks. La [guía de pruebas de Supabase](docs/PRUEBAS_DIEGO.md) explica cómo verificar la integración real.

## Periféricos, caché y pruebas (Enderson)

Módulos añadidos con `npx expo install` (versiones compatibles con SDK 58): `expo-image-picker`, `expo-location`, `expo-image-manipulator` y `@react-native-async-storage/async-storage`. Los permisos de cámara, fotos y ubicación se declaran con los plugins en `app.json`, que también fija `ios.bundleIdentifier` y `android.package` para compilaciones propias y Maestro.

| Archivo | Rol |
| --- | --- |
| `src/features/events/event-attachments.tsx` | Cámara, galería, vista previa, permisos, compresión y GPS en el formulario. |
| `src/lib/image-compressor.ts` | Redimensiona (máx. 1280 px) y recomprime a JPEG (0,7) antes de subir. |
| `src/lib/photo.ts` | Subida diferida al guardar: reemplaza la URI local por el `photoPath` del contrato. |
| `src/lib/retry.ts` | Reintentos con backoff exponencial; no reintenta `ServiceError` ni operaciones no idempotentes. |
| `src/lib/cache.ts` | Caché JSON en AsyncStorage, con namespace por usuario. |
| `src/features/events/event-cache.ts` | Claves y actualización de la caché de eventos. |
| `src/features/events/use-event-list.ts` / `use-event.ts` | Listado y detalle con caché primero, revalidación y reintentos. |
| `src/features/events/use-attendance.ts` | Asistencia optimista con reversión y bloqueo de doble pulsación. |
| `src/hooks/useEvents.ts` | Hook reutilizable: listado paginado + mutaciones con caché y reintentos. |
| `.maestro/` | Flujos E2E: login, credenciales inválidas, crear evento (foto + GPS), asistir y permisos denegados. |

La caché es una copia local de lectura: permite abrir listas y detalles sin conexión y muestra el aviso «Mostrando datos guardados», pero **no sincroniza** cambios. Con los servicios simulados, los datos en memoria se reinician al cerrar la app, así que una mutación sobre un evento cacheado puede fallar y se revierte; al cerrar sesión se borra la caché del usuario.

Para E2E se necesita Maestro CLI y una compilación/emulador (`npm run test:e2e`). Los flujos usan `com.eventosapp.mobile`; con Expo Go hay que cambiar el `appId` a `host.exp.exponent` y abrir el enlace de la app. En Android 13+ «Galería» abre el selector de fotos del sistema y no requiere permiso global de fotos; en versiones anteriores se solicita el permiso. El CI de `.github/workflows/ci.yml` ejecuta `npm ci`, `npm run check` y `npm run check:contrast` en cada push/PR; `.github/workflows/e2e-android.yml` levanta un emulador Android y corre Maestro bajo demanda (`workflow_dispatch`). El informe técnico con los resultados de la ejecución en emulador está en [docs/PERIFERICOS_Y_OPTIMIZACION.md](docs/PERIFERICOS_Y_OPTIMIZACION.md).
