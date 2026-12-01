// ============================================================
// appointments.service.js — PT-3 Agendamiento de Citas
// Integrante 2 | AGENTS.md v1.3 | RF-06, RF-07, RF-08
// Reglas: SELECT FOR UPDATE, traslape, seña dinámica, TTL 10 min | DEF-9 HH:MM | DEF-BACKEND-404 getAppointments
// ============================================================

import crypto from 'crypto';
import { pool } from '../config/db.js';
import { logAudit } from './audit.service.js';

// ─────────────────────────────────────────────────────────────
// Validaciones de entrada (RF-06)
// ─────────────────────────────────────────────────────────────
function validateAppointmentInput({ client_id, professional_id, service_id, fecha, hora_inicio }) {
  const missing = [];
  if (!client_id) missing.push('client_id');
  if (!professional_id) missing.push('professional_id');
  if (!service_id) missing.push('service_id');
  if (!fecha) missing.push('fecha');
  if (!hora_inicio) missing.push('hora_inicio');

  if (missing.length > 0) {
    const err = new Error(`Campos obligatorios faltantes: ${missing.join(', ')}.`);
    err.statusCode = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
}

// Valida formato email si se envía
function validateEmail(email) {
  if (email === undefined || email === null) return; // campo opcional
  const re = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
  if (!re.test(email)) {
    const err = new Error('El correo electrónico no tiene un formato válido.');
    err.statusCode = 422;
    err.code = 'INVALID_EMAIL';
    throw err;
  }
}

// ─────────────────────────────────────────────────────────────
// Suma minutos a un string HH:MM → retorna HH:MM
// ─────────────────────────────────────────────────────────────
function addMinutes(timeStr, minutes) {
  const [h, m] = timeStr.split(':').map(Number);
  const total = h * 60 + m + minutes;
  const hh = String(Math.floor(total / 60)).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}
// DEF-9: Normalizar TIME de Postgres (HH:MM:SS) a contrato HH:MM
function normalizarHoraHHMM(hora) {
  if (typeof hora === 'string' && hora.length >= 5) return hora.slice(0, 5);
  return hora;
}
function normalizarCitaHHMM(cita) {
  if (!cita) return cita;
  if (cita.hora_inicio !== undefined && cita.hora_inicio !== null) cita.hora_inicio = normalizarHoraHHMM(String(cita.hora_inicio));
  if (cita.hora_fin !== undefined && cita.hora_fin !== null) cita.hora_fin = normalizarHoraHHMM(String(cita.hora_fin));
  if (cita.fecha instanceof Date) cita.fecha = cita.fecha.toISOString().slice(0, 10);
  return cita;
}

// ─────────────────────────────────────────────────────────────
// createAppointment — PT-3 proceso principal
// ─────────────────────────────────────────────────────────────
export async function createAppointment(data, userId, ipAddress) {
  const { client_id, professional_id, service_id, fecha, hora_inicio, email } = data;

  // 1. Validar campos obligatorios → 400
  validateAppointmentInput({ client_id, professional_id, service_id, fecha, hora_inicio });

  // 2. Validar email si se envía → 422
  if (email) validateEmail(email);

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 3. Verificar que el servicio existe y está activo
    const srvRes = await client.query(
      'SELECT id, duracion_min, precio, porcentaje_sena FROM services WHERE id = $1 AND activo = true',
      [service_id]
    );
    if (srvRes.rows.length === 0) {
      await client.query('ROLLBACK');
      const err = new Error('El servicio no existe o no está activo.');
      err.statusCode = 422;
      err.code = 'SERVICE_NOT_FOUND';
      throw err;
    }
    const service = srvRes.rows[0];

    // 4. Calcular hora_fin con la duración REAL del servicio (RF-06)
    const hora_fin = addMinutes(hora_inicio, service.duracion_min);

    // 5. SELECT FOR UPDATE — bloquear filas del profesional en esa fecha (RNF-03)
    await client.query(
      `SELECT id FROM appointments
       WHERE professional_id = $1 AND fecha = $2
         AND estado IN ('PENDIENTE_PAGO', 'CONFIRMADA')
       FOR UPDATE`,
      [professional_id, fecha]
    );

    // 6. Verificar traslape real: a_inicio < b_fin AND b_inicio < a_fin (RF-07, AGENTS.md §13.2)
    const traslapeRes = await client.query(
      `SELECT id FROM appointments
       WHERE professional_id = $1
         AND fecha = $2
         AND estado IN ('PENDIENTE_PAGO', 'CONFIRMADA')
         AND hora_inicio < $4::time
         AND $3::time < hora_fin`,
      [professional_id, fecha, hora_inicio, hora_fin]
    );
    if (traslapeRes.rows.length > 0) {
      await client.query('ROLLBACK');
      const err = new Error('Ese horario se cruza con una cita confirmada. Elige otro bloque.');
      err.statusCode = 409;
      err.code = 'SLOT_CONFLICT';
      throw err;
    }

    // 7. Consultar política del profesional (pol-1 → 24, 30, 100, 2)
    const polRes = await client.query(
      `SELECT p.porcentaje_sena_default, p.porcentaje_sena_alto_riesgo, p.umbral_no_shows
       FROM policies p
       INNER JOIN professionals pr ON pr.id = p.professional_id
       WHERE pr.id = $1 AND p.activo = true
       LIMIT 1`,
      [professional_id]
    );

    // 8. Consultar no_show_count del cliente (RF-18, RF-19)
    const clientRes = await client.query(
      'SELECT no_show_count FROM users WHERE id = $1',
      [client_id]
    );
    if (clientRes.rows.length === 0) {
      await client.query('ROLLBACK');
      const err = new Error('El cliente no existe.');
      err.statusCode = 422;
      err.code = 'CLIENT_NOT_FOUND';
      throw err;
    }
    const noShowCount = clientRes.rows[0].no_show_count;

    // 9. Calcular porcentaje de seña dinámico con historial + política
    let porcentajeSena = service.porcentaje_sena; // fallback al % del servicio
    if (polRes.rows.length > 0) {
      const pol = polRes.rows[0];
      porcentajeSena = noShowCount >= pol.umbral_no_shows
        ? pol.porcentaje_sena_alto_riesgo  // 100% si alto riesgo
        : pol.porcentaje_sena_default;     // 30% si normal
    }

    // 10. Calcular montos
    const montoTotal = parseFloat(service.precio);
    const montoSena = parseFloat((montoTotal * porcentajeSena / 100).toFixed(2));

    // 11. Generar ID con formato 'apt-' (IDs TEXT prefijados, AGENTS.md §6)
    const aptId = `apt-${crypto.randomUUID().slice(0, 8)}`;

    // 12. INSERT → estado PENDIENTE_PAGO, TTL 10 min (RF-06, RF-08)
    const insertRes = await client.query(
      `INSERT INTO appointments
         (id, client_id, professional_id, service_id, fecha, hora_inicio, hora_fin,
          estado, monto_total, monto_sena, expiracion_pre_reserva,
          created_by, updated_by)
       VALUES
         ($1, $2, $3, $4, $5, $6, $7,
          'PENDIENTE_PAGO', $8, $9, NOW() + INTERVAL '10 minutes',
          $10, $10)
       RETURNING *`,
      [aptId, client_id, professional_id, service_id, fecha,
        hora_inicio, hora_fin, montoTotal, montoSena, userId || 'system']
    );

    // 13. Auditoría (RF-11, RNF-08)
    await logAudit({
      userId,
      accion: 'CREAR_CITA',
      tablaAfectada: 'appointments',
      registroId: aptId,
      valoresAnteriores: null,
      valoresNuevos: {
        client_id, professional_id, service_id, fecha,
        hora_inicio, hora_fin, estado: 'PENDIENTE_PAGO',
        monto_total: montoTotal, monto_sena: montoSena,
        porcentaje_sena_aplicado: porcentajeSena
      },
      ipAddress
    });

    await client.query('COMMIT');

    return normalizarCitaHHMM(insertRes.rows[0]);
  } catch (err) {
    // Si el error no fue hecho por nosotros (rollback ya hecho), hacer rollback aquí
    try { await client.query('ROLLBACK'); } catch (_) { /* ya en rollback */ }
    throw err;
  } finally {
    client.release();
  }
}

// ─────────────────────────────────────────────────────────────
// getAppointmentById — PT-4 carga datos para pagar
// ─────────────────────────────────────────────────────────────
export async function getAppointmentById(id) {
  const result = await pool.query(
    `SELECT a.*, s.nombre AS servicio_nombre, s.duracion_min,
            u.nombre AS cliente_nombre, u.email AS cliente_email
     FROM appointments a
     INNER JOIN services s ON s.id = a.service_id
     INNER JOIN users u ON u.id = a.client_id
     WHERE a.id = $1`,
    [id]
  );
  if (result.rows.length === 0) {
    const err = new Error('La cita no existe.');
    err.statusCode = 404;
    err.code = 'NOT_FOUND';
    throw err;
  }
  return normalizarCitaHHMM(result.rows[0]);
}

// ─────────────────────────────────────────────────────────────
// updateAppointment — PT-5 Check-in/No-Show, PT-6 Reprogramar/Cancelar
// Solo actualiza campos permitidos. No permite cambiar monto ni servicio.
// ─────────────────────────────────────────────────────────────
export async function updateAppointment(id, data, userId, ipAddress) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Bloquear la cita con SELECT FOR UPDATE
    const aptRes = await client.query(
      'SELECT * FROM appointments WHERE id = $1 FOR UPDATE',
      [id]
    );
    if (aptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      const err = new Error('La cita no existe.');
      err.statusCode = 404;
      err.code = 'NOT_FOUND';
      throw err;
    }
    const current = aptRes.rows[0];

    // 2. Validar transiciones de estado permitidas
    const { estado, motivo_cancelacion, fecha, hora_inicio, hora_fin, observaciones } = data;

    if (estado) {
      const transicionesValidas = {
        'PENDIENTE_PAGO': ['CONFIRMADA', 'CANCELADA'],
        'CONFIRMADA': ['ATENDIDA', 'NO_SHOW', 'CANCELADA', 'REPROGRAMADA'],
        'ATENDIDA': [],
        'NO_SHOW': [],
        'CANCELADA': [],
        'REPROGRAMADA': ['PENDIENTE_PAGO', 'CONFIRMADA']
      };
      const permitidas = transicionesValidas[current.estado] || [];
      if (!permitidas.includes(estado)) {
        await client.query('ROLLBACK');
        const err = new Error(`No se puede cambiar de ${current.estado} a ${estado}.`);
        err.statusCode = 422;
        err.code = 'INVALID_STATE_TRANSITION';
        throw err;
      }

      // 3. Cancelación requiere motivo (AGENTS.md §10.6)
      if (estado === 'CANCELADA' && !motivo_cancelacion?.trim()) {
        await client.query('ROLLBACK');
        const err = new Error('El motivo es obligatorio para cancelar.');
        err.statusCode = 422;
        err.code = 'VALIDATION_ERROR';
        throw err;
      }

      // 4. NO_SHOW incrementa no_show_count en la misma TX (AGENTS.md §10.1 bug fix)
      if (estado === 'NO_SHOW') {
        await client.query(
          'UPDATE users SET no_show_count = no_show_count + 1, updated_at = NOW() WHERE id = $1',
          [current.client_id]
        );
      }
    }

    // 5. Reprogramación: validar traslape si cambia fecha/hora
    if (fecha && hora_inicio) {
      const newHoraFin = hora_fin || addMinutes(hora_inicio, 60);
      const traslapeRes = await client.query(
        `SELECT id FROM appointments
         WHERE professional_id = $1
           AND fecha = $2
           AND id != $3
           AND estado IN ('PENDIENTE_PAGO', 'CONFIRMADA')
           AND hora_inicio < $5::time
           AND $4::time < hora_fin`,
        [current.professional_id, fecha, id, hora_inicio, newHoraFin]
      );
      if (traslapeRes.rows.length > 0) {
        await client.query('ROLLBACK');
        const err = new Error('Ese horario se cruza con una cita confirmada. Elige otro bloque.');
        err.statusCode = 409;
        err.code = 'SLOT_CONFLICT';
        throw err;
      }
    }

    // 6. Construir UPDATE dinámico solo con campos proporcionados
    const sets = ['updated_by = $1', 'updated_at = NOW()'];
    const values = [userId || 'system'];
    let idx = 2;

    if (estado) { sets.push(`estado = $${idx++}`); values.push(estado); }
    if (motivo_cancelacion !== undefined) { sets.push(`motivo_cancelacion = $${idx++}`); values.push(motivo_cancelacion); }
    if (fecha) { sets.push(`fecha = $${idx++}`); values.push(fecha); }
    if (hora_inicio) { sets.push(`hora_inicio = $${idx++}`); values.push(hora_inicio); }
    if (hora_fin) { sets.push(`hora_fin = $${idx++}`); values.push(hora_fin); }
    if (observaciones !== undefined) { sets.push(`observaciones = $${idx++}`); values.push(observaciones); }

    values.push(id);
    const result = await client.query(
      `UPDATE appointments SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );

    // 7. Auditoría
    await logAudit({
      userId,
      accion: estado === 'ATENDIDA' ? 'CHECKIN_CITA' : estado === 'NO_SHOW' ? 'NOSHOW_CITA' : estado === 'CANCELADA' ? 'CANCELAR_CITA' : 'ACTUALIZAR_CITA',
      tablaAfectada: 'appointments',
      registroId: id,
      valoresAnteriores: { estado: current.estado, fecha: current.fecha, hora_inicio: current.hora_inicio },
      valoresNuevos: data,
      ipAddress
    });

    await client.query('COMMIT');
    return normalizarCitaHHMM(result.rows[0]);
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { }
    throw err;
  } finally {
    client.release();
  }
}

// DEF-BACKEND-404: getAppointments - listado con filtros para frontend
// GET /api/appointments?fecha=2026-11-16&professional_id=prof-1&estado=...&client_id=...
export async function getAppointments(filters = {}) {
  const { fecha, professional_id, estado, client_id } = filters;
  const conditions = [];
  const values = [];
  let idx = 1;
  if (fecha) { conditions.push(`a.fecha = $${idx++}`); values.push(fecha); }
  if (professional_id) { conditions.push(`a.professional_id = $${idx++}`); values.push(professional_id); }
  if (estado) { conditions.push(`a.estado = $${idx++}`); values.push(estado); }
  if (client_id) { conditions.push(`a.client_id = $${idx++}`); values.push(client_id); }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT a.*, s.nombre AS servicio_nombre, s.duracion_min,
            u.nombre AS cliente_nombre, u.email AS cliente_email
     FROM appointments a
     INNER JOIN services s ON s.id = a.service_id
     INNER JOIN users u ON u.id = a.client_id
     ${where}
     ORDER BY a.fecha ASC, a.hora_inicio ASC`,
    values
  );
  return result.rows.map((r) => normalizarCitaHHMM(r));
}
