# Tabla CP — Borrador de Casos de Prueba
**AgendaPro · TS14 · Proceso Principal PT-3 + PT-4**
**Generado por:** Integrante 2 | Para completar por: Integrante 3

> [!NOTE]
> Este es el borrador. El Integrante 3 debe completar las columnas **"Resultado Obtenido"** y **"Estado"** con evidencia real (capturas, logs de consola o respuestas del servidor).

---

## Tabla CP — Criterios de Prueba del Proceso Principal

| ID | RF | Caso de prueba | Datos de entrada | Resultado esperado | Resultado obtenido | Estado |
|---|---|---|---|---|---|---|
| CP-01 | RF-06, RF-07 | Registrar una reserva válida | `client_id: usr-4`, `professional_id: prof-1`, `service_id: srv-1`, `fecha: 2026-11-16`, `hora_inicio: 10:00` | HTTP 201, `estado: PENDIENTE_PAGO`, `expiracion_pre_reserva` = ahora + 10 min, `hora_fin: 11:00` (60 min), `monto_sena` calculado con política pol-1 | _Completar con resultado real_ | ☐ |
| CP-02 | RF-07 | Reservar horario con traslape | Mismo `professional_id: prof-1`, misma `fecha`, `hora_inicio: 10:30` (choca con CP-01: 10:00–11:00) | HTTP 409, `error.code: SLOT_CONFLICT`, mensaje: "Ese horario se cruza con una cita confirmada. Elige otro bloque." | _Completar con resultado real_ | ☐ |
| CP-03 | RF-06 | Registrar con datos incompletos | Sin campo `fecha` | HTTP 400, `error.code: VALIDATION_ERROR`, mensaje indica campo faltante | _Completar con resultado real_ | ☐ |
| CP-04 | RF-09, RF-11 | Pagar seña con monto correcto | `appointment_id` de CP-01, `monto` igual a `monto_sena`, `metodo_pago: TARJETA_SANDBOX` | HTTP 201, `pago.estado: APROBADO`, `cita.estado: CONFIRMADA`, `comprobante_codigo` generado (formato `COMP-YYYYMMDD-NNNN`) | _Completar con resultado real_ | ☐ |
| CP-05 | RF-09 | Pagar con monto incorrecto | `appointment_id` de CP-01, `monto: 1.00` (distinto a `monto_sena`) | HTTP 422, `error.code: INVALID_PAYMENT_AMOUNT` | _Completar con resultado real_ | ☐ |
| CP-06 | RF-12 | Check-in válido | Cita CONFIRMADA de hoy → PATCH con `estado: ATENDIDA` | HTTP 200, cita pasa a `ATENDIDA`. Segunda vez: rechazado (`ATENDIDA` es terminal) | _Completar con resultado real_ | ☐ |
| CP-07 | RF-13 | Marcar No-Show | Cita CONFIRMADA de hoy → PATCH con `estado: NO_SHOW` | HTTP 200, `estado: NO_SHOW`, `no_show_count` del cliente incrementado en la misma TX, registro en `audit_logs` | _Completar con resultado real_ | ☐ |

---

## Reglas de evidencia (Integrante 3)

Para cada CP marcado como ✅ Pasó o ❌ Falló, adjuntar:
1. **Entrada:** petición HTTP (body + headers relevantes)
2. **Respuesta real:** código HTTP + body JSON completo
3. **Captura o log** de la respuesta en VS Code REST Client o consola Jest

---

## Referencia — Datos canónicos para las pruebas

| Dato | Valor canónico (AGENTS.md §10) |
|---|---|
| Admin | `daniel@agendapro.demo` / `secret` |
| Cliente normal | `maria.torres@gmail.com` / `secret` (usr-4, 0 no-shows) |
| Cliente alto riesgo | `jose.lopez@gmail.com` / `secret` (usr-8, 3 no-shows) |
| Profesional | `prof-1` (Dra. Ana Torres) |
| Servicio srv-1 | Corte + Color, 60 min, S/ 120.00, 30% seña |
| Servicio srv-2 | Consulta, 30 min, S/ 70.00, 50% seña |
| Política pol-1 | anticipación 24h, default 30%, alto riesgo 100%, umbral 2 |
| Seña normal srv-1 | S/ 36.00 (120 × 30%) |
| Seña alto riesgo srv-1 | S/ 120.00 (120 × 100%, aplica si no_show_count ≥ 2) |
| URL base | `http://localhost:3000` |

---

## Checklist Integrante 3

- [ ] CP-01 completado con evidencia
- [ ] CP-02 completado con evidencia
- [ ] CP-03 completado con evidencia
- [ ] CP-04 completado con evidencia
- [ ] CP-05 completado con evidencia
- [ ] CP-06 completado con evidencia (requiere implementación PT-5 de PATCH /appointments/:id)
- [ ] CP-07 completado con evidencia (requiere implementación PT-5 + incremento no_show_count)
