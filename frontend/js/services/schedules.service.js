import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

function hayTraslape(a_inicio, a_fin, b_inicio, b_fin) {
  return a_inicio < b_fin && b_inicio < a_fin;
}

// CORREGIDO: entiende "Lunes a Viernes" y números
function diaCoincide(a, b) {
  if (a === b) return true;
  if ((a === 'Lunes a Viernes' || a === '1-5') && [1, 2, 3, 4, 5].includes(Number(b))) return true;
  if ((b === 'Lunes a Viernes' || b === '1-5') && [1, 2, 3, 4, 5].includes(Number(a))) return true;
  return String(a) === String(b);
}

export async function getSchedules(professionalId = null) {
  let url = `${API_BASE_URL}/schedules`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo cargar los horarios. Inténtalo de nuevo.');
  return await response.json();
}

export async function createSchedule(data, userId = 'usr-1', userRole = 'ADMIN') {
  if (userRole === 'CLIENTE') {
    throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta acción.');
  }
  if (data.hora_inicio && data.hora_fin && data.hora_inicio >= data.hora_fin) {
    throw makeError('VALIDATION_ERROR', 'La hora de inicio debe ser menor que la hora de fin.');
  }
  // CORREGIDO: 409 jornada vs jornada por dia_semana + traslape de hora
  if (data.professional_id && data.dia_semana !== undefined && data.hora_inicio && data.hora_fin) {
    const resJ = await fetch(`${API_BASE_URL}/schedules?professional_id=${data.professional_id}`, { cache: 'no-store' });
    if (resJ.ok) {
      const jornadas = await resJ.json();
      const choqueJ = jornadas.find((j) => diaCoincide(j.dia_semana, data.dia_semana) && hayTraslape(data.hora_inicio, data.hora_fin, j.hora_inicio, j.hora_fin));
      if (choqueJ) throw makeError('SLOT_CONFLICT', 'Ese horario se cruza con una cita confirmada. Elige otro bloque.');
    }
  }
  // 409 jornada vs cita CONFIRMADA si viene fecha_bloqueo
  if (data.professional_id && data.fecha_bloqueo) {
    const res = await fetch(`${API_BASE_URL}/appointments?professional_id=${data.professional_id}&fecha=${data.fecha_bloqueo}`, { cache: 'no-store' });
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