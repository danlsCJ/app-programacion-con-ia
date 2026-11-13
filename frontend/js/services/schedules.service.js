import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

export async function getSchedules(professionalId = null) {
  let url = `${API_BASE_URL}/schedules`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url);
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo cargar los horarios. Inténtalo de nuevo.');
  return await response.json();
}

export async function createSchedule(data, userId = 'usr-1', userRole = 'ADMIN') {
  if (userRole === 'CLIENTE') {
    throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta acción.');
  }
  // 422 - hora inicio debe ser menor que hora fin (RF-01)
  if (data.hora_inicio && data.hora_fin && data.hora_inicio >= data.hora_fin) {
    throw makeError('VALIDATION_ERROR', 'La hora de inicio debe ser menor que la hora de fin.');
  }
  // SIMULACION 409 - jornada que se cruza con cita CONFIRMADA
  // Simplificado: si hay cita CONFIRMADA ese dia y esa hora para ese profesional, rechazar
  if (data.professional_id && data.fecha_bloqueo) {
    const res = await fetch(`${API_BASE_URL}/appointments?professional_id=${data.professional_id}&fecha=${data.fecha_bloqueo}`);
    if (res.ok) {
      const citas = await res.json();
      const choque = citas.find((a) => a.estado === 'CONFIRMADA' && a.hora_inicio >= data.hora_inicio && a.hora_inicio < data.hora_fin);
      if (choque) throw makeError('SLOT_CONFLICT', 'Ese horario se cruza con una cita confirmada. Elige otro bloque.');
    }
  }
  const payload = { ...data, created_by: userId, updated_by: userId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/schedules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo crear el horario. Inténtalo de nuevo.');
  return await response.json();
}
