# Evidencias de Diego Rivera

El índice reúne capturas de la terminal, de archivos reales del proyecto y del Dashboard de Supabase. Las imágenes están en [`docs/capturas/backend/`](capturas/backend/). Se revisó que no mostraran contraseñas, valores de claves, tokens ni URLs firmadas completas.

## Capturas obtenidas

| Archivo | Origen y qué demuestra | Criterio |
| --- | --- | --- |
| [01-npm-run-check.png](capturas/backend/01-npm-run-check.png) | PowerShell ejecutó `npm.cmd run check`. Se observa TypeScript sin errores, compatibilidad de Expo y código de salida cero. | 1 |
| [02-npm-test.png](capturas/backend/02-npm-test.png) | PowerShell ejecutó `npm.cmd test`. El resultado muestra 8 pruebas unitarias y 3 con mocks, todas aprobadas. | 2 y 8 |
| [03-integracion-supabase-real.png](capturas/backend/03-integracion-supabase-real.png) | PowerShell leyó el informe guardado de la corrida real con dos cuentas y mostró I01 a I15. Auth respondió 200, los recursos protegidos sin sesión devolvieron 401 y la descarga con URL firmada devolvió 200. | 8 |
| [04-estructura-proyecto.png](capturas/backend/04-estructura-proyecto.png) | `rg --files src supabase tests/diego` muestra el layout, el proveedor, los contratos, los dos tipos de servicios, el SQL y las pruebas. | 1 y 2 |
| [05-contrato-eventos.png](capturas/backend/05-contrato-eventos.png) | `src/contracts/events.ts` muestra `Event`, filtros, entradas, paginación y `EventRepository`. | 1 y 2 |
| [06-cliente-supabase.png](capturas/backend/06-cliente-supabase.png) | `src/services/supabase/client.ts` muestra la configuración por entorno, la validación de HTTPS y la persistencia de sesión. Solo se muestran los nombres de las variables. | 8 |
| [07-auth-provider-y-layout.png](capturas/backend/07-auth-provider-y-layout.png) | `src/auth/AuthProvider.tsx` muestra props, estado y el efecto de restauración. `src/app/_layout.tsx` muestra la composición de proveedor y ruta hija. | 1 y 2 |
| [08-repositorio-eventos.png](capturas/backend/08-repositorio-eventos.png) | `src/services/supabase/events.ts` muestra el cliente REST, la comprobación del dueño y la asistencia con `ignoreDuplicates`. | 2 y 8 |
| [09-supabase-modelo-relacional.png](capturas/backend/09-supabase-modelo-relacional.png) | **Database → Schema Visualizer** presenta las tres tablas, sus campos y las relaciones con `auth.users`. | 8 |
| [10-supabase-profiles.png](capturas/backend/10-supabase-profiles.png) | **Table Editor → public → profiles** muestra dos perfiles y el listado de las tres tablas. La vista usa el rol administrativo y documenta el esquema. La prueba I02 acredita qué ve cada usuario. | 8 |
| [11-supabase-autenticacion.png](capturas/backend/11-supabase-autenticacion.png) | **Authentication → Users** muestra las dos cuentas de prueba existentes y sus identificadores, que corresponden a los dos perfiles. | 8 |
| [12-supabase-politicas-rls.png](capturas/backend/12-supabase-politicas-rls.png) | **Database → Policies** muestra que RLS está activo y lista las reglas aplicadas a `authenticated` para eventos y asistencias. El aviso del Dashboard indica permisos personalizados. La prueba I01 acredita el rechazo anónimo. | 8 |
| [13-supabase-bucket-event-photos.png](capturas/backend/13-supabase-bucket-event-photos.png) | **Storage → Files → Buckets** muestra `event-photos`, tres políticas, el límite de tamaño y los tres MIME aceptados. Las pruebas I11 e I12 verifican el acceso privado. | 8 |

Las imágenes de terminal se capturaron directamente en ventanas de PowerShell. La imagen 03 muestra la lectura del informe original `.expo/diego-tests/dos-usuarios.json`. La fase 5 no repitió esa corrida. El desglose completo está en [PRUEBAS_DIEGO.md](PRUEBAS_DIEGO.md).

## Cómo repetir las evidencias

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:supabase:anon
```

En la terminal, captura el comando y su resumen final. Para mostrar la integración ya ejecutada sin revelar identificadores o rutas, abre una terminal PowerShell y usa:

```powershell
$informe = Get-Content -Raw -LiteralPath '.expo/diego-tests/dos-usuarios.json' | ConvertFrom-Json
$informe.checks | Select-Object id,state | Format-Table -AutoSize
```

Si hace falta una nueva corrida, ejecuta `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\diego\credenciales.ps1` e introduce las contraseñas con entrada oculta. Captura solo la salida de estado. Para complementar el código, muestra `src/services/index.ts` junto a `src/services/mock/events.ts` y `src/services/supabase/events.ts` para evidenciar la selección y la interfaz común. En las migraciones, muestra la PK de `event_attendees`, los `GRANT`, las políticas por propietario y la configuración de `event-photos`.

## Evidencias pendientes

| Evidencia | Qué abrir y qué capturar | Criterio |
| --- | --- | --- |
| Registro real de una cuenta nueva | Sigue I16 de [PRUEBAS_DIEGO.md](PRUEBAS_DIEGO.md) y ejecuta `credenciales.ps1 -Registro` con un buzón de prueba. En **Authentication → Users**, captura el estado del usuario temporal tras confirmar. En **Table Editor → profiles**, filtra por su ID y captura su perfil. Elimina solo esa cuenta y verifica la desaparición del perfil. | 8 |
| Android, sesión | Arranca un emulador desde **Android Studio → Device Manager** y verifica `adb devices -l`. Cuando estén integradas las pantallas, inicia Expo, abre la app e inicia sesión. Captura el listado al reabrir la app y después de volver a primer plano tras el vencimiento del token inicial. | 8 |
| Android, imagen y URL | Con el flujo de fotos integrado, sube una imagen de prueba y abre el detalle desde una segunda cuenta. Captura el detalle con la imagen y comprueba que vuelve a mostrarse al recargar después de que expire el enlace. | 8 |

ADB estaba instalado y `adb devices -l` devolvió una lista vacía. Para las capturas pendientes puedes usar:

```powershell
$adb = Join-Path $env:LOCALAPPDATA 'Android/Sdk/platform-tools/adb.exe'
& $adb devices -l
npx.cmd expo start
```

Con la app ya visible, escribe `a` en Expo si vas a abrirla en el emulador, realiza el caso y ejecuta desde otra terminal. Sustituye `ID_DEL_EMULADOR` por el identificador que devolvió ADB.

```powershell
$adb = Join-Path $env:LOCALAPPDATA 'Android/Sdk/platform-tools/adb.exe'
& $adb -s ID_DEL_EMULADOR shell screencap -p /sdcard/diego-sesion.png
& $adb -s ID_DEL_EMULADOR pull /sdcard/diego-sesion.png docs/capturas/backend/14-android-sesion.png
& $adb -s ID_DEL_EMULADOR shell screencap -p /sdcard/diego-foto.png
& $adb -s ID_DEL_EMULADOR pull /sdcard/diego-foto.png docs/capturas/backend/15-android-foto.png
```

Ejecuta cada par cuando esté visible su pantalla correspondiente. La ruta inicial de este alcance es temporal. La ejecución de estas verificaciones requiere que los flujos de interfaz del equipo estén disponibles.

## Herramientas y alcance de la captura

PowerShell abrió consolas dedicadas y Windows capturó cada ventana identificada. Se detectó Flameshot, pero la revisión automática rechazó la captura de pantalla completa por la posibilidad de incluir contenido ajeno al proyecto. La captura individual permitió completar las evidencias de Windows. La automatización del navegador no inicializó por un error de archivos de su entorno. Se usó la sesión existente de Brave para abrir y fotografiar únicamente vistas del proyecto. No se cambiaron ajustes de Supabase ni se repitieron las pruebas con credenciales.
