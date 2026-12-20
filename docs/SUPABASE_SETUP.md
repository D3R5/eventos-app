# Configuración de Supabase

Esta guía configura la base de datos, Auth y Storage. La app Expo usa Supabase si se configuran la URL y la clave publicable. Con ambos valores vacíos utiliza los mocks. Las comprobaciones por REST de esta guía se pueden ejecutar aunque las pantallas estén en desarrollo.

## 1. Crear el proyecto

1. En el [Dashboard de Supabase](https://supabase.com/dashboard), elige **New project**.
2. Asigna un nombre de proyecto y elige una región cercana a los usuarios. Guarda la contraseña de PostgreSQL en un gestor de contraseñas.
3. Espera a que el proyecto esté listo. Usa un proyecto de desarrollo nuevo para estas migraciones y la prueba con dos cuentas.

## 2. Aplicar las migraciones

Desde la raíz del repositorio y con la CLI de Supabase instalada, verifica que estás enlazando el proyecto de desarrollo. El identificador se encuentra en el Dashboard, dentro de **Connect** o en la configuración del proyecto.

```sh
supabase login
supabase init
supabase link --project-ref TU_PROJECT_REF
supabase db push --dry-run
supabase db push
supabase migration list
```

Ejecuta `supabase init` una sola vez para generar la configuración local si aún no existe `supabase/config.toml`. Al confirmar el plan, la CLI debe listar estas migraciones en este orden:

| Orden | Migración | Contenido |
| --- | --- | --- |
| 1 | `20261217000100_schema_and_rls.sql` | Tablas, índices, restricciones, perfil automático, permisos y RPC de asistencia. |
| 2 | `20261217000200_event_photos.sql` | Bucket privado, políticas de objetos y validación de referencias a fotos. |

Como alternativa, abre **SQL Editor**, ejecuta completo el primer archivo y espera a que termine. Después ejecuta completo el segundo. SQL Editor no registra por sí solo estas versiones en el historial de la CLI. Si empiezas con SQL Editor y luego adoptas la CLI, comprueba primero que ambos archivos se aplicaron por completo y registra esas versiones como aplicadas antes del próximo `db push`. [Migraciones de Supabase](https://supabase.com/docs/guides/deployment/database-migrations) · [Comando migration repair](https://supabase.com/docs/reference/cli/supabase-migration-repair).

## 3. Configurar Auth

1. En **Authentication**, abre la configuración de proveedores. Habilita **Email** y el registro de usuarios con correo y contraseña. Deja deshabilitado el inicio de sesión anónimo.
2. Mantén habilitada la confirmación por correo si forma parte del flujo que vas a usar. Para probar el inicio de sesión sin depender del envío de correos, el paso 7 usa dos usuarios de prueba confirmados por el administrador. Para probar el registro por correo con destinatarios externos, configura SMTP según corresponda. [Configuración de SMTP](https://supabase.com/docs/guides/auth/auth-smtp).
3. Supabase Auth crea el usuario y PostgreSQL crea su perfil. Al integrar el registro, envía el nombre visible como metadato `display_name`. Si está vacío, se usará `Usuario`. Los usuarios no anónimos que ya existían al aplicar la primera migración también reciben un perfil.
4. El correo de `UserProfile.email` procede del usuario autenticado de Auth. La tabla `profiles` guarda el ID y `display_name`, además de sus marcas de tiempo. El correo se mantiene en Auth.
5. En **Authentication → URL Configuration**, configura como **Site URL** una página HTTPS de tu equipo a la que pueda llegar la persona después de confirmar el correo. Mantén el enlace de confirmación estándar en la plantilla **Confirm sign up**. En este flujo el navegador confirma la cuenta y el usuario vuelve a la app para iniciar sesión. El enlace no abre la app ni inicia sesión automáticamente. [Configuración de Auth](https://supabase.com/docs/guides/auth/general-configuration).

## 4. Revisar Storage

1. En **Storage**, verifica que existe el bucket **event-photos** y que está marcado como **Private**. La segunda migración lo crea.
2. Confirma el límite de **5 MiB** (5.242.880 bytes) y los tipos aceptados `image/jpeg`, `image/png` e `image/webp`. El límite global del proyecto debe permitir al menos 5 MiB si quieres alcanzar ese máximo. Storage aplica el límite y la lista MIME en la carga. La lista de tipos no verifica por sí sola el contenido binario del archivo. [Límites de Storage](https://supabase.com/docs/guides/storage/uploads/file-limits).
3. Para cada carga genera una ruta `<uuid-del-usuario>/<uuid-de-la-foto>.<extensión>` en minúsculas. Usa `jpg` o `jpeg` para JPEG, `png` para PNG y `webp` para WebP. Carga con la sesión del usuario y sin sobrescritura. Storage asigna el propietario a partir de la sesión y su restricción única por bucket y nombre impide duplicar la ruta. [Propiedad de los objetos](https://supabase.com/docs/guides/storage/security/ownership).
4. Guarda solo esa ruta en `events.photo_path`. Al vincularla, PostgreSQL comprueba que exista en el bucket y pertenezca al dueño del evento. Cada usuario puede leer sus propias fotos aun sin vincularlas. Otros usuarios autenticados solo pueden leer las vinculadas a eventos. Una solicitud sin sesión queda bloqueada. Una URL firmada concede acceso a quien la posea hasta que expire. Para acceso sujeto a RLS en cada solicitud, usa descarga autenticada. [Buckets privados](https://supabase.com/docs/guides/storage/buckets/fundamentals) · [Descarga autenticada](https://supabase.com/docs/guides/storage/serving/downloads).
5. Para reemplazar una foto, sube una nueva, actualiza `photo_path` y borra la anterior si ya no se usa. Para quitarla, pon `photo_path` en `null` antes de borrar el archivo. El propietario solo puede borrar sus objetos sin referencias. No se declara una FK sobre la tabla administrada por Storage. Vincular un archivo y borrarlo son operaciones separadas. Evita ejecutarlas en paralelo para la misma ruta. Si una operación administrativa deja una referencia sin archivo, puedes limpiarla poniendo `photo_path` en `null`.

Al eliminar un evento, sus asistencias se eliminan en cascada. La foto queda en Storage y su dueño conserva acceso para borrarla cuando ya no tenga referencias. Al eliminar un usuario de Auth, la eliminación del perfil arrastra sus eventos y todas sus asistencias. Supabase puede impedir la eliminación de la cuenta si aún posee objetos en Storage. Para retirar una cuenta, identifica sus fotos, desvincula las de sus eventos, elimina sus objetos desde el Dashboard o la API de Storage y luego elimina el usuario de Auth. Gestiona la eliminación física por Storage. [Eliminación de usuarios](https://supabase.com/docs/guides/auth/managing-user-data#deleting-users) · [Eliminación de objetos](https://supabase.com/docs/guides/storage/management/delete-objects).

## 5. Obtener la URL y la clave publicable

Abre **Connect** y copia **Project URL** y **Publishable key**. También puedes encontrar la clave en **Settings → API Keys**. Copia `.env.example` a `.env.local` en la raíz y completa los dos valores:

```dotenv
EXPO_PUBLIC_SUPABASE_URL=https://TU_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
```

La clave publicable identifica la app. El JWT de cada usuario identifica la sesión para evaluar RLS. Mantén todas las credenciales privilegiadas fuera de `EXPO_PUBLIC_*` y del repositorio. Reinicia Metro después de completar `.env.local`. Una configuración parcial se informa al arrancar. [Claves de la API](https://supabase.com/docs/guides/getting-started/api-keys).

## 6. Verificar el esquema y los permisos

En **SQL Editor**, ejecuta estas consultas con la cuenta administradora para inspeccionar la configuración:

```sql
select c.relname, c.relrowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('profiles', 'events', 'event_attendees');

select conrelid::regclass as tabla, conname, pg_get_constraintdef(oid) as definicion
from pg_constraint
where conrelid in ('public.profiles'::regclass, 'public.events'::regclass,
                   'public.event_attendees'::regclass)
order by tabla, conname;

select tablename, indexname from pg_indexes
where schemaname = 'public' and tablename in ('profiles', 'events', 'event_attendees')
order by tablename, indexname;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where (schemaname = 'public' and tablename in ('profiles', 'events', 'event_attendees'))
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

select has_column_privilege('authenticated', 'public.events', 'owner_id', 'UPDATE')
       as puede_transferir,
       has_function_privilege('anon', 'public.event_attendance_summary(uuid[])', 'EXECUTE')
       as anon_puede_consultar_totales;

select id, public, file_size_limit, allowed_mime_types
from storage.buckets where id = 'event-photos';
```

Espera RLS activo en las tres tablas, una PK de dos columnas en asistencia, las FK con cascada, ambos indicadores de privilegios en `false` y el bucket en modo privado. Revisa que ninguna política permisiva previa en `storage.objects` alcance a `event-photos` y amplíe sus permisos. Las consultas administrativas por sí solas no validan que un usuario esté sujeto a RLS. Haz la comprobación con sesiones del paso 7.

### Matriz de permisos

Cada columna se refiere a un evento concreto. El usuario autenticado puede ser propietario de otros eventos.

| Operación | Anónimo | Autenticado ajeno al evento | Propietario del evento |
| --- | --- | --- | --- |
| Leer el evento y su total de asistentes | No | Sí | Sí |
| Crear un evento | No | Sí, a su nombre | Sí, a su nombre |
| Editar o borrar el evento | No | No | Sí |
| Cambiar el propietario | No | No | No |
| Leer, registrar o cancelar su propia asistencia | No | Sí | Sí |
| Leer o cambiar asistencias de otros usuarios | No | No | No |
| Leer o editar el nombre visible de su perfil | No | Sí | Sí |
| Crear o borrar perfiles directamente | No | No | No |
| Leer o editar perfiles ajenos | No | No | No |
| Leer la foto vinculada al evento | No | Sí | Sí |
| Leer fotos propias sin vincular | No | Sí | Sí |
| Subir una foto nueva | No | Sí, a su carpeta | Sí, a su carpeta |
| Sobrescribir o mover una foto existente | No | No | No |
| Borrar una foto propia sin referencias | No | Sí | Sí |
| Borrar una foto ajena o vinculada a un evento | No | No | No |

### Correspondencia con los contratos

`events.owner_id` corresponde a `ownerId`. `starts_at`, `ends_at`, `created_at` y `updated_at` corresponden a sus equivalentes en camelCase. La ubicación contiene texto y puede tener un par de coordenadas. La categoría es texto para admitir los valores del contrato. El adaptador forma `coordinates` y resuelve `photoUrl` a partir de `photo_path`. Para cada página, `event_attendance_summary(uuid[])` devuelve `attendee_count` e `is_attending` sin exponer IDs de asistentes. Los índices apoyan la paginación por fecha e ID y el listado por dueño. El adaptador busca en título, descripción y lugar y compara la categoría completa. Las coincidencias ignoran mayúsculas y conservan la distinción entre caracteres con y sin tilde.

La lectura anónima del catálogo sigue disponible en el mock. En Supabase, los listados y el detalle requieren sesión. Las firmas de TypeScript se conservan.

## 7. Comprobar dos usuarios por REST

En **Authentication → Users**, crea dos cuentas de prueba confirmadas con contraseñas descartables. A será el propietario y B el asistente. Para verificar también la creación de perfil con metadatos, prueba un registro con `display_name` y confirma el correo antes del login. Usa Git Bash o cualquier shell Bash con `curl` y `jq` para los ejemplos. Los comandos solo deben apuntar al proyecto de desarrollo.

```bash
URL='https://TU_PROJECT_REF.supabase.co'
KEY='TU_CLAVE_PUBLICABLE'
login() (
  read -r -p "Correo de prueba: " email
  read -r -s -p "Contraseña de prueba: " password
  printf '\n' >&2
  jq -nc --arg email "$email" --arg password "$password" '{email:$email,password:$password}' |
    curl -fsS "$URL/auth/v1/token?grant_type=password" -H "apikey: $KEY" \
      -H 'Content-Type: application/json' --data-binary @-
)
SESSION_A=$(login)
SESSION_B=$(login)
JWT_A=$(jq -er '.access_token' <<<"$SESSION_A")
JWT_B=$(jq -er '.access_token' <<<"$SESSION_B")
A=$(jq -er '.user.id' <<<"$SESSION_A")
B=$(jq -er '.user.id' <<<"$SESSION_B")
unset SESSION_A SESSION_B

rest() {
  local token=$1 path=$2
  shift 2
  curl -sS "$URL/rest/v1/$path" -H "apikey: $KEY" -H "Authorization: Bearer $token" \
    -H 'Content-Type: application/json' -H 'Prefer: return=representation, missing=default' "$@"
}

CREATED=$(rest "$JWT_A" 'events' --data \
  '{"title":"Evento de prueba","description":"Prueba RLS","category":"Tecnología","location":"Santiago","starts_at":"2030-01-01T18:00:00Z"}')
EVENT=$(jq -er '.[0].id' <<<"$CREATED")
```

Sigue esta secuencia con el evento creado:

```bash
# Anónimo: acceso rechazado. B: lectura permitida.
curl -i "$URL/rest/v1/events?select=id" -H "apikey: $KEY"
rest "$JWT_B" "events?id=eq.$EVENT"

# B: edición y borrado ajenos sin filas afectadas. A: transferir se rechaza.
rest "$JWT_B" "events?id=eq.$EVENT" -X PATCH --data '{"title":"Cambio ajeno"}'
rest "$JWT_B" "events?id=eq.$EVENT" -X DELETE
rest "$JWT_A" "events?id=eq.$EVENT" -X PATCH --data "{\"owner_id\":\"$B\"}"

# B: asistencia propia permitida. Un segundo INSERT sin deduplicación se rechaza.
rest "$JWT_B" 'event_attendees' --data "{\"event_id\":\"$EVENT\"}"
rest "$JWT_B" 'event_attendees' --data "{\"event_id\":\"$EVENT\"}"
rest "$JWT_A" "event_attendees?event_id=eq.$EVENT"
rest "$JWT_A" 'rpc/event_attendance_summary' --data "{\"event_ids\":[\"$EVENT\"]}"
rest "$JWT_B" 'rpc/event_attendance_summary' --data "{\"event_ids\":[\"$EVENT\"]}"

# B ve su perfil, actualiza su nombre y no puede modificar el de A.
rest "$JWT_B" 'profiles?select=id,display_name'
rest "$JWT_B" "profiles?id=eq.$B" -X PATCH --data '{"display_name":"Asistente de prueba"}'
rest "$JWT_B" "profiles?id=eq.$A" -X PATCH --data '{"display_name":"Cambio ajeno"}'
```

La consulta directa a `event_attendees` como A debe devolver `[]`. El RPC debe devolver `attendee_count: 1` para los dos usuarios e `is_attending: true` solo para B. Prueba además enviar `owner_id` de A en un evento creado por B y `user_id` de A en una asistencia creada por B. RLS debe rechazar ambos. Con A, prueba una edición que envíe solo una coordenada o una hora de término anterior al inicio. PostgreSQL debe rechazar ambas. Para cancelar la asistencia como B usa `DELETE /rest/v1/event_attendees?event_id=eq.<ID>` y repite el RPC para ver el total en cero.

Para comprobar Storage, coloca una foto de prueba llamada `foto.jpg` de menos de 5 MiB en el directorio actual y ejecuta:

```bash
PHOTO="$A/$(node -p 'require("node:crypto").randomUUID()').jpg"
OBJECT="$URL/storage/v1/object/event-photos/$PHOTO"
READ="$URL/storage/v1/object/authenticated/event-photos/$PHOTO"

# B no puede subir a la carpeta de A. A sí puede.
curl -i "$OBJECT" -H "apikey: $KEY" -H "Authorization: Bearer $JWT_B" \
  -H 'Content-Type: image/jpeg' --data-binary @foto.jpg
curl -i "$OBJECT" -H "apikey: $KEY" -H "Authorization: Bearer $JWT_A" \
  -H 'Content-Type: image/jpeg' --data-binary @foto.jpg

# B no puede leer la foto suelta. Después de vincularla, debe poder leerla.
curl -I "$READ" -H "apikey: $KEY" -H "Authorization: Bearer $JWT_B"
rest "$JWT_A" "events?id=eq.$EVENT" -X PATCH --data "{\"photo_path\":\"$PHOTO\"}"
curl -I "$READ" -H "apikey: $KEY" -H "Authorization: Bearer $JWT_B"
curl -I "$READ" -H "apikey: $KEY"
```

Verifica que el bucket rechaza una carga con MIME `text/plain` y otra de más de 5 MiB con un MIME permitido, usando rutas nuevas válidas. Comprueba que una subida repetida a la ruta original no sobrescribe el archivo. Prueba borrar la foto vinculada como A y como B y verifica que sigue disponible para ambos. Al terminar, A puede borrar el evento de prueba, y luego la foto con `DELETE /storage/v1/object/event-photos/<ruta>` usando su sesión. Si B vuelve a asistir antes del borrado, verifica que su fila de asistencia también desaparece. Cierra la terminal o ejecuta `unset JWT_A JWT_B` para descartar los tokens.

## 8. Comprobar la sesión en Expo

Cuando las pantallas consuman `useAuth`, registra una cuenta, comprueba que el inicio de sesión espera la confirmación, abre el enlace del correo e inicia sesión en la app. Cierra y vuelve a abrir la app para verificar la restauración. La sesión utiliza el almacenamiento local de AsyncStorage y el SDK renueva sus tokens con la app en primer plano. Para comprobar la renovación, vuelve a consultar eventos cuando el token de acceso inicial haya caducado. Por último, cierra sesión y vuelve a abrir la app para comprobar que la sesión de ese dispositivo se eliminó.
