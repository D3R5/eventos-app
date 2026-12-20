# Eventos

Base móvil para gestionar eventos con React Native, Expo, Expo Router y TypeScript estricto. La app puede usar Supabase o los servicios simulados en memoria.

## Inicio local

Requiere Node.js 22.13 o superior y npm.

```sh
npm ci
npm run check
npm start
```

En la terminal de vs code o en powershell, usa `npm.cmd` si la política de ejecución bloquea `npm.ps1`. `npm run android` abre la app en un dispositivo o emulador Android configurado. `npm run ios` requiere macOS y un simulador iOS configurado. Para abrirla con Expo Go, usa una versión compatible con SDK 58. Con los servicios simulados, inicia sesión con `organizador@example.test` / `eventos-demo` o registra una cuenta nueva.

`npm run check` ejecuta TypeScript sin emitir archivos y la comprobación de compatibilidad de Expo. Esta última puede consultar el servicio de Expo por red. `npm run check:contrast` comprueba que los colores del tema cumplan el contraste de WCAG 2.2 AA.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `src/app/` | Rutas de Expo Router: inicio de sesión, pestañas, detalle y formularios. Ver [docs/INTERFAZ.md](docs/INTERFAZ.md). |
| `src/features/` | Pantallas y lógica de interfaz por funcionalidad (eventos, sesión). |
| `src/ui/` | Tema visual y componentes reutilizables accesibles. |
| `src/contracts/` | Tipos, interfaces y errores compartidos. |
| `src/auth/` | Proveedor de autenticación y acceso a la sesión desde React. |
| `src/services/` | Punto de importación de los servicios y adaptadores de Supabase y mocks. |
| `supabase/migrations/` | Esquema PostgreSQL, RLS y configuración del bucket de fotos. |
| `docs/` | Enunciado, división del equipo y documentación de los contratos. |

Consulta [el contrato de la API](docs/API_CONTRACT.md) para copiar ejemplos y probar con la cuenta ficticia.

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

Para E2E se necesita Maestro CLI y una compilación/emulador (`npm run test:e2e`). Los flujos usan `com.eventosapp.mobile`; con Expo Go hay que cambiar el `appId` a `host.exp.exponent` y abrir el enlace de la app. En Android 13+ «Galería» abre el selector de fotos del sistema y no requiere permiso global de fotos; en versiones anteriores se solicita el permiso. El CI de `.github/workflows/ci.yml` ejecuta `npm ci`, `npm run check` y `npm run check:contrast` en cada push/PR; `.github/workflows/e2e-android.yml` levanta un emulador Android y corre Maestro bajo demanda (`workflow_dispatch`). El informe técnico con los resultados de la ejecución en emulador está en [docs/INFORME_ENDERSON.md](docs/INFORME_ENDERSON.md).
