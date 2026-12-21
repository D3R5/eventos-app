# Interfaz, navegación y accesibilidad

Parte de Ezequiel (criterios 4, 5 y 6 de la rúbrica). La interfaz funciona hoy con los servicios simulados de `@/services`. Para probarla, usa la cuenta `organizador@example.test` / `eventos-demo` o registra una cuenta nueva.

## Capturas (iPhone, Expo Go)

| Eventos | Detalle | Formulario con errores | VoiceOver |
|:---:|:---:|:---:|:---:|
| <img src="capturas/interfaz/01-eventos.jpg" width="200" alt="Pestaña Eventos con resumen, tira de días, búsqueda, filtros y lista agrupada por día"> | <img src="capturas/interfaz/02-detalle-evento.jpg" width="200" alt="Detalle de un evento propio con Cancelar asistencia, Compartir, Editar y Eliminar"> | <img src="capturas/interfaz/03-formulario-errores.jpg" width="200" alt="Formulario de nuevo evento con mensajes de error bajo la categoría y el lugar"> | <img src="capturas/interfaz/04-voiceover.jpg" width="200" alt="Lista de eventos con el foco de VoiceOver sobre una tarjeta"> |

## Navegación (Expo Router)

```
src/app/
├── _layout.tsx              Raíz: sesión + guardia (con sesión → app, sin sesión → auth)
├── (auth)/
│   ├── login.tsx            Inicio de sesión
│   └── register.tsx         Registro (contempla confirmación por correo si el backend la pide)
└── (app)/
    ├── _layout.tsx          Pila: pestañas, detalle y formularios
    ├── (tabs)/
    │   ├── index.tsx        Eventos: resumen, tira de días, búsqueda, filtros y paginación
    │   ├── mine.tsx         Mis eventos: «Creados por mí» y «Asistiré»
    │   └── profile.tsx      Perfil: datos, contadores y cerrar sesión
    └── event/
        ├── [id].tsx         Detalle: asistir/cancelar, ver en el mapa, agregar al calendario, compartir, editar y eliminar (dueño)
        ├── new.tsx          Crear evento (modal)
        └── edit/[id].tsx    Editar evento (modal, solo dueño)
```

Con `Stack.Protected` el usuario nunca ve pantallas de la app sin sesión, y al cerrar sesión vuelve solo al inicio de sesión.

## Componentes reutilizables (`src/ui/`)

| Componente | Uso |
|---|---|
| `theme.ts` | Colores, espaciado, radios y escala tipográfica (tokens de diseño) |
| `Button` | Primario, secundario, peligro y fantasma; con ícono y estado de carga |
| `TextField` | Etiqueta visible, ayuda, error y botón para mostrar la contraseña |
| `ChipGroup` | Selección única (filtros y categoría) |
| `StateView` | Estados de carga, vacío y error con acción |
| `focus.ts` | Anillo de foco para navegar con teclado |
| `text.tsx` / `a11y.ts` | Texto con idioma español declarado para lectores de pantalla |

En `src/features/events/` están la tarjeta, la lista paginada agrupada por día, el formulario, el selector de fecha y hora nativo, la tira de días (`WeekStrip`) y la tarjeta de resumen (`SummaryCard`).

### Pantalla Eventos

- **Resumen:** eventos de la semana mostrada, eventos próximos a los que asistirás y los que organizas.
- **Tira de días:** semana de lunes a domingo con flechas para cambiar de semana. El punto bajo el número indica que ese día tiene eventos; tocar un día muestra solo sus eventos y tocarlo otra vez lo quita.
- **Lista agrupada por día:** encabezados como «JUEVES, 24 DIC · 3 eventos». Cada tarjeta muestra la hora y la duración a la izquierda y un borde de color según el estado: morado (tu evento), verde (asistirás) y gris (finalizado), siempre con su etiqueta de texto.

## Principios de diseño aplicados

| Principio | Cómo se aplicó |
|---|---|
| Jerarquía visual | Escala tipográfica 13 / 15 / 17 / 20 / 26 / 32. Los números del resumen y la hora de cada evento son lo primero que se lee; después el título y al final los datos secundarios en gris |
| Contraste | Texto oscuro sobre fondo claro; el morado se reserva para acciones y estados activos; rojo solo para acciones destructivas |
| Balance | Tarjetas del mismo ancho y márgenes; el botón flotante «Crear evento» compensa la lista a la derecha |
| Ritmo | Separaciones de 4/8/12/16/24/32 px, tarjetas con el mismo radio y sombra, y la lista agrupada por día con encabezados regulares |
| Proporción | Zonas táctiles de 48 px o más; la acción principal (Asistiré) ocupa todo el ancho |

## Accesibilidad — WCAG 2.2 nivel AA

| Criterio | Cómo se cumple |
|---|---|
| 1.1.1 Contenido no textual | Íconos decorativos ocultos al lector; botones de solo ícono con etiqueta («Borrar búsqueda», «Mostrar contraseña»); la foto tiene descripción |
| 1.3.1 Información y relaciones | Títulos con `accessibilityRole="header"`; filtros como grupo de opciones (`radiogroup` / `radio`); cada campo tiene su etiqueta |
| 1.3.5 Propósito de los campos | `autoComplete` y `textContentType` en nombre, correo y contraseñas |
| 1.4.1 Uso del color | Chips elegidos llevan ✓ además del color; los errores llevan texto, no solo borde rojo; el borde de color de cada tarjeta va con su etiqueta «Tu evento», «Asistirás» o «Finalizado»; el punto de los días con eventos se dice con palabras al lector de pantalla |
| 1.4.3 Contraste del texto | Todas las combinaciones ≥ 4,5:1 (`npm run check:contrast`) |
| 1.4.4 / 1.4.12 Tamaño del texto | Se respeta el tamaño de letra del sistema (sin límite de escala); los contenedores crecen con el texto |
| 1.4.11 Contraste de componentes | Bordes de campos, chips y selectores ≥ 3:1; anillo de foco ≥ 15:1 |
| 2.1.1 / 2.4.7 Teclado y foco visible | Todos los controles son enfocables y muestran un anillo de foco de 3 px |
| 2.4.6 Títulos y etiquetas | Cada pantalla tiene título en la cabecera; las secciones del formulario tienen encabezado |
| 2.5.3 Etiqueta en el nombre | El nombre accesible empieza con el texto visible (por ejemplo, «Eventos, explorar todos los eventos») |
| 2.5.8 Tamaño del objetivo | Objetivos de 44–48 px como mínimo (WCAG pide 24 px) |
| 3.1.1 / 3.1.2 Idioma | Todos los textos (componente `Text` de `src/ui/text.tsx`) y las etiquetas accesibles declaran `accessibilityLanguage="es"` (español sin país, para que VoiceOver use cualquier voz en español instalada) (`src/ui/a11y.ts`) y la app declara español como idioma en iOS (`app.json`), para que VoiceOver lea con voz en español y no con acento inglés |
| 3.3.1 / 3.3.3 Identificación y sugerencia de errores | Mensaje bajo cada campo que dice qué corregir; se anuncia cuántos campos hay que revisar |
| 3.3.2 Etiquetas o instrucciones | Etiquetas siempre visibles (no solo marcador de posición); aviso de campos obligatorios; ayuda de largo mínimo de contraseña |
| 3.3.4 Prevención de errores | Eliminar un evento y cerrar sesión piden confirmación |
| 3.3.8 Autenticación accesible | Se permite pegar y usar el gestor de contraseñas |
| 4.1.2 Nombre, función y valor | Roles y estados (`disabled`, `busy`, `checked`) en botones, chips e interruptores |
| 4.1.3 Mensajes de estado | Cantidad de resultados, errores y acciones («Te anotaste en el evento», «Evento eliminado») se anuncian sin mover el foco |

### Pruebas manuales pendientes (con el teléfono)

- [ ] TalkBack (Android) y VoiceOver (iOS): recorrer login → lista → detalle → asistir → crear evento.
  En Expo Go, las palabras que agrega el sistema ("button", "text field", "selected") pueden sonar en inglés, porque salen del idioma de Expo Go. En una compilación propia de la app (`npx expo run:ios` o EAS) se aplica el español de `app.json` y se dicen "botón", "campo de texto", "seleccionado".
- [ ] Teclado físico o Switch Access: llegar a todos los botones con Tab y ver el anillo de foco.
- [ ] Tamaño de letra del sistema al máximo: nada se corta ni se superpone.
- [ ] Accessibility Scanner (Android) en cada pantalla.

## Notas para el resto del equipo

**Enderson**
- `src/features/events/use-event-list.ts` es una versión mínima. Puedes agregarle la caché, los reintentos y la actualización optimista, o reemplazarlo, siempre que devuelva lo mismo (`EventListState`). Las pantallas no cambian.
- El botón Asistir del detalle (`src/app/(app)/event/[id].tsx`, `toggleAttendance`) todavía espera la respuesta; ahí va la actualización optimista.
- Foto y ubicación: `EventForm` acepta `renderAttachments(values, update)`; tu componente usa `update({ photoPath, coordinates })`. Se muestra en la sección «Dónde». La foto ya se muestra en el detalle si el evento trae `photoUrl`.

**Diego**
- La sesión se lee con `useSession()` (`src/features/session/session-provider.tsx`), que solo usa `services.auth`. Al conectar Supabase no hay que cambiar nada en las pantallas.
- Los mensajes de error que se muestran son los de `ServiceError.message`; conviene que el adaptador de Supabase los traduzca igual que los mocks.
