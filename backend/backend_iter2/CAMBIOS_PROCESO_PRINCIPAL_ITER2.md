# Iteración 2 — Proceso Principal: Agendamiento y Cobro de Seña
**Proyecto:** AgendaPro SaaS · TS14 · Laboratorio 14
**Carpeta:** `backend_iter2/`
**Objetivo:** Implementación del proceso transaccional principal PT-3 (Agendamiento de Citas) + PT-4 (Procesamiento de Pago y Seña), con transacción anti double-booking, cálculo dinámico de seña y pruebas automatizadas.

---

## 1. Alcance y Requisitos Funcionales

| Requisito | Proceso | Descripción del Comportamiento |
|---|---|---|
| **RF-06** | PT-3 | Creación de cita en estado `PENDIENTE_PAGO` con cálculo de `hora_fin` basado en la duración real del servicio (no 60 min fijos). |
| **RF-07** | PT-3 | Regla anti double-booking: detección y rechazo de solapamiento de horarios entre citas del mismo profesional en la misma fecha (retorna 409 `SLOT_CONFLICT`). |
| **RF-08** | PT-3 | Pre-reserva temporal: asignación de `expiracion_pre_reserva = NOW() + INTERVAL '10 minutes'` (TTL de 10 minutos para pagar la seña). |
| **RF-09** | PT-4 | Validación estricta del monto de seña enviado contra `monto_sena`. Rechazo de pagos para citas canceladas, atendidas o no-show (422). |
| **RF-10** | PT-4 | Control de pagos: prohibición estricta de registrar más de un pago `APROBADO` para la misma cita (409 `PAYMENT_ALREADY_APPROVED`). |
| **RF-11** | PT-4 | Confirmación atómica: generación de código de comprobante (`COMP-YYYYMMDD-XXXX`), inserción de pago y transición de la cita a `CONFIRMADA` en la **misma transacción de base de datos**. |
| **RF-18 / RF-19** | PT-3 | Cobro dinámico: cálculo de seña cruzando el precio del servicio con la política `pol-1` y el historial de ausentismo del cliente (`no_show_count`). |

---

## 2. Endpoints Implementados

### 2.1 `POST /api/appointments`
- **Ubicación:** `backend_iter2/src/routes/appointments.routes.js`
- **Roles autorizados:** `ADMIN`, `PROFESIONAL`, `CLIENTE`
- **Flujo transaccional:**
  1. Valida campos obligatorios: `client_id`, `professional_id`, `service_id`, `fecha`, `hora_inicio` (400 si falta alguno).
  2. Valida formato de email si se envía (422 si es inválido).
  3. Consulta servicio activo y obtiene `duracion_min` y `precio`.
  4. Calcula `hora_fin = hora_inicio + duracion_min`.
  5. `BEGIN TRANSACTION`:
     - Aplica `SELECT FOR UPDATE` para bloquear filas concurrentes del profesional en la fecha.
     - Valida traslape mediante la fórmula canónica:
       `a_inicio < b_fin AND b_inicio < a_fin`
       Si choca, hace `ROLLBACK` y responde con 409 y mensaje del contrato:
       `"Ese horario se cruza con una cita confirmada. Elige otro bloque."`
     - Consulta la política activa `pol-1` y el `no_show_count` del cliente:
       - Si `no_show_count >= umbral_no_shows (2)`: aplica `porcentaje_sena_alto_riesgo` (100%).
       - En caso contrario: aplica `porcentaje_sena_default` (30%).
     - Inserta en `appointments` con estado `PENDIENTE_PAGO` y `expiracion_pre_reserva` a 10 minutos.
     - Registra evento `CREAR_CITA` en `audit_logs`.
  6. `COMMIT TRANSACTION` y retorna `201 Created`.

---

### 2.2 `GET /api/appointments/:id`
- **Ubicación:** `backend_iter2/src/routes/appointments.routes.js`
- **Roles autorizados:** `ADMIN`, `PROFESIONAL`, `CLIENTE`
- **Propósito:** Retorna la información de la cita, monto de seña y datos del servicio/cliente para alimentar la pasarela de pago (404 si no existe).

---

### 2.3 `POST /api/payments`
- **Ubicación:** `backend_iter2/src/routes/payments.routes.js`
- **Roles autorizados:** `ADMIN`, `PROFESIONAL`, `CLIENTE`
- **Flujo transaccional:**
  1. Valida campos obligatorios: `appointment_id`, `monto`, `metodo_pago` (400).
  2. `BEGIN TRANSACTION`:
     - Aplica `SELECT FOR UPDATE` sobre la fila de la cita en `appointments`.
     - Verifica que la cita no esté en `CANCELADA`, `ATENDIDA` ni `NO_SHOW` (422).
     - Si ya está `CONFIRMADA`, verifica que no exista un pago `APROBADO` previo (409).
     - Compara con precisión decimal `monto` vs `monto_sena` de la cita (422 si difiere).
     - Genera código de comprobante `COMP-YYYYMMDD-XXXX`.
     - Inserta registro en `payments` con estado forzado a `APROBADO` por el backend (nunca confía en el frontend).
     - Ejecuta `UPDATE appointments SET estado = 'CONFIRMADA'` en la **misma transacción**.
     - Registra evento `CREAR_PAGO` en `audit_logs`.
  3. `COMMIT TRANSACTION` y retorna `201 Created` con comprobante y cita confirmada.

---

## 3. Pruebas Incluidas en `backend_iter2`

1. **Pruebas Automatizadas Jest (`backend_iter2/tests/appointments.test.js`):**
   - Creación de cita válida con seña y TTL (`201`).
   - Rechazo de cita con horario traslapado (`409 SLOT_CONFLICT`).
   - Rechazo de datos obligatorios faltantes (`400 VALIDATION_ERROR`).
   - Rechazo de formato de email inválido (`422 INVALID_EMAIL`).
   - Verificación de TTL de pre-reserva de 10 minutos.
   - Rechazo de pago con monto incorrecto (`422 INVALID_PAYMENT_AMOUNT`).
   - Aprobación de pago y confirmación atómica (`201`).
   - Rechazo de segundo pago sobre la misma cita (`409 PAYMENT_ALREADY_APPROVED`).
   - Rechazo de pago en cita cancelada (`422 INVALID_APPOINTMENT_STATE`).

2. **Demostración Manual (`backend_iter2/tests/api.http`):**
   - Peticiones preparadas para REST Client (Huachao Mao) con login automático, guardado de token JWT, casos CP-01 a CP-05 y pruebas de seguridad.
