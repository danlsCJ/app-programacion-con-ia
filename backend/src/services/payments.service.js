// ============================================================
// payments.service.js — PT-4 Procesamiento de Pago y Seña
// Integrante 2 | AGENTS.md v1.3 | RF-09, RF-10, RF-11
// Reglas: validar monto, un solo APROBADO, transición en la misma TX
// ============================================================

import crypto from 'crypto';
import { pool } from '../config/db.js';
import { logAudit } from './audit.service.js';

// ─────────────────────────────────────────────────────────────
// processPayment — PT-4 proceso principal
// ─────────────────────────────────────────────────────────────
export async function processPayment(data, userId, ipAddress) {
  const { appointment_id, monto, metodo_pago } = data;

  // 1. Validar campos obligatorios
  if (!appointment_id || monto === undefined || monto === null || !metodo_pago) {
    const err = new Error('Campos obligatorios: appointment_id, monto, metodo_pago.');
    err.statusCode = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 2. SELECT FOR UPDATE — bloquear la cita (RNF-03 concurrencia)
    const aptRes = await client.query(
      'SELECT * FROM appointments WHERE id = $1 FOR UPDATE',
      [appointment_id]
    );
    if (aptRes.rows.length === 0) {
      await client.query('ROLLBACK');
      const err = new Error('La cita no existe.');
      err.statusCode = 404;
      err.code = 'NOT_FOUND';
      throw err;
    }
    const appointment = aptRes.rows[0];

    // 3. Verificar estado de la cita (RF-09)
    // No se puede pagar una cita CANCELADA, ATENDIDA, NO_SHOW (422)
    const estadosNoPermitidos = ['CANCELADA', 'ATENDIDA', 'NO_SHOW', 'REPROGRAMADA'];
    if (estadosNoPermitidos.includes(appointment.estado)) {
      await client.query('ROLLBACK');
      const err = new Error(`No se puede pagar una cita en estado ${appointment.estado}.`);
      err.statusCode = 422;
      err.code = 'INVALID_APPOINTMENT_STATE';
      throw err;
    }

    // 4. Verificar que no existe ya un pago APROBADO para esta cita (RF-10)
    if (appointment.estado === 'CONFIRMADA') {
      const pagoAprobado = await client.query(
        "SELECT id FROM payments WHERE appointment_id = $1 AND estado = 'APROBADO'",
        [appointment_id]
      );
      if (pagoAprobado.rows.length > 0) {
        await client.query('ROLLBACK');
        const err = new Error('Esta cita ya tiene un pago aprobado. No se puede pagar dos veces.');
        err.statusCode = 409;
        err.code = 'PAYMENT_ALREADY_APPROVED';
        throw err;
      }
    }

    // 5. Validar que el monto sea igual a monto_sena (RF-09)
    const montoEnviado = parseFloat(parseFloat(monto).toFixed(2));
    const montoEsperado = parseFloat(parseFloat(appointment.monto_sena).toFixed(2));
    if (montoEnviado !== montoEsperado) {
      await client.query('ROLLBACK');
      const err = new Error(
        `El monto enviado (${montoEnviado}) no coincide con la seña requerida (${montoEsperado}).`
      );
      err.statusCode = 422;
      err.code = 'INVALID_PAYMENT_AMOUNT';
      throw err;
    }

    // 6. El backend DECIDE el estado: nunca confiar en frontend (AGENTS.md §7)
    // Generar comprobante (RF-11)
    const fechaHoy = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const random = crypto.randomInt(1000, 9999);
    const comprobanteCodigo = `COMP-${fechaHoy}-${random}`;
    const payId = `pay-${crypto.randomUUID().slice(0, 8)}`;

    // 7. INSERT pago con estado APROBADO (backend decide)
    const payRes = await client.query(
      `INSERT INTO payments
         (id, appointment_id, monto, estado, metodo_pago,
          comprobante_codigo, fecha_pago, created_by, updated_by)
       VALUES
         ($1, $2, $3, 'APROBADO', $4, $5, NOW(), $6, $6)
       RETURNING *`,
      [payId, appointment_id, montoEnviado, metodo_pago, comprobanteCodigo, userId || 'system']
    );

    // 8. UPDATE cita a CONFIRMADA en la MISMA transacción (RF-09, RF-11)
    await client.query(
      `UPDATE appointments
       SET estado = 'CONFIRMADA', updated_by = $1, updated_at = NOW()
       WHERE id = $2`,
      [userId || 'system', appointment_id]
    );

    // 9. Auditoría (RNF-08)
    await logAudit({
      userId,
      accion: 'CREAR_PAGO',
      tablaAfectada: 'payments',
      registroId: payId,
      valoresAnteriores: { appointment_estado: appointment.estado },
      valoresNuevos: {
        appointment_id,
        monto: montoEnviado,
        estado: 'APROBADO',
        comprobante_codigo: comprobanteCodigo,
        appointment_nuevo_estado: 'CONFIRMADA'
      },
      ipAddress
    });

    await client.query('COMMIT');

    return {
      pago: payRes.rows[0],
      cita: {
        id: appointment_id,
        estado: 'CONFIRMADA',
        comprobante_codigo: comprobanteCodigo
      }
    };
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { /* ya en rollback */ }
    throw err;
  } finally {
    client.release();
  }
}

// DEF-BACKEND-404: getPayments - listado para anti-duplicado frontend
// GET /api/payments?appointment_id=apt-...&estado=APROBADO
export async function getPayments(filters = {}) {
  const { appointment_id, estado } = filters;
  const conditions = [];
  const values = [];
  let idx = 1;
  if (appointment_id) { conditions.push(`appointment_id = $${idx++}`); values.push(appointment_id); }
  if (estado) { conditions.push(`estado = $${idx++}`); values.push(estado); }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT * FROM payments ${where} ORDER BY fecha_pago ASC`,
    values
  );
  return result.rows;
}
