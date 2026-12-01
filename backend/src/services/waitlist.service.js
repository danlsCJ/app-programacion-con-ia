// ============================================================
// waitlist.service.js — PT-7 Lista de Espera
// AGENTS.md v1.3 | RF-16, RF-17
// ============================================================

import crypto from 'crypto';
import { pool } from '../config/db.js';
import { logAudit } from './audit.service.js';

function normalizarWaitlist(row) {
  if (!row) return row;
  if (row.fecha_deseada instanceof Date) {
    row.fecha_deseada = row.fecha_deseada.toISOString().slice(0, 10);
  }
  return row;
}

export async function getWaitlist(filters = {}) {
  const { professional_id, client_id, estado } = filters;
  const conditions = [];
  const values = [];
  let idx = 1;

  if (professional_id) {
    conditions.push(`w.professional_id = $${idx++}`);
    values.push(professional_id);
  }
  if (client_id) {
    conditions.push(`w.client_id = $${idx++}`);
    values.push(client_id);
  }
  if (estado) {
    conditions.push(`w.estado = $${idx++}`);
    values.push(estado);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT w.*, u.nombre AS cliente_nombre, u.email AS cliente_email, s.nombre AS servicio_nombre
     FROM waitlist w
     INNER JOIN users u ON u.id = w.client_id
     INNER JOIN services s ON s.id = w.service_id
     ${where}
     ORDER BY w.posicion ASC, w.created_at ASC`,
    values
  );

  return result.rows.map((r) => normalizarWaitlist(r));
}

export async function createWaitlistEntry(data, user, ipAddress) {
  const {
    client_id: rawClientId,
    professional_id,
    service_id,
    fecha_deseada,
    franja_horaria,
    email
  } = data;

  // Si es CLIENTE, solo puede inscribirse a sí mismo (AGENTS.md §7)
  if (user.rol === 'CLIENTE' && rawClientId && rawClientId !== user.id) {
    const err = new Error('No tienes permiso para hacer esta accion.');
    err.statusCode = 403;
    err.code = 'FORBIDDEN';
    throw err;
  }

  const client_id = user.rol === 'CLIENTE' ? user.id : (rawClientId || user.id);

  if (!client_id || !professional_id || !service_id || !fecha_deseada) {
    const err = new Error('Faltan datos para inscribirte en lista de espera.');
    err.statusCode = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  if (email && !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)) {
    const err = new Error('Revisa tu correo para avisarte.');
    err.statusCode = 422;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Verificar duplicado en estado EN_ESPERA
    const dupRes = await client.query(
      `SELECT id FROM waitlist
       WHERE client_id = $1
         AND professional_id = $2
         AND service_id = $3
         AND fecha_deseada = $4
         AND estado = 'EN_ESPERA'`,
      [client_id, professional_id, service_id, fecha_deseada]
    );
    if (dupRes.rows.length > 0) {
      await client.query('ROLLBACK');
      const err = new Error('Ya estás en lista de espera para esa fecha y servicio.');
      err.statusCode = 422;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }

    // Calcular siguiente posición en la cola de forma atómica
    const posRes = await client.query(
      `SELECT COALESCE(MAX(posicion), 0) + 1 AS next_pos
       FROM waitlist
       WHERE professional_id = $1 AND estado IN ('EN_ESPERA', 'OFERTADO')`,
      [professional_id]
    );
    const posicion = Number(posRes.rows[0].next_pos) || 1;
    const wtlId = `wtl-${crypto.randomUUID().slice(0, 8)}`;
    const franja = (franja_horaria && franja_horaria.trim()) ? franja_horaria.trim() : 'CUALQUIERA';

    const insertRes = await client.query(
      `INSERT INTO waitlist
         (id, client_id, professional_id, service_id, fecha_deseada,
          franja_horaria, posicion, estado, ventana_expiracion, created_by, updated_by)
       VALUES
         ($1, $2, $3, $4, $5, $6, $7, 'EN_ESPERA', NULL, $8, $8)
       RETURNING *`,
      [wtlId, client_id, professional_id, service_id, fecha_deseada, franja, posicion, user.id || 'system']
    );

    await logAudit({
      userId: user.id,
      accion: 'CREAR_ESPERA',
      tablaAfectada: 'waitlist',
      registroId: wtlId,
      valoresAnteriores: null,
      valoresNuevos: {
        client_id,
        professional_id,
        service_id,
        fecha_deseada,
        franja_horaria: franja,
        posicion,
        estado: 'EN_ESPERA'
      },
      ipAddress
    });

    await client.query('COMMIT');
    return normalizarWaitlist(insertRes.rows[0]);
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { }
    throw err;
  } finally {
    client.release();
  }
}

export async function updateWaitlistEntry(id, data, user, ipAddress) {
  const { estado } = data;
  const estadosValidos = ['EN_ESPERA', 'OFERTADO', 'ACEPTADO', 'EXPIRADO', 'CANCELADO'];

  if (!estado || !estadosValidos.includes(estado)) {
    const err = new Error('Estado de lista de espera no válido.');
    err.statusCode = 422;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const wtlRes = await client.query('SELECT * FROM waitlist WHERE id = $1 FOR UPDATE', [id]);
    if (wtlRes.rows.length === 0) {
      await client.query('ROLLBACK');
      const err = new Error('El registro de lista de espera no existe.');
      err.statusCode = 404;
      err.code = 'NOT_FOUND';
      throw err;
    }
    const current = wtlRes.rows[0];

    // CLIENTE solo puede modificar sus propios registros (ej. ACEPTADO / CANCELADO)
    if (user.rol === 'CLIENTE') {
      if (current.client_id !== user.id || !['ACEPTADO', 'CANCELADO'].includes(estado)) {
        await client.query('ROLLBACK');
        const err = new Error('No tienes permiso para hacer esta accion.');
        err.statusCode = 403;
        err.code = 'FORBIDDEN';
        throw err;
      }
    }

    const updateRes = await client.query(
      `UPDATE waitlist
       SET estado = $1,
           ventana_expiracion = CASE WHEN $4::boolean THEN NOW() + INTERVAL '15 minutes' ELSE ventana_expiracion END,
           updated_by = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [estado, user.id || 'system', id, estado === 'OFERTADO']
    );

    await logAudit({
      userId: user.id,
      accion: estado === 'OFERTADO' ? 'OFERTAR_CUPO' : 'ACTUALIZAR_ESPERA',
      tablaAfectada: 'waitlist',
      registroId: id,
      valoresAnteriores: { estado: current.estado },
      valoresNuevos: { estado },
      ipAddress
    });

    await client.query('COMMIT');
    return normalizarWaitlist(updateRes.rows[0]);
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { }
    throw err;
  } finally {
    client.release();
  }
}
