import crypto from 'crypto';
import { query } from '../config/db.js';

export async function logAudit({
  userId = null,
  accion,
  tablaAfectada,
  registroId,
  valoresAnteriores = null,
  valoresNuevos = null,
  ipAddress = null
}) {
  try {
    const id = `aud-${crypto.randomUUID().slice(0, 8)}`;
    const actor = userId || 'system';

    await query(
      `INSERT INTO audit_logs 
       (id, user_id, accion, tabla_afectada, registro_id, valores_anteriores, valores_nuevos, ip_address, created_by, updated_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        id,
        userId,
        accion,
        tablaAfectada,
        registroId,
        valoresAnteriores ? JSON.stringify(valoresAnteriores) : null,
        valoresNuevos ? JSON.stringify(valoresNuevos) : null,
        ipAddress,
        actor,
        actor
      ]
    );
  } catch (err) {
    console.error('Error registrando auditoría:', err.message);
  }
}
