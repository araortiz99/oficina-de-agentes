# Oficina de agentes

La [demo pública](https://araortiz99.github.io/oficina-de-agentes/) usa un motor determinista en el navegador y el ejemplo ficticio de un formulario. Las sesiones usan sessionStorage. Los hashes mostrados identifican las versiones de referencia de los perfiles de base_knowledge. Las salidas de la demo son ilustrativas.

## Integración autenticada

office-client.mjs prepara el cliente HTTP para un despliegue autenticado de Workbench en el mismo origen. GitHub Pages usa el motor de simulación. El servicio real y la conexión con el proveedor de IA quedan pendientes.

| Método | Ruta | Entrada |
|---|---|---|
| POST | /api/office/v1/sessions | brief con topic, goal y context; profiles en orden; requestId |
| GET | /api/office/v1/sessions/{id} | Identidad de sesión |
| POST | /api/office/v1/sessions/{id}/turns | action (reply, review o add), profile, message, expectedRevision y requestId |
| POST | /api/office/v1/sessions/{id}/rounds/close | expectedRevision y requestId |

Cada operación devuelve un snapshot con id, revision, brief, entries y closed. Un aporte incluye rol, versión resuelta, propuesta, fuentes autorizadas, supuestos, preguntas, siguiente paso y referencias a aportes previos. Cuando la ejecución no termine dentro de la solicitud, el snapshot incluye runId y status (queued, running, completed o blocked). GET recupera el estado. El resumen usa únicamente aportes confirmados en la sesión y diferencia propuestas, discrepancias, fuentes y decisiones pendientes.

El servidor autentica y autoriza por sesión, valida la lista ordenada contra el registro de perfiles, verifica el origen de escrituras con cookies, aplica límites y deduplica requestId por actor y sesión. Devuelve 409 si expectedRevision quedó desactualizado. Resuelve las fuentes desde base_knowledge en servidor y conserva sus referencias, versiones y permisos. Cada traspaso usa el contrato qa-handoff vigente cuando corresponda e identifica sus fuentes y huella. Para resultados de pruebas usa qa-execution y evidencia observada. Los perfiles trabajan en secuencia con el tema y aportes pertinentes hasta completar el alcance o registrar un bloqueo. Las propuestas y decisiones humanas tienen estados distintos.

## Comprobación local

Ejecutá `node --test` en la raíz para verificar el motor y el adaptador. Serví la raíz con un servidor HTTP estático para abrir la interfaz y probar teclado, toque, sesión individual y equipo. El PR alimenta el sitio público una vez integrado en main.
