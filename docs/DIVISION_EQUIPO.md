la división del examen final 

Qué hacemos: una app de eventos en un repo nuevo, con estas tecnologías (React Native + Expo + TypeScript, Maestro y GitHub Actions). El profe dijo que podemos usar lo que queramos si lo justificamos. Lo principal es una API REST con autenticación y CRUD de eventos. Las notificaciones y la sincronización en tiempo real no se evalúan, y el calendario pesa poco (solo si sobra tiempo).

Nos dividimos según la rúbrica:
Ezequiel: interfaz (crit. 4, 5 y 6 · 36 pts)
- Navegación (Eventos / Mis eventos / Perfil), detalle y formulario de evento
- Lista con búsqueda, filtros y estados de carga, vacío y error
- Pantallas de login/registro, botón Asistir y Compartir
- Accesibilidad (lector de pantalla, contraste, botones grandes)
- Informe: diseño de UI + portada, y armo el documento final

Diego: backend, API y arquitectura (crit. 1, 2 y 8 · 32 pts)
- Elegís vos el backend y la autenticación con Supabase y se justifica la elección.
- Creás el repo nuevo y nos agregás
- Contrato de datos (tipo Evento + interfaz del repositorio) el primer día, así podemos avanzar en paralelo
- Login, registro, sesión, CRUD de eventos, asistencia y subida de fotos
- Que cada usuario solo pueda editar o borrar lo suyo, y nada de claves secretas en el repo
- Informe: conceptos y arquitectura del framework + patrones de diseño + integración con la API

Enderson: periféricos, optimización y pruebas (crit. 3, 7 y 9 · 32 pts)
- Traer y adaptar cámara, GPS y permisos del repo anterior y conectarlos al formulario
- Hook de eventos, caché para abrir la app sin conexión
- Optimizar: botón Asistir instantáneo, paginación, fotos comprimidas, reintentos
- Pruebas y flujo E2E con Maestro (login → crear evento → asistir)
- Informe: comparación de frameworks + justificación de tecnologías + periféricos y optimización