// ============================================================
// services.service.js — PT-2 Catálogo de Servicios y Tarifas
// AGENTS.md v1.3 | RF-04, RF-05 | RBAC §7 y §7.1
// ============================================================

import crypto from 'crypto';
import { pool } from '../config/db.js';
import { logAudit } from './audit.service.js';

function validateServiceFields({ nombre, duracion_min, precio, porcentaje_sena }, isPartial = false) {
  if (!isPartial || nombre !== undefined) {
    if (!nombre || !String(nombre).trim()) {
      const err = new Error('El nombre del servicio es obligatorio.');
      err.statusCode = 422;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
  }
  if (!isPartial || duracion_min !== undefined) {
    const dur = Number(duracion_min);
    if (!Number.isFinite(dur) || dur <= 0) {
      const err = new Error('La duración debe ser mayor que 0.');
      err.statusCode = 422;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
  }
  if (!isPartial || precio !== undefined) {
    const pr = Number(precio);
    if (!Number.isFinite(pr) || pr < 0) {
      const err = new Error('El precio no puede ser negativo.');
      err.statusCode = 422;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
  }
  if (!isPartial || porcentaje_sena !== undefined) {
    const sena = Number(porcentaje_sena);
    if (!Number.isFinite(sena) || sena < 0 || sena > 100) {
      const err = new Error('La seña debe estar entre 0% y 100%.');
      err.statusCode = 422;
      err.code = 'VALIDATION_ERROR';
      throw err;
    }
  }
}

export async function getServices(filters = {}, user = null) {
  const { professional_id, activo } = filters;
  const conditions = [];
  const values = [];
  let idx = 1;

  if (professional_id) {
    conditions.push(`professional_id = $${idx++}`);
    values.push(professional_id);
  }

  // CLIENTE solo ve servicios activos (AGENTS.md §10.4)
  if (user?.rol === 'CLIENTE') {
    conditions.push('activo = true');
  } else if (activo !== undefined) {
    conditions.push(`activo = $${idx++}`);
    values.push(activo === true || activo === 'true');
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await pool.query(
    `SELECT * FROM services ${where} ORDER BY id ASC`,
    values
  );

  return result.rows;
}

export async function createService(data, user, ipAddress) {
  const { professional_id, nombre, descripcion = null, duracion_min, precio, porcentaje_sena, activo = true } = data;

  if (!professional_id || nombre === undefined || duracion_min === undefined || precio === undefined || porcentaje_sena === undefined) {
    const err = new Error('Campos obligatorios faltantes: professional_id, nombre, duracion_min, precio, porcentaje_sena.');
    err.statusCode = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }

  validateServiceFields({ nombre, duracion_min, precio, porcentaje_sena }, false);

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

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

    // Un PROFESIONAL solo puede crear servicios para su propio professional_id (AGENTS.md §7)
    if (user.rol === 'PROFESIONAL' && profRes.rows[0].user_id !== user.id) {
      await client.query('ROLLBACK');
      const err = new Error('No tienes permiso para hacer esta accion.');
      err.statusCode = 403;
      err.code = 'FORBIDDEN';
      throw err;
    }

    const srvId = `srv-${crypto.randomUUID().slice(0, 8)}`;
    const insertRes = await client.query(
      `INSERT INTO services
         (id, professional_id, nombre, descripcion, duracion_min, precio, porcentaje_sena, activo, created_by, updated_by)
       VALUES
         ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
       RETURNING *`,
      [
        srvId,
        professional_id,
        String(nombre).trim(),
        descripcion,
        Number(duracion_min),
        Number(precio),
        Number(porcentaje_sena),
        Boolean(activo),
        user.id || 'system'
      ]
    );

    await logAudit({
      userId: user.id,
      accion: 'CREAR_SERVICIO',
      tablaAfectada: 'services',
      registroId: srvId,
      valoresAnteriores: null,
      valoresNuevos: {
        professional_id,
        nombre: String(nombre).trim(),
        duracion_min: Number(duracion_min),
        precio: Number(precio),
        porcentaje_sena: Number(porcentaje_sena),
        activo: Boolean(activo)
      },
      ipAddress
    });

    await client.query('COMMIT');
    return insertRes.rows[0];
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { }
    throw err;
  } finally {
    client.release();
  }
}

export async function updateService(id, data, user, ipAddress) {
  const { nombre, descripcion, duracion_min, precio, porcentaje_sena, activo } = data;

  validateServiceFields({ nombre, duracion_min, precio, porcentaje_sena }, true);

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const srvRes = await client.query(
      `SELECT s.*, p.user_id AS prof_user_id
       FROM services s
       INNER JOIN professionals p ON p.id = s.professional_id
       WHERE s.id = $1
       FOR UPDATE OF s`,
      [id]
    );
    if (srvRes.rows.length === 0) {
      await client.query('ROLLBACK');
      const err = new Error('El servicio no existe.');
      err.statusCode = 404;
      err.code = 'NOT_FOUND';
      throw err;
    }
    const current = srvRes.rows[0];

    if (user.rol === 'PROFESIONAL' && current.prof_user_id !== user.id) {
      await client.query('ROLLBACK');
      const err = new Error('No tienes permiso para hacer esta accion.');
      err.statusCode = 403;
      err.code = 'FORBIDDEN';
      throw err;
    }

    const sets = ['updated_by = $1', 'updated_at = NOW()'];
    const values = [user.id || 'system'];
    let idx = 2;

    if (nombre !== undefined) { sets.push(`nombre = $${idx++}`); values.push(String(nombre).trim()); }
    if (descripcion !== undefined) { sets.push(`descripcion = $${idx++}`); values.push(descripcion); }
    if (duracion_min !== undefined) { sets.push(`duracion_min = $${idx++}`); values.push(Number(duracion_min)); }
    if (precio !== undefined) { sets.push(`precio = $${idx++}`); values.push(Number(precio)); }
    if (porcentaje_sena !== undefined) { sets.push(`porcentaje_sena = $${idx++}`); values.push(Number(porcentaje_sena)); }
    if (activo !== undefined) { sets.push(`activo = $${idx++}`); values.push(Boolean(activo)); }

    values.push(id);
    const updateRes = await client.query(
      `UPDATE services SET ${sets.join(', ')} WHERE id = $${idx} RETURNING *`,
      values
    );

    await logAudit({
      userId: user.id,
      accion: 'ACTUALIZAR_SERVICIO',
      tablaAfectada: 'services',
      registroId: id,
      valoresAnteriores: {
        nombre: current.nombre,
        precio: current.precio,
        porcentaje_sena: current.porcentaje_sena,
        activo: current.activo
      },
      valoresNuevos: data,
      ipAddress
    });

    await client.query('COMMIT');
    return updateRes.rows[0];
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { }
    throw err;
  } finally {
    client.release();
  }
}
