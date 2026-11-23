import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  e.payload = { error: { code, message } };
  return e;
}

// 3A: AGENTS.md v1.3 - Bearer desde sessionStorage, sin cabeceras simuladas.
// API_BASE_URL ya incluye /api, no se le suma otro /api.
function getToken() { try { return sessionStorage.getItem('token') || null; } catch { return null; } }
function authHeaders(extra = {}) { const t = getToken(); return t ? { ...extra, Authorization: `Bearer ${t}` } : { ...extra }; }
function clearSessionAndRedirect() { try { sessionStorage.removeItem('token'); sessionStorage.removeItem('currentUser'); } catch { } if (typeof window !== 'undefined') { try { window.location.hash = '#/login'; } catch { } } }
async function throwFromResponse(response, fallback) { let data = {}; try { data = await response.json(); } catch { } const msg = data?.error?.message || fallback; const code = data?.error?.code || ''; if (response.status === 401) { clearSessionAndRedirect(); throw makeError('UNAUTHORIZED', 'Sesión expirada. Inicia sesión de nuevo.'); } if (response.status === 403) { throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta accion.'); } if (response.status === 400) { throw makeError(code || 'VALIDATION_ERROR', msg); } if (response.status === 409) { throw makeError('SLOT_CONFLICT', 'Ese horario se cruza con una cita confirmada. Elige otro bloque.'); } throw makeError(code || 'FETCH_ERROR', msg); }

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '');
}

// CORREGIDO Paso 3: normaliza HH:MM:SS -> HH:MM para que 10:30 == 10:30:00
function normHora(h) { return (h || '').toString().slice(0, 5); }

function hayTraslape(a_inicio, a_fin, b_inicio, b_fin) {
  return normHora(a_inicio) < normHora(b_fin) && normHora(b_inicio) < normHora(a_fin);
}

export async function getAppointments(filters = {}) {
  let url = `${API_BASE_URL}/appointments`;
  const params = new URLSearchParams();
  if (filters.professional_id) params.append('professional_id', filters.professional_id);
  if (filters.fecha) params.append('fecha', filters.fecha);
  if (filters.estado) params.append('estado', filters.estado);
  if (filters.client_id) params.append('client_id', filters.client_id);
  const qs = params.toString();
  if (qs) url += `?${qs}`;
  const response = await fetch(url, { cache: 'no-store', headers: authHeaders() });
  if (!response.ok) await throwFromResponse(response, 'No se pudo cargar las citas. Inténtalo de nuevo.');
  return await response.json();
}

export async function getAppointmentsToday(fecha = '2026-11-16') {
  return getAppointments({ fecha });
}

export async function getAppointmentById(id) {
  const response = await fetch(`${API_BASE_URL}/appointments/${id}`, { cache: 'no-store', headers: authHeaders() });
  if (!response.ok) await throwFromResponse(response, 'No se pudo cargar la cita. Inténtalo de nuevo.');
  return await response.json();
}

export async function createAppointment(data, userId = 'usr-4', userRole = 'CLIENTE') {
  if (!isValidEmail(data.email) && data.email) {
    throw makeError('VALIDATION_ERROR', 'Revisa tu correo y teléfono. El correo no tiene un formato válido.');
  }
  if (!data.client_id || !data.professional_id || !data.service_id || !data.fecha || !data.hora_inicio) {
    throw makeError('VALIDATION_ERROR', 'Faltan datos para crear la cita. Revisa servicio, profesional, fecha y hora.');
  }
  const existentes = await getAppointments({ professional_id: data.professional_id, fecha: data.fecha });
  // Si no viene hora_fin, calcularla con duracion (60 min por defecto) para que el traslape sea real
  let hora_fin_calc = data.hora_fin;
  if (!hora_fin_calc && data.duracion_min) {
    const [hh, mm] = normHora(data.hora_inicio).split(':').map(Number);
    const total = hh * 60 + mm + Number(data.duracion_min);
    hora_fin_calc = String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }
  if (!hora_fin_calc) hora_fin_calc = data.hora_inicio; // fallback si no hay duracion
  const hora_fin_nueva = normHora(hora_fin_calc);
  const hora_inicio_nueva = normHora(data.hora_inicio);
  const conflicto = existentes.find((a) => {
    if (a.estado !== 'CONFIRMADA' && a.estado !== 'PENDIENTE_PAGO') return false;
    const a_fin = normHora(a.hora_fin || a.hora_inicio);
    return hayTraslape(hora_inicio_nueva, hora_fin_nueva, normHora(a.hora_inicio), a_fin);
  });
  if (conflicto) {
    throw makeError('SLOT_CONFLICT', 'Ese horario se cruza con una cita confirmada. Elige otro bloque.');
  }
  const ahora = new Date();
  const expiracion = new Date(ahora.getTime() + 10 * 60 * 1000).toISOString();
  const payload = {
    ...data,
    hora_inicio: hora_inicio_nueva,
    hora_fin: hora_fin_nueva,
    estado: 'PENDIENTE_PAGO',
    expiracion_pre_reserva: expiracion,
    created_by: userId,
    updated_by: userId,
    created_at: ahora.toISOString(),
    updated_at: ahora.toISOString()
  };
  // CORREGIDO Paso 3f: json-server v1 ya no tiene --routes, /pre-reserve da 404.
  // Se usa POST /appointments directo, que es lo que json-server si tiene.
  const response = await fetch(`${API_BASE_URL}/appointments`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
  });
  if (!response.ok) await throwFromResponse(response, 'No se pudo crear la cita. Inténtalo de nuevo.');
  return await response.json();
}

export async function updateAppointment(id, data, userId = 'usr-1', userRole = 'ADMIN') {
  // CORREGIDO Paso 3: guard anti-duplicado en el SERVICIO, no solo en main.js
  // Si la cita ya esta ATENDIDA o NO_SHOW, no se puede volver a marcar.
  if (data.estado === 'ATENDIDA' || data.estado === 'NO_SHOW') {
    try {
      const actual = await getAppointmentById(id);
      if (actual.estado === 'ATENDIDA' || actual.estado === 'NO_SHOW') {
        throw makeError('VALIDATION_ERROR', 'Esta cita ya fue registrada.');
      }
    } catch (e) {
      if (e.code === 'VALIDATION_ERROR') throw e;
      // Si no se pudo leer la cita, seguimos y dejamos que el PATCH decida
    }
  }
  if (data.fecha && data.hora_inicio && data.professional_id) {
    const existentes = await getAppointments({ professional_id: data.professional_id, fecha: data.fecha });
    const hora_fin_nueva = normHora(data.hora_fin || data.hora_inicio);
    const hora_inicio_nueva = normHora(data.hora_inicio);
    const conflicto = existentes.find((a) => {
      if (a.id === id) return false;
      if (a.estado !== 'CONFIRMADA' && a.estado !== 'PENDIENTE_PAGO') return false;
      const a_fin = normHora(a.hora_fin || a.hora_inicio);
      return hayTraslape(hora_inicio_nueva, hora_fin_nueva, normHora(a.hora_inicio), a_fin);
    });
    if (conflicto) {
      throw makeError('SLOT_CONFLICT', 'Ese horario se cruza con una cita confirmada. Elige otro bloque.');
    }
  }
  if (data.estado === 'CANCELADA' && !data.motivo_cancelacion?.trim()) {
    throw makeError('VALIDATION_ERROR', 'El motivo es obligatorio para cancelar.');
  }
  const payload = { ...data, updated_by: userId, updated_at: new Date().toISOString() };
  if (payload.hora_inicio) payload.hora_inicio = normHora(payload.hora_inicio);
  if (payload.hora_fin) payload.hora_fin = normHora(payload.hora_fin);
  const response = await fetch(`${API_BASE_URL}/appointments/${id}`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
  });
  if (!response.ok) await throwFromResponse(response, 'No se pudo actualizar la cita. Inténtalo de nuevo.');
  return await response.json();
}

export async function checkInAppointment(id, userId = 'usr-1', userRole = 'ADMIN') {
  return updateAppointment(id, { estado: 'ATENDIDA' }, userId, userRole);
}

export async function noShowAppointment(id, userId = 'usr-1', userRole = 'ADMIN') {
  return updateAppointment(id, { estado: 'NO_SHOW' }, userId, userRole);
}
