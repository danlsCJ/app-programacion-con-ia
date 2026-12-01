# Informe de Validación y Calidad — AgendaPro SaaS

**Fecha de evaluación:** 2026-11-28  
**Rol:** Evaluador de Calidad de Software (QA)  
**Documentos y fuentes revisadas:**  
- Especificación y reglas: `AGENTS.md` (v1.3 final), `docs/REQUISITOS_FUNCIONALES.md`, `docs/REQUISITOS_NO_FUNCIONALES.md`, `docs/API_CONTRATO.md`, `docs/MODELO_DATOS.md`, `docs/MAPA_NAVEGACION.md`, `docs/DISENO-FRONTEND.md`, `docs/INFRAESTRUCTURA.md`, `docs/USUARIOS_PRUEBA.md`, `docs/tabla_CP_borrador.md`.  
- Base de datos: `database/schema.sql`, `database/seed.sql`, `database/test_negative.sql`.  
- Backend: `backend/package.json`, `backend/src/app.js`, `backend/src/server.js`, `backend/src/config/db.js`, `backend/src/middlewares/*`, `backend/src/routes/*`, `backend/src/services/*`, `server.js` (mock).  
- Frontend: `frontend/AgendaPro-Prototipo-Frontend.html`, `frontend/js/config.js`, `frontend/js/main.js`, `frontend/js/services/*`.  
- Pruebas y evidencias: `backend/tests/*`, `pruebahumo/1.jpeg` a `9.jpeg`, capturas de ejecución en AWS (`waitlist.test.js` y prueba UI de PT-7).

> **Nota sobre comprobación de ejecución:** En el entorno actual de análisis no se encuentra disponible `npm` ni una instancia activa de PostgreSQL para ejecutar en vivo `npm test`, `npm audit` ni `database/test_negative.sql`. Por lo tanto, cualquier prueba automatizada o criterio cuya ejecución aprobada posterior al último cambio no conste en capturas, logs o registros documentados se marca explícitamente como **`sin evidencia`**.

---

## 1. Evaluación de Requisitos Funcionales, No Funcionales y Seguridad

| Requisito | Implementado | Evidencia | Observación |
| :--- | :---: | :--- | :--- |
| **RF-01** (PT-1: Registrar y actualizar jornadas de atención) | **parcial** | Código en `backend/src/routes/schedules.routes.js`, `backend/src/services/schedules.service.js`, `frontend/js/main.js` (`initPT1`). Tests escritos en `backend/tests/schedules.test.js`. **Sin evidencia** de ejecución aprobada. | Solo existen `GET` y `POST /api/schedules`; falta `PATCH /api/schedules/:id` para actualizar jornadas. El campo de intervalo enviado por el frontend no se persiste en `schedules`. En `pruebahumo/6.jpeg` había fallado con 404 previo al parche y no hay captura posterior. |
| **RF-02** (PT-1: Validar traslape de horarios o bloqueos) | **parcial** | Validación implementada en `schedules.service.js` (`createSchedule` retorna `409 SLOT_CONFLICT`). Test en `schedules.test.js`. **Sin evidencia** de ejecución aprobada. | Falta evidencia de corrida exitosa de `schedules.test.js` tras su creación. |
| **RF-03** (PT-1: Registrar bloqueos excepcionales y excluir fechas bloqueadas) | **parcial** | `schedules.service.js` permite `es_bloqueo = true` + `fecha_bloqueo`; `database/seed.sql` define `sch-3`. **Sin evidencia** de ejecución aprobada. | Aunque el bloqueo se guarda en `schedules`, ni `appointments.service.js` (`createAppointment`) ni `main.js` (`pintarSlots`) consultan `schedules` para impedir reservas en fechas bloqueadas o fuera de jornada. |
| **RF-04** (PT-2: Crear y modificar catálogo de servicios) | **no** | Evidencia negativa en `pruebahumo/4.jpeg` y `8.jpeg`: `GET /api/services?professional_id=prof-1 404 (Not Found)`. | No existen `services.routes.js` ni `services.service.js` en `backend/src/`, ni están montados en `backend/src/app.js`. |
| **RF-05** (PT-2: Validar seña 0%–100%, precio ≥ 0, duración > 0) | **parcial** | Restricciones `CHECK` en `database/schema.sql` (líneas 87-89), pruebas 1 y 5 en `database/test_negative.sql`, y validación cliente en `frontend/js/services/services.service.js`. **Sin evidencia** de ejecución de `test_negative.sql`. | Las reglas existen en PostgreSQL y en el cliente, pero no son operables por API al no existir rutas de servicios en el backend real. |
| **RF-06** (PT-3: Consultar disponibilidad en tiempo real y registrar cita) | **parcial** | `appointments.routes.js` (`GET/POST /api/appointments`), `pruebahumo/2.jpeg` (`POST /api/appointments 201 Created`), `pruebahumo/8.jpeg` (`pintarSlots`). Tests en `appointments.test.js` (CP-01, CP-03). **Sin evidencia** de ejecución aprobada en Jest ni en `tabla_CP_borrador.md`. | `pintarSlots()` consulta citas ocupadas, pero no valida jornadas ni bloqueos de `schedules`. Además, lanza polling cada 2 s (`setInterval`) y en carga inicial sin login genera errores `401` (`pruebahumo/4.jpeg`). |
| **RF-07** (PT-3: Pre-reserva bloqueando turno 10 min y anti double-booking) | **parcial** | `appointments.service.js` usa transacción con `SELECT ... FOR UPDATE`, chequeo de traslape `409 SLOT_CONFLICT` y `expiracion_pre_reserva = NOW() + INTERVAL '10 minutes'`. `pruebahumo/2.jpeg` muestra `201 Created`. Test CP-02 en `appointments.test.js`. **Sin evidencia** de ejecución aprobada ni prueba de concurrencia simultánea. | `database/schema.sql` solo tiene `UNIQUE (professional_id, fecha, hora_inicio)` y no implementa `EXCLUDE USING gist` para traslapes parciales a nivel de BD (`AGENTS.md` §13.2). |
| **RF-08** (PT-3: Validar formato de correo y teléfono) | **parcial** | `appointments.service.js` (`validateEmail`) y prueba de email inválido en `appointments.test.js`. **Sin evidencia** de ejecución aprobada. | En backend `email` es opcional y **no se valida ni almacena el teléfono** (`appointments` en `schema.sql` tampoco posee columnas `email` ni `telefono`). En `main.js`, el submit interceptado de PT-3 no valida el teléfono. |
| **RF-09** (PT-4: Pasarela de pago para cobro de seña) | **parcial** | `payments.routes.js` (`GET/POST /api/payments`), `payments.service.js` (`processPayment` valida monto exacto `422` y segundo pago `409`), `pruebahumo/3.jpeg` (`POST /api/payments 201 Created`). Tests CP-04 y CP-05 en `appointments.test.js`. **Sin evidencia** de ejecución aprobada en Jest. | Pasarela simulada en backend (sin integración Stripe/MercadoPago ni endpoint para simular pago fallido). `tabla_CP_borrador.md` sin completar. |
| **RF-10** (PT-4: Cambiar cita a `CONFIRMADA` al aprobarse el pago) | **parcial** | `payments.service.js` (líneas 101-107) actualiza `appointments.estado = 'CONFIRMADA'` dentro de la misma transacción ACID. `pruebahumo/3.jpeg` confirma `201 Created`. **Sin evidencia** de ejecución aprobada en Jest. | `frontend/js/services/payments.service.js` (líneas 45-51) conserva un `PATCH` redundante tras `POST /payments` ("Webhook simulado"). |
| **RF-11** (PT-4: Liberar automáticamente turno tras expirar 10 min) | **no** | Revisión de `backend/src/` y `backend/package.json`. | No existe Redis, BullMQ ni job/worker programado que expire `PENDIENTE_PAGO` vencidas; tampoco `appointments.service.js` filtra pre-reservas expiradas en el chequeo de traslape. |
| **RF-12** (PT-5: Actualizar cita a `ATENDIDA` o `NO_SHOW`) | **parcial** | `PATCH /api/appointments/:id` en `appointments.routes.js` y `updateAppointment` en `appointments.service.js`; tests agregados en `appointments.test.js`. **Sin evidencia** de ejecución aprobada posterior al parche. | En `pruebahumo/5.jpeg` fallaba con 404 antes del parche; aún no hay evidencia de prueba aprobada tras la corrección. No valida que la cita haya alcanzado su fecha/hora programada (`REQUISITOS_FUNCIONALES.md`). |
| **RF-13** (PT-5: Actualizar automáticamente `no_show_count`) | **parcial** | `appointments.service.js` (líneas 284-290) incrementa `users.no_show_count` dentro de la misma transacción al marcar `NO_SHOW`. **Sin evidencia** de prueba ejecutada ni de caso de prueba automatizado específico. | No existe test en `appointments.test.js` que verifique el incremento de `no_show_count` en `users`, y `CP-07` en `tabla_CP_borrador.md` está vacío. |
| **RF-14** (PT-6: Reprogramar cita confirmada liberando horario anterior) | **parcial** | `updateAppointment` en `appointments.service.js` permite actualizar `fecha`, `hora_inicio` y `hora_fin` validando traslape `409`. **Sin evidencia** de pruebas automatizadas ni manuales. | Si no se envía `hora_fin`, backend (`appointments.service.js:295`) y frontend (`main.js:735`) suman 60 min fijos en lugar de usar `duracion_min` del servicio. No se utiliza el estado `REPROGRAMADA` descrito en `MAPA_NAVEGACION.md`. |
| **RF-15** (PT-6: Cancelar cita evaluando política de retención/reembolso) | **parcial** | `updateAppointment` exige `motivo_cancelacion` (`422`) y actualiza `estado` a `CANCELADA`. **Sin evidencia** de pruebas automatizadas ni manuales. | No evalúa `policies.anticipacion_horas` para calcular retención o reembolso ni actualiza el pago asociado a `RETENIDO` o `REEMBOLSADO`. |
| **RF-16** (PT-7: Inscripción en lista de espera) | **sí** | `waitlist.routes.js` (`GET/POST /api/waitlist`), `waitlist.service.js` (`createWaitlistEntry`), captura Jest de `waitlist.test.js` (tests `GET 200` y `POST 201 / 422` aprobados) y captura de navegador mostrando inscripción exitosa con toast en UI. | Nota de calidad: `main.js` aún no envía `franja_horaria` (el backend aplica `'CUALQUIERA'` por defecto) y usa mapa manual `mapaServ`; tras la última edición en `updateWaitlistEntry` conviene re-ejecutar `waitlist.test.js` completo. |
| **RF-17** (PT-7: Notificar al liberarse cita y otorgar ventana de 15 min) | **parcial** | `PATCH /api/waitlist/:id` implementado en `waitlist.routes.js` y `waitlist.service.js` asignando `ventana_expiracion = NOW() + INTERVAL '15 minutes'`. **Sin evidencia** de prueba aprobada tras la corrección. | En la captura de `waitlist.test.js`, la prueba de ofertar falló con HTTP 500; se corrigió la consulta SQL en `waitlist.service.js`, pero falta evidencia de nueva corrida aprobada. No existe notificación automática al cancelar ni expiración de 15 min. |
| **RF-18** (PT-8: Definir horas de anticipación y penalizaciones) | **no** | Evidencia negativa en `pruebahumo/4.jpeg`: `GET /api/policies?professional_id=prof-1 404 (Not Found)`. | No existen `policies.routes.js` ni `policies.service.js` en `backend/src/`. Solo existe la tabla en `schema.sql` y la semilla `pol-1`. |
| **RF-19** (PT-8: Cobro dinámico según historial de ausentismo) | **parcial** | `appointments.service.js` (`createAppointment`, líneas 127-157) consulta `policies` y `users.no_show_count` aplicando `porcentaje_sena_alto_riesgo` cuando `no_show_count >= umbral_no_shows`. **Sin evidencia** de prueba aprobada con `usr-8` (alto riesgo). | Falta caso de prueba automatizado/manual para cliente de alto riesgo (`usr-8`). Además, `main.js` (línea 471) calcula en UI el `%` base del servicio ignorando la política dinámica. |
| **RNF-01** (Rendimiento ≤ 2.5s e índices en BD) | **parcial** | `database/schema.sql` (líneas 208-220) incluye los 7 índices requeridos. `pruebahumo/1.jpeg` muestra respuestas de 115–228 ms. **Sin evidencia** de pruebas formales de carga/latencia. | El polling cada 2 s en `main.js` (`setInterval` de `pintarSlots`) generó 239+ requests en minutos (`pruebahumo/3.jpeg`), degradando el tráfico de red. |
| **RNF-02** (Usabilidad: mensajes claros y formato único de error) | **parcial** | `errorHandler.js` y rutas devuelven `{ error: { code, message } }` en español. | Persisten mensajes `(simulado)` en `AgendaPro-Prototipo-Frontend.html` (líneas 2007, 2008, 2012, 2014). `main.js` convierte errores de carga de PT-1/2/7/8 en *"No se pudo conectar con el servidor"*. |
| **RNF-03** (Integridad ACID anti double-booking) | **parcial** | `appointments.service.js` y `payments.service.js` ejecutan transacciones `BEGIN/COMMIT/ROLLBACK` con `SELECT ... FOR UPDATE`. **Sin evidencia** de prueba de concurrencia simultánea. | `schema.sql` carece de restricción `EXCLUDE USING gist` para garantizar exclusión por traslape en motor de BD. |
| **RNF-04** (Compatibilidad responsiva y multi-navegador) | **parcial** | CSS con media queries y menú móvil en `AgendaPro-Prototipo-Frontend.html`. **Sin evidencia** de pruebas en Firefox, Safari, Edge ni dispositivos móviles. | No existen reportes ni capturas de validación multi-navegador. |
| **RNF-05** (Mantenibilidad: arquitectura modular por capas) | **parcial** | Backend separado en `config/`, `middlewares/`, `routes/`, `services/`. | Carpeta `backend/src/controllers/` está vacía (las rutas invocan directo a los servicios); existe archivo vacío `backend/src/va`. En frontend, `main.js` (850 líneas) mezcla orquestación, reglas de negocio y duplica `API` respecto a `config.js`. |
| **RNF-06** (Autenticación segura y hashing Bcrypt) | **parcial** | `auth.routes.js` verifica con `bcryptjs.compare`, firma JWT (2 h), omite `password_hash`; `GET /users` eliminado en backend real; `seed.sql` usa hashes `$2b$12$...`. Test `SEG-6` en `security.test.js`. **Sin evidencia** de ejecución aprobada de `security.test.js` y `npm audit`. | El archivo mock `server.js` en raíz sigue usando headers `X-User-Role` sin JWT. |
| **RNF-07** (Autorización RBAC en servidor) | **parcial** | Middlewares `auth.js` y `rbac.js` aplicados en `appointments`, `payments`, `schedules` y `waitlist`. Test `SEG-2` en `security.test.js`. **Sin evidencia** de ejecución aprobada. | 1) Faltan rutas de `services`, `policies` y `audit-logs`. 2) `GET /api/appointments` y `GET /api/appointments/:id` no validan propiedad para `CLIENTE`, permitiendo ver citas de otros usuarios (`AGENTS.md` §7). 3) `SEG-2` prueba sobre una app dummy (`adminOnlyTestApp`). |
| **RNF-08** (Registro de auditoría inmutable sin datos sensibles) | **parcial** | `audit.service.js` (`logAudit`) registra en `audit_logs` sin contraseñas ni tokens en login, citas, pagos, horarios y espera. Test `SEG-7` en `security.test.js`. **Sin evidencia** de ejecución aprobada. | Falta endpoint `GET /api/audit-logs` para `ADMIN`. Además, `logAudit` ejecuta fuera de la transacción de negocio y silencia fallos con `console.error`. |

---

## 2. Evaluación de Seguridad (7 Pruebas TS14 + Hallazgos)

En `backend/tests/security.test.js` están codificadas las 7 pruebas exigidas por `AGENTS.md` §15.4:

| Prueba | Qué verifica en código | Estado / Evidencia |
| :--- | :--- | :--- |
| **SEG-1** | `POST /api/appointments` sin token → `401 UNAUTHORIZED` | Implementada en `security.test.js`. **Sin evidencia** de ejecución aprobada en este ciclo. |
| **SEG-2** | Rol `CLIENTE` en ruta solo `ADMIN` → `403 FORBIDDEN` | Implementada usando app dummy en memoria (`adminOnlyTestApp`) porque `app.js` no tiene ruta exclusiva `ADMIN`. **Sin evidencia** de ejecución aprobada. |
| **SEG-3** | Token JWT alterado → `401 INVALID_TOKEN` | Implementada en `security.test.js`. **Sin evidencia** de ejecución aprobada. |
| **SEG-4** | SQL Injection (`' OR '1'='1`) en login → `401` sin errores SQL | Implementada en `security.test.js` + consultas parametrizadas (`$1`). **Sin evidencia** de ejecución aprobada. |
| **SEG-5** | Payload XSS (`<script>alert(1)</script>`) en `observaciones` | Implementada solo para respuesta JSON de API. **Hallazgo crítico en frontend:** `frontend/js/main.js` (líneas 239, 310, 342, 709) inserta datos dinámicos con `innerHTML` sin escapar. **Sin evidencia** de ejecución aprobada. |
| **SEG-6** | Verificación de hashes Bcrypt en `users.password_hash` | Implementada en `security.test.js`. **Sin evidencia** de ejecución aprobada. |
| **SEG-7** | Registro `LOGIN_EXITOSO` en `audit_logs` sin `password_hash` | Implementada en `security.test.js`. **Sin evidencia** de ejecución aprobada. |

**Otras verificaciones de seguridad y dependencias:**
* **Exposición de datos sensibles:** Cumplido en código (`POST /api/auth/login` no retorna `password_hash`, `GET /users` fue eliminado en el backend real y `errorHandler.js` oculta stack traces al cliente).
* **`npm audit`:** **Sin evidencia** (no fue posible ejecutar `npm audit` en el entorno actual).

---

## 3. Coincidencia de Endpoints con `docs/API_CONTRATO.md` (y `AGENTS.md` §11)

`docs/API_CONTRATO.md` documenta la versión de transición para `json-server` (sin prefijo `/api` y con `GET /users`), mientras que `AGENTS.md` §11 define el contrato canónico del backend real con prefijo `/api`:

| Endpoint en `API_CONTRATO.md` / `AGENTS.md` §11 | Estado en `backend/src/` | Coincidencia |
| :--- | :--- | :---: |
| `GET /api/health` | `health.routes.js` | ✅ Coincide |
| `GET /users`, `GET /users/:id` (`API_CONTRATO.md`) | Eliminados; reemplazados por `POST /api/auth/login` y `POST /api/auth/logout` | ⚠️ Sustituido por `AGENTS.md` §7/§11 |
| `GET /api/schedules`, `POST /api/schedules` | `schedules.routes.js` | ✅ Coincide |
| `GET /api/services`, `POST /api/services`, `PATCH /api/services/:id` | **No existen** | ❌ Faltan en backend real |
| `GET /api/professionals` | **No existe** | ❌ Falta en backend real |
| `POST /appointments/pre-reserve` (`API_CONTRATO.md`) | Implementado como `POST /api/appointments` (`appointments.routes.js`) | ⚠️ Alias mock; backend sigue `AGENTS.md` §11 |
| `GET /api/appointments`, `GET /api/appointments/:id`, `PATCH /api/appointments/:id` | `appointments.routes.js` | ⚠️ Coincide ruta; falta filtro de propiedad `CLIENTE` |
| `GET /api/payments`, `POST /api/payments` | `payments.routes.js` | ✅ Coincide |
| `GET /api/waitlist`, `POST /api/waitlist`, `PATCH /api/waitlist/:id` | `waitlist.routes.js` | ✅ Coincide |
| `GET /api/policies`, `PATCH /api/policies/:id` | **No existen** | ❌ Faltan en backend real |
| `GET /api/audit-logs` (o `GET /audit_logs`) | **No existe** (solo en mock `server.js`) | ❌ Falta en backend real |

---

## 4. Defectos y Funcionalidades Pendientes

1. **Rutas backend faltantes (404):** Faltan `services.routes.js` (PT-2), `policies.routes.js` (PT-8), `professionals.routes.js` (PT-3) y `audit.routes.js` (`GET /api/audit-logs`, requerido por matriz RBAC y `SEG-2` real).
2. **Brecha RBAC de propiedad en citas:** `GET /api/appointments` y `GET /api/appointments/:id` permiten a un `CLIENTE` consultar citas de otros clientes.
3. **Vulnerabilidad XSS en frontend:** `frontend/js/main.js` utiliza `innerHTML` sin sanitizar datos provenientes de la API (líneas 239, 310, 342, 709).
4. **Cargas prematuras y polling en `frontend/js/main.js`:** `DOMContentLoaded` llama a `loadDashboard()` e `initPT1..PT8()` sin verificar si hay token JWT activo, causando errores `401` y `404` en consola (`pruebahumo/4.jpeg`, `8.jpeg`); `setInterval` de 2 s genera cientos de peticiones (`pruebahumo/2.jpeg`, `3.jpeg`).
5. **Mensajes y lógica simulada/hardcodeada en frontend:** Persisten textos `(simulado)` en `AgendaPro-Prototipo-Frontend.html`, uso de `mapaServ` en PT-7, duración fija de 60 min en PT-6, cálculo de seña sin política/historial en `main.js`, y URL `API` duplicada respecto a `config.js`.
6. **Automatización de expiraciones y reglas de negocio pendientes:** No hay worker Redis/BullMQ para liberar citas `PENDIENTE_PAGO` (10 min) ni ofertas de espera `OFERTADO` (15 min); falta cálculo de retención/reembolso por `anticipacion_horas` en PT-6 y validación de hora/fecha al hacer check-in en PT-5.
7. **Inconsistencias en `database/schema.sql`:** Falta `EXCLUDE USING gist` para traslapes en BD, `umbral_no_shows` permite `0` en `CHECK`, falta `CHECK` en `schedules` y `policies` según `AGENTS.md` §13.2.
8. **Evidencia y pruebas incompletas:** `docs/tabla_CP_borrador.md` está completamente sin diligenciar; `backend/package.json` (`npm test`) solo ejecuta `security.test.js` y excluye `appointments.test.js`, `schedules.test.js` y `waitlist.test.js`; falta registro de ejecución de `npm audit` y `database/test_negative.sql`.

---

## 5. Porcentaje de Requisitos Cumplidos y Acciones Pendientes

### Porcentaje de Cumplimiento

* **Total evaluado:** 27 requisitos (19 Funcionales + 8 No Funcionales/Seguridad).
  * **Cumplidos (`sí`):** **1 / 27 → 3.7%** *(RF-16, único con implementación y evidencia de prueba aprobada observada).*
  * **Parciales (`parcial`):** **23 / 27 → 85.2%** *(15 RF + 8 RNF con implementación parcial o sin evidencia de prueba aprobada tras los últimos cambios).*
  * **No implementados (`no`):** **3 / 27 → 11.1%** *(RF-04, RF-11, RF-18).*
* **Solo Requisitos Funcionales (19 RF):** **5.3%** cumplidos (`1 sí`), **78.9%** parciales (`15 parcial`), **15.8%** no implementados (`3 no`).

### Acciones Pendientes Priorizadas

1. **Ejecutar y documentar toda la suite de pruebas en AWS:** Correr `npm test`, `appointments.test.js`, `schedules.test.js`, `waitlist.test.js`, `npm audit` y `database/test_negative.sql`, registrando capturas/logs en `docs/tabla_CP_borrador.md` y cerrando las 7 pruebas de seguridad.
2. **Completar endpoints faltantes del backend:** Implementar `services.routes.js`, `policies.routes.js`, `professionals.routes.js` y `GET /api/audit-logs` (solo `ADMIN`), además de `PATCH /api/schedules/:id`.
3. **Corregir seguridad y RBAC pendientes:** Restringir `GET /api/appointments` y `GET /api/appointments/:id` al `client_id` del token cuando el rol sea `CLIENTE`, y reemplazar `innerHTML` con datos sin escapar en `frontend/js/main.js` por `textContent` o escape seguro.
4. **Limpiar flujo de inicio y scripts del frontend:** Condicionar las cargas en `DOMContentLoaded` de `main.js` a la existencia de sesión activa, eliminar el `setInterval` de 2 s en `pintarSlots()`, retirar textos `(simulado)` del HTML y usar `API_BASE_URL` desde `config.js`.
5. **Completar reglas de negocio y BD:** Agregar `EXCLUDE USING gist` y constraints pendientes en `schema.sql`, integrar `schedules` en la disponibilidad de PT-3, implementar cálculo de retención en PT-6 y construir el worker de expiración (10 min / 15 min) con Redis/BullMQ.
