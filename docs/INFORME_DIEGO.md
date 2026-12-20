# Arquitectura e integración de la aplicación de eventos

**Diego Rivera · Criterios 1, 2 y 8**

### Fundamentos y arquitectura

La aplicación se desarrolló con React Native, Expo y TypeScript según la alternativa tecnológica autorizada. React permite describir la interfaz mediante componentes que reciben propiedades y se actualizan al cambiar su estado. React Native utiliza este modelo para montar vistas de Android e iOS. Expo facilita la configuración móvil y aporta módulos nativos. Expo Router organiza los layouts y rutas mediante archivos. TypeScript en modo estricto verifica los contratos compartidos y obliga a tratar explícitamente valores como una sesión o una foto ausentes. [Fundamentos de React Native](https://reactnative.dev/docs/intro-react-native-components) · [Expo Router](https://docs.expo.dev/router/introduction/) · [TypeScript](https://www.typescriptlang.org/docs/handbook/2/basic-types.html).

### Patrones de diseño

El patrón Repository concentra las operaciones de eventos en `EventRepository`, con una implementación en memoria y otra conectada a Supabase. Los adaptadores convierten filas y sesiones del SDK en tipos de la aplicación, traducen errores y procesan la URI local de una foto. Esta separación permitió desarrollar y probar consumidores con los mismos contratos antes de disponer del backend. El layout raíz compone `AuthProvider` y `Slot`. El proveedor recibe la ruta hija como prop, mantiene sesión, carga y error con `useState`, y usa `useEffect` para sincronizarse con Auth y el estado de la app. Los componentes descendientes acceden a ese estado mediante Context API y `useAuth`. [Context API](https://react.dev/reference/react/useContext).

### API, datos y seguridad

Se eligió Supabase porque integra autenticación, PostgreSQL, acceso REST y almacenamiento privado. El SDK transmite la clave publicable y, tras iniciar sesión, el JWT de usuario por HTTPS. PostgreSQL relaciona `profiles` con `auth.users`, los eventos con su propietario y las asistencias con el usuario y el evento. La clave primaria compuesta evita inscripciones duplicadas. Las políticas RLS bloquean el acceso anónimo y restringen la edición, el borrado y los datos personales a sus titulares. Las fotos se guardan en un bucket privado. El cliente obtiene URLs firmadas de cinco minutos para mostrar las imágenes autorizadas. [Data REST API](https://supabase.com/docs/guides/api) · [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Storage privado](https://supabase.com/docs/guides/storage/buckets/fundamentals).

Las 26 pruebas y comprobaciones aprobadas incluyen 8 unitarias, 3 con mocks y 15 frente a Supabase real. La integración verificó autenticación de cuentas existentes, operaciones de eventos, asistencia, permisos y fotos. Quedan pendientes el registro real de una cuenta nueva y las comprobaciones específicas en Android. [Resultados y alcance](PRUEBAS_DIEGO.md).
