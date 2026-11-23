import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

// 3A: AGENTS.md v1.3 - Bearer desde sessionStorage, sin cabeceras simuladas.
// API_BASE_URL ya incluye /api, no se le suma otro /api.
function getToken() { try { return sessionStorage.getItem('token') || null; } catch { return null; } }
function authHeaders(extra = {}) { const t = getToken(); return t ? { ...extra, Authorization: `Bearer ${t}` } : { ...extra }; }
function clearSessionAndRedirect() { try { sessionStorage.removeItem('token'); sessionStorage.removeItem('currentUser'); } catch {} if (typeof window !== 'undefined') { try { window.location.hash = '#/login'; } catch {} } }
async function throwFromResponse(response, fallback) { let data = {}; try { data = await response.json(); } catch {} const msg = data?.error?.message || fallback; const code = data?.error?.code || ''; if (response.status === 401) { clearSessionAndRedirect(); throw makeError('UNAUTHORIZED', 'Sesión expirada. Inicia sesión de nuevo.'); } if (response.status === 403) { throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta accion.'); } if (response.status === 400) { throw makeError(code || 'VALIDATION_ERROR', msg); } if (response.status === 409) { throw makeError(code || 'SLOT_CONFLICT', msg); } throw makeError(code || 'FETCH_ERROR', msg); }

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
  const response = await fetch(url, { cache: 'no-store', headers: authHeaders() });
  if (!response.ok) await throwFromResponse(response, 'No se pudo cargar los horarios. Inténtalo de nuevo.');
  return await response.json();
}

export async function createSchedule(data, userId = 'usr-1', userRole = 'ADMIN') {
  if (userRole === 'CLIENTE') {
    throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta accion.');
  }
  if (data.hora_inicio && data.hora_fin && data.hora_inicio >= data.hora_fin) {
    throw makeError('VALIDATION_ERROR', 'La hora de inicio debe ser menor que la hora de fin.');
  }
  // CORREGIDO: 409 jornada vs jornada por dia_semana + traslape de hora
  if (data.professional_id && data.dia_semana !== undefined && data.hora_inicio && data.hora_fin) {
    const resJ = await fetch(`${API_BASE_URL}/schedules?professional_id=${data.professional_id}`, { cache: 'no-store', headers: authHeaders() });
    if (resJ.ok) {
      const jornadas = await resJ.json();
      const choqueJ = jornadas.find((j) => diaCoincide(j.dia_semana, data.dia_semana) && hayTraslape(data.hora_inicio, data.hora_fin, j.hora_inicio, j.hora_fin));
      if (choqueJ) throw makeError('SLOT_CONFLICT', 'Ese horario se cruza con una cita confirmada. Elige otro bloque.');
    }
  }
  // 409 jornada vs cita CONFIRMADA si viene fecha_bloqueo
  if (data.professional_id && data.fecha_bloqueo) {
    const res = await fetch(`${API_BASE_URL}/appointments?professional_id=${data.professional_id}&fecha=${data.fecha_bloqueo}`, { cache: 'no-store', headers: authHeaders() });
    if (res.ok) {
      const citas = await res.json();
      const choque = citas.find((a) => a.estado === 'CONFIRMADA' && a.hora_inicio >= data.hora_inicio && a.hora_inicio < data.hora_fin);
      if (choque) throw makeError('SLOT_CONFLICT', 'Ese horario se cruza con una cita confirmada. Elige otro bloque.');
    }
  }
  const payload = { ...data, created_by: userId, updated_by: userId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/schedules`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
  });
  if (!response.ok) await throwFromResponse(response, 'No se pudo crear el horario. Inténtalo de nuevo.');
  return await response.json();
}