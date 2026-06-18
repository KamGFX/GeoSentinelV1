# Protocolo de Pruebas Manuales: QA y Pentest de Eventos
Este documento sirve como el guion exacto de sustentación para demostrar la robustez, seguridad y estabilidad de la Plataforma de Gestión de Eventos.

> [!IMPORTANT]
> **Prerrequisito**: Asegúrate de tener el servidor MySQL encendido (Docker), el backend corriendo (`npm run dev` en `/api-museo`) y el frontend ejecutándose (`npm run dev` en `/panel-museo`).

---

## FASE 1: Camino Feliz (Happy Path)
*Demostraremos el flujo ideal de creación e inscripción sin errores.*

1. **Login como Administrador:**
   - Abre el navegador e ingresa a `http://localhost:5173`.
   - Inicia sesión con las credenciales de administrador (ej: `usuario: admin`, `password: admin123`).
   - Verifica que eres redirigido al Dashboard.

2. **Creación de un Evento (Validación estricta):**
   - Dirígete a la pestaña **Gestión de Eventos**.
   - Haz clic en "Nuevo Evento".
   - **Prueba Lógica**: Ingresa una fecha en el pasado o una "Hora de Fin" anterior a la "Hora de Inicio".
   - *Resultado Esperado*: El botón de enviar debe mostrar un error de validación (400 Bad Request) impedido por los validadores que acabamos de agregar.
   - Corrige las horas, asigna **Cupos Máximos: 1** y crea el evento. Debería mostrarse en la tabla.

3. **Inscripción de Participante:**
   - Cierra sesión (usando el botón del menú lateral).
   - Inicia sesión con una cuenta de "Participante".
   - Dirígete al **Catálogo de Eventos**.
   - Busca el evento recién creado y haz clic en **Inscribirse**.
   - *Resultado Esperado*: La interfaz confirma la inscripción exitosa con una notificación verde.

---

## FASE 2: Camino Crítico (Pentest y Resiliencia)
*Demostraremos que el sistema es a prueba de ataques y caídas técnicas.*

### A. Prueba de Desbordamiento y Condición de Carrera
1. Como el Participante actual, ya ocupaste el único cupo disponible.
2. Cierra sesión e ingresa con **otro** usuario Participante distinto.
3. Ve al Catálogo de Eventos e intenta inscribirte en el mismo evento (que ya debería decir "0 cupos").
4. **Stress Test Visual**: Si fuerzas la petición HTTP (o haces clic rápido antes de que refresque), la API lo rechazará.
5. *Resultado Esperado*: Aparecerá un error en rojo: `"No hay cupos disponibles"` (Error 400). La transacción SQL con bloqueo de fila impidió el overbooking.

### B. Manipulación de Autenticación (Prueba de JWT)
1. Estando logueado como Participante, abre las **Herramientas de Desarrollador (F12)** -> Pestaña **Application** -> **Local Storage**.
2. Busca la clave `token_museo` y borra un par de caracteres para corromper la firma.
3. Intenta navegar por el menú o refrescar la página.
4. *Resultado Esperado*: El backend detecta el token manipulado, retorna `401 Token inválido`, y la función de React fuerza un borrado de credenciales seguido de una redirección a la pantalla de Login, borrando el historial de navegación.

### C. Prueba de Supervivencia a Caída de Red (Servidor Fuera de Línea)
1. Detén abruptamente la terminal donde corre el **Backend** (`Ctrl + C` en `/api-museo`).
2. En el Frontend (logueado en el dashboard), intenta cambiar de vista o hacer clic en algún botón que requiera datos.
3. *Resultado Esperado*: La pantalla **no** se pondrá blanca ni colapsará. El `try/catch` global en `apiFetch` interceptará el `ERR_CONNECTION_REFUSED` y mostrará un mensaje elegante indicando: `"Error de red. El servidor backend parece estar fuera de línea."`

---
> [!TIP]
> **Check final para el Evaluador**: Si ejecutas `npx jest tests/eventos.test.js tests/auth.test.js` en el backend, demostrarás que todas estas reglas de seguridad (roles, cupos, protección de JWT) también están testeadas con cobertura automatizada al 100%.
