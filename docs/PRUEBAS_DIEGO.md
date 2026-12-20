# Pruebas de Diego Rivera

La fase 4 verifica los servicios de autenticación, eventos, asistencia y fotos. Las pruebas están bajo `tests/diego/`. El runner es `node:test` y el script `npm test` se limita a esta carpeta. Las pruebas de Android con Maestro y su automatización quedan en el alcance de Enderson.

**Balance de la fase 4.** Las 26 pruebas y comprobaciones aprobadas incluyen 8 unitarias, 3 con mocks y 15 contra Supabase real. No hubo fallos en la corrida final. `npm run check` pasó por separado y no se cuenta como una prueba adicional. Los 15 resultados reales fueron cotejados con `.expo/diego-tests/dos-usuarios.json`. El registro real (I16) y Android siguen pendientes.

## Ejecución

```powershell
npm.cmd run check
npm.cmd test
npm.cmd run test:supabase:anon
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\diego\credenciales.ps1
```

El comando anónimo usa la compilación que deja `npm test`. PowerShell ejecuta esa compilación antes de pedir las contraseñas ocultas de las cuentas de prueba existentes. La integración lee la URL HTTPS y la clave publicable de `.env.local`. Las contraseñas entran por la entrada estándar y las sesiones de prueba se mantienen en memoria. Los informes JSON en `.expo/diego-tests/` contienen estados, códigos HTTP, el marcador de cada corrida y los identificadores o rutas de prueba. Esa carpeta está ignorada por Git.

La suite de dos usuarios marca sus eventos con `diego-f4-<uuid>`, registra las rutas de las fotos y limpia en un bloque `finally`. Borra solo eventos que coincidan con el marcador en categoría y descripción y que pertenezcan a las cuentas de prueba. Después borra solo las rutas de objetos que la corrida intentó crear. La limpieza también se verifica mediante lecturas. Si falla la red o se interrumpe el proceso, revisa el marcador que figura en el informe y elimina solo los eventos y rutas de esa corrida. No uses credenciales privilegiadas para repetir las comprobaciones de permisos.

## Unitarias y con mocks

**Procedimiento común.** Ejecutar `npm.cmd test`. Las unitarias de los adaptadores usan el SDK real con respuestas HTTP controladas. Los mocks de la app se ejecutan en memoria. Node utiliza equivalentes de los módulos nativos necesarios para cargar los adaptadores.

**Resultado de la corrida local.** `npm.cmd run check` pasó con TypeScript y las dependencias de Expo al día. `npm.cmd test` pasó con 11 pruebas, 8 unitarias de los adaptadores y 3 con los mocks. En las primeras corridas se ajustaron dos datos de prueba que coincidían con la cuenta y el evento precargados. El código de producción se conservó.

| Caso y objetivo | Resultado esperado | Resultado real y estado | Código relacionado |
| --- | --- | --- | --- |
| U01 Traducir errores | Códigos de Auth, PostgreSQL y Storage se traducen a errores del contrato. | Aprobada. | `src/services/supabase/errors.ts` |
| U02 Validar registro | Entradas inválidas se rechazan sin red. Correo y nombre se normalizan. La confirmación permite sesión nula. | Aprobada. | `src/services/supabase/auth.ts` |
| U03 Mapear sesión | Login expone el perfil, logout elimina la sesión y un correo pendiente se informa como tal. | Aprobada. | `src/services/supabase/auth.ts` |
| U04 Validar entradas de eventos | Sesión ausente, ID incorrecto, fechas, coordenadas y paginación inválidas se rechazan antes de REST. | Aprobada. | `src/services/supabase/events.ts` |
| U05 Mapear evento | Se convierten fechas UTC, GPS, asistencia y URL. Las actualizaciones parciales conservan la distinción entre campos omitidos y nulos. | Aprobada. | `src/services/supabase/events.ts`, `photos.ts` |
| U06 Validar filtros | La búsqueda escapa caracteres de sintaxis y una página fuera del rango conserva el total. | Aprobada. | `src/services/supabase/events.ts` |
| U07 Manejar mutaciones ajenas y conflictos | El adaptador devuelve `FORBIDDEN` y traduce un conflicto de REST. | Aprobada. | `src/services/supabase/events.ts`, `errors.ts` |
| U08 Validar una imagen local | Storage exige sesión y rechaza URI remota y MIME no admitido. | Aprobada. | `src/services/supabase/photos.ts` |
| M01 Sesión y aislamiento | La sesión inicial es nula, el registro y logout avisan al suscriptor y otra instancia queda aislada. | Aprobada. Las cuentas de la prueba usan identificadores distintos de la cuenta demo. | `src/services/mock/auth.ts` |
| M02 CRUD y filtros en memoria | Se crea, consulta, actualiza y elimina. La búsqueda ignora tildes y mayúsculas. | Aprobada. | `src/services/mock/events.ts` |
| M03 Fotos y asistencia en memoria | Se enlaza una foto propia, se bloquean cambios ajenos y repetir asistencia o cancelación mantiene el total esperado. | Aprobada. | `src/services/mock/events.ts`, `storage.ts` |

## Integración con Supabase real

| Caso y objetivo | Procedimiento y resultado esperado | Resultado real y estado | Código relacionado |
| --- | --- | --- | --- |
| I01 Conexión y acceso anónimo | `npm.cmd run test:supabase:anon`. Auth responde 200. Las tres tablas y el RPC rechazan la lectura sin JWT. | **Aprobada.** Auth devolvió 200 y los cuatro recursos protegidos devolvieron 401 con código 42501. | `supabase/migrations/20261217000100_schema_and_rls.sql` |
| I02 Login y perfiles | Al iniciar sesión en ambas cuentas, cada usuario obtiene solo su perfil. | **Aprobada.** Las dos cuentas iniciaron sesión y cada una obtuvo solo su perfil. | `src/services/supabase/auth.ts`, migración de RLS |
| I03 Persistencia y renovación | Restaurar la sesión desde otro cliente que comparte el almacenamiento y renovar con Auth. Verificar la rotación sin mostrar tokens. | **Aprobada.** Se restauró la sesión entre clientes con almacenamiento compartido en memoria y Supabase rotó el token de renovación. | `src/services/supabase/client.ts`, `src/auth/AuthProvider.tsx` |
| I04 Creación y consulta | Crear dos eventos con marcador exclusivo y consultar el detalle desde la segunda cuenta. | **Aprobada.** El propietario creó dos eventos y la otra cuenta consultó el detalle con dueño, GPS y fecha correctos. | `src/services/supabase/events.ts` |
| I05 Búsqueda, filtros y páginas | Buscar caracteres literales, filtrar por categoría y por fechas, y verificar el total de dos páginas y una vacía. | **Aprobada.** La búsqueda de texto literal, los filtros y las dos páginas devolvieron los resultados previstos. La página posterior quedó vacía y conservó el total. | `src/services/supabase/events.ts` |
| I06 Edición y validación SQL | El propietario modifica ubicación y quita ambas coordenadas. PostgreSQL rechaza enviar solo una coordenada. | **Aprobada.** El propietario actualizó el lugar y quitó las coordenadas. PostgreSQL rechazó guardar una sola coordenada con el código 23514. | `src/services/supabase/events.ts`, migración de esquema |
| I07 Asistencia idempotente | Dos solicitudes del mismo usuario crean una fila. El total queda en uno y el evento aparece en su listado. | **Aprobada.** Dos solicitudes concurrentes produjeron una sola fila y un total de uno. El evento apareció en la lista del asistente. | `src/services/supabase/events.ts`, PK de `event_attendees` |
| I08 Permisos y propiedad | La segunda cuenta no puede editar ni borrar el evento. El propietario tampoco puede cambiar `owner_id`. | **Aprobada.** El adaptador y REST bloquearon la edición y el borrado ajenos. PostgreSQL rechazó la transferencia de propietario. | `src/services/supabase/events.ts`, migración de RLS |
| I09 Perfil y asistencia ajenos | Consultar, editar o borrar filas ajenas queda bloqueado. El intento de modificar el perfil usa un valor inválido que evita cambios aun si faltara RLS. | **Aprobada.** La sesión ajena no pudo modificar el perfil ni leer, editar o borrar la asistencia del otro usuario. | Migración de RLS |
| I10 Cancelación idempotente | Dos cancelaciones dejan el total en cero y `isAttending` en falso. | **Aprobada.** Dos cancelaciones dejaron el total en cero y el indicador de asistencia en falso. | `src/services/supabase/events.ts` |
| I11 Storage privado | Subir y vincular una foto propia. Bloquear la lectura ajena previa al vínculo, la carga en carpetas de otros usuarios y el borrado de una foto vinculada. Permitir la lectura autenticada de la foto vinculada. | **Aprobada.** El dueño subió y vinculó la foto. La otra cuenta solo pudo leerla una vez vinculada. Se rechazó escribir en carpeta ajena y borrar la foto vinculada. | `src/services/supabase/photos.ts`, `supabase/migrations/20261217000200_event_photos.sql` |
| I12 URL firmada | Una URL firmada descarga la imagen sin sesión. El rol anónimo no puede descargarla directamente ni emitir una URL. | **Aprobada.** La descarga con URL firmada devolvió HTTP 200 y el contenido esperado. El anónimo no pudo emitir una URL ni descargar la foto directamente. | `src/services/supabase/photos.ts`, migración de Storage |
| I13 Borrado y cascada | El propietario borra el evento y deja de existir su asistencia. | **Aprobada.** El propietario borró el evento y su asistencia desapareció en cascada. | `src/services/supabase/events.ts`, migración de esquema |
| I14 Limpieza | Borrar y comprobar la ausencia de los eventos y fotos marcados por la corrida. | **Aprobada.** La suite verificó que no quedaran los eventos ni las fotos de su corrida. | `tests/diego/supabase.integration.cjs` |
| I15 Logout | La sesión de prueba deja de existir al volver a leer el almacenamiento. | **Aprobada.** Se cerraron ambas sesiones de prueba y se verificó que no quedaran en el almacenamiento utilizado por la suite. | `src/services/supabase/auth.ts` |
| I16 Registro real | Usar un correo nuevo de prueba. Auth registra la cuenta y el trigger crea su perfil. Según la configuración, el registro devuelve una sesión o requiere confirmación. | Pendiente de un buzón de prueba y eliminación de la cuenta temporal por quien administra el proyecto. | `src/services/supabase/auth.ts`, migración de esquema |

### Procedimiento de registro real

Ejecuta el registro de manera separada cuando dispongas de un correo de prueba nuevo y acceso al Dashboard para retirarlo al terminar:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\tests\diego\credenciales.ps1 -Registro
```

El informe `.expo/diego-tests/registro.json` identifica el usuario devuelto y el marcador de su nombre. Si se requiere confirmación, abre el correo, confirma y verifica que la cuenta pueda iniciar sesión. En **Authentication → Users**, confirma que el ID, el correo y el marcador corresponden a la cuenta recién creada. En `profiles` verifica el mismo ID y nombre. Elimina únicamente esa cuenta desde **Authentication → Users**. La FK elimina su perfil en cascada. Conserva la política de correo y RLS del proyecto. Las dos cuentas que ya existían no se usan para registrar ni se eliminan.

## Android y evidencias manuales

| Caso | Procedimiento y resultado esperado | Resultado real y estado |
| --- | --- | --- |
| A01 Restaurar y renovar sesión | Con la interfaz integrada, iniciar sesión, cerrar y reabrir la app. Luego volver al primer plano y consultar eventos tras el vencimiento del token inicial. La sesión y el listado siguen disponibles. | Pendiente en dispositivo. La integración Node usa almacenamiento en memoria y no verifica AsyncStorage ni AppState nativos. |
| A02 Foto y URL firmada | Con el flujo del equipo integrado, subir una foto local, abrir el detalle con otra cuenta y volver a consultarlo después del vencimiento de la URL. La imagen vuelve a cargarse. | Pendiente en dispositivo. La suite Node lee una imagen de prueba sin abrir cámara ni solicitar permisos. |

Captura la salida de resumen de `npm.cmd run check` y `npm.cmd test`, el informe anónimo y el resumen de la ejecución con dos cuentas. Para registro, captura el perfil de prueba antes y después de eliminar la cuenta y el estado de confirmación si aplica. En Android, captura el listado restaurado y el detalle con la imagen según los casos A01 y A02. Recorta terminales y pantallas para excluir credenciales, tokens y URL firmadas completas. Consulta el [índice de evidencias](EVIDENCIAS_DIEGO.md) para distinguir las capturas disponibles de las pendientes.
