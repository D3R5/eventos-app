# Eventos

Base móvil para gestionar eventos con React Native, Expo, Expo Router y TypeScript estricto. La fase 1 contiene contratos y servicios simulados en memoria. Se puede iniciar el proyecto sin una cuenta de Supabase ni variables de entorno.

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
| `src/services/` | Punto de importación de los servicios y adaptadores simulados. |
| `docs/` | Enunciado, división del equipo y documentación de los contratos. |

Consulta [el contrato de la API](docs/API_CONTRACT.md) para copiar ejemplos y probar con la cuenta ficticia.

## Elección tecnológica

React Native permite compartir el código de la app entre Android e iOS y utilizar componentes nativos. Expo facilita el arranque y la integración de módulos móviles para cámara y ubicación. TypeScript permite que pantallas, hooks y servicios compartan los mismos tipos. Expo Router define las rutas en el sistema de archivos. [Documentación de Expo Router](https://docs.expo.dev/router/introduction/).

Los contratos separan el acceso a datos de la interfaz. El patrón repositorio concentra las operaciones de eventos y los adaptadores en memoria permiten desarrollar en paralelo. La integración prevista usará Supabase Auth para la identidad, PostgreSQL y REST Data API para los eventos y la asistencia, y Storage para las fotos. Las políticas de acceso deberán hacerse cumplir en Supabase.

`.env.example` reserva la URL y la clave publicable de Supabase para esa integración. Los valores `EXPO_PUBLIC_*` forman parte del paquete de la app y son visibles para el cliente. Guarda cualquier configuración local en `.env.local` y mantén las claves de servidor fuera del proyecto.
