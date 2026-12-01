// ============================================================
// schedules.service.js — PT-1 Horarios y Bloqueos
// AGENTS.md v1.3 | RF-01, RF-02, RF-03
// ============================================================

import crypto from 'crypto';
import { pool } from '../config/db.js';
import { logAudit } from './audit.service.js';

function normalizarHoraHHMM(hora) {
  if (typeof hora === 'string' && hora.length >= 5) return hora.slice(0, 5);
  return hora;
}

function normalizarHorario(sch) {
  if (!sch) return sch;
  if (sch.hora_inicio !== undefined && sch.hora_inicio !== null) {
    sch.hora_inicio = normalizarHoraHHMM(String(sch.hora_inicio));
  }
  if (sch.hora_fin !== undefined && sch.hora_fin !== null) {
    sch.hora_fin = normalizarHoraHHMM(String(sch.hora_fin));
  }
  if (sch.fecha_bloqueo instanceof Date) {
    sch.fecha_bloqueo = sch.fecha_bloqueo.toISOString().slice(0, 10);
  }
  return sch;
}

export async function getSchedules(filters = {}) {
  const { professional_id } = filters;
  const conditions = ['activo = true'];
  const values = [];
  let idx = 1;

  if (professional_id) {
    conditions.push(`professional_id = $${idx++}`);
    values.push(professional_id);
  }

  const where = `WHERE ${conditions.join(' AND ')}`;
  const result = await pool.query(
    `SELECT * FROM schedules ${where} ORDER BY dia_semana ASC NULLS LAST, fecha_bloqueo ASC NULLS LAST, hora_inicio ASC`,
    values
  );

  return result.rows.map((r) => normalizarHorario(r));
}

export async function createSchedule(data, user, ipAddress) {
  const {
    professional_id,
    dia_semana = null,
    fecha_bloqueo = null,
    hora_inicio,
    hora_fin,
    es_bloqueo = false,
    motivo_bloqueo = null
  } = data;

  if (!professional_id || !hora_inicio || !hora_fin) {
    const err = new Error('Campos obligatorios faltantes: professional_id, hora_inicio, hora_fin.');
    err.statusCode = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  if (normalizarHoraHHMM(hora_inicio) >= normalizarHoraHHMM(hora_fin)) {
    const err = new Error('La hora de inicio debe ser menor que la hora de fin.');
    err.statusCode = 422;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  if (!es_bloqueo && (dia_semana === null || dia_semana === undefined)) {
    const err = new Error('El campo dia_semana es obligatorio para jornadas laborales.');
    err.statusCode = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  if (dia_semana !== null && dia_semana !== undefined) {
    const diaNum = Number(dia_semana);
    if (!Number.isInteger(diaNum) || diaNum < 1 || diaNum > 7) {
      const err = new Error('dia_semana debe estar entre 1 (Lunes) y 7 (Domingo).');
      err.statusCode = 422;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
  }

  if (es_bloqueo && !fecha_bloqueo) {
    const err = new Error('El campo fecha_bloqueo es obligatorio para bloqueos.');
    err.statusCode = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Verificar profesional existente y propiedad si el rol es PROFESIONAL (AGENTS.md §7)
    const profRes = await client.query(
      'SELECT id, user_id FROM professionals WHERE id = $1 AND activo = true',
      [professional_id]
    );
    if (profRes.rows.length === 0) {
      await client.query('ROLLBACK');
      const err = new Error('El profesional no existe o no está activo.');
      err.statusCode = 422;
      err.code = 'PROFESSIONAL_NOT_FOUND';
      throw err;
    }

    if (user.rol === 'PROFESIONAL' && profRes.rows[0].user_id !== user.id) {
      await client.query('ROLLBACK');
      const err = new Error('No tienes permiso para hacer esta accion.');
      err.statusCode = 403;
      err.code = 'FORBIDDEN';
      throw err;
    }

    // Validar traslape con otra jornada activa del mismo día
    if (!es_bloqueo && dia_semana !== null && dia_semana !== undefined) {
      const choqueJornada = await client.query(
        `SELECT id FROM schedules
         WHERE professional_id = $1
           AND dia_semana = $2
           AND es_bloqueo = false
           AND activo = true
           AND hora_inicio < $4::time
           AND $3::time < hora_fin`,
        [professional_id, Number(dia_semana), hora_inicio, hora_fin]
      );
      if (choqueJornada.rows.length > 0) {
        await client.query('ROLLBACK');
        const err = new Error('Ese horario se cruza con una cita confirmada. Elige otro bloque.');
        err.statusCode = 409;
        err.code = 'SLOT_CONFLICT';
        throw err;
      }
    }

    // Validar traslape de bloqueo contra citas confirmadas o pendientes de pago
    if (es_bloqueo && fecha_bloqueo) {
      const choqueCita = await client.query(
        `SELECT id FROM appointments
         WHERE professional_id = $1
           AND fecha = $2
           AND estado IN ('CONFIRMADA', 'PENDIENTE_PAGO')
           AND hora_inicio < $4::time
           AND $3::time < hora_fin`,
        [professional_id, fecha_bloqueo, hora_inicio, hora_fin]
      );
      if (choqueCita.rows.length > 0) {
        await client.query('ROLLBACK');
        const err = new Error('Ese horario se cruza con una cita confirmada. Elige otro bloque.');
        err.statusCode = 409;
        err.code = 'SLOT_CONFLICT';
        throw err;
      }
    }

    const schId = `sch-${crypto.randomUUID().slice(0, 8)}`;
    const insertRes = await client.query(
      `INSERT INTO schedules
         (id, professional_id, dia_semana, fecha_bloqueo, hora_inicio, hora_fin,
          es_bloqueo, motivo_bloqueo, activo, created_by, updated_by)
       VALUES
         ($1, $2, $3, $4, $5, $6, $7, $8, true, $9, $9)
       RETURNING *`,
      [
        schId,
        professional_id,
        dia_semana !== null && dia_semana !== undefined ? Number(dia_semana) : null,
        fecha_bloqueo || null,
        hora_inicio,
        hora_fin,
        Boolean(es_bloqueo),
        motivo_bloqueo || null,
        user.id || 'system'
      ]
    );

    await logAudit({
      userId: user.id,
      accion: es_bloqueo ? 'CREAR_BLOQUEO' : 'CREAR_HORARIO',
      tablaAfectada: 'schedules',
      registroId: schId,
      valoresAnteriores: null,
      valoresNuevos: {
        professional_id,
        dia_semana,
        fecha_bloqueo,
        hora_inicio,
        hora_fin,
        es_bloqueo: Boolean(es_bloqueo),
        motivo_bloqueo
      },
      ipAddress
    });

    await client.query('COMMIT');
    return normalizarHorario(insertRes.rows[0]);
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { }
    throw err;
  } finally {
    client.release();
  }
}
