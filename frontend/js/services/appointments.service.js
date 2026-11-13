import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  e.payload = { error: { code, message } };
  return e;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '');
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
  const response = await fetch(url);
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo cargar las citas. Inténtalo de nuevo.');
  return await response.json();
}

export async function getAppointmentsToday(fecha = '2026-11-16') {
  // json-server no tiene /today, routes.json lo mapea a /appointments
  // y filtramos por fecha con query param
  return getAppointments({ fecha });
}

export async function createAppointment(data, userId = 'usr-4', userRole = 'CLIENTE') {
  // Validacion 422 - correo y telefono (RF-08)
  if (!isValidEmail(data.email) && data.email) {
    throw makeError('VALIDATION_ERROR', 'Revisa tu correo y teléfono. El correo no tiene un formato válido.');
  }
  if (!data.client_id || !data.professional_id || !data.service_id || !data.fecha || !data.hora_inicio) {
    throw makeError('VALIDATION_ERROR', 'Faltan datos para crear la cita. Revisa servicio, profesional, fecha y hora.');
  }
  // SIMULACION 409 - json-server no valida, lo validamos aqui antes del POST
  // Regla: no puede haber 2 CONFIRMADA del mismo profesional, misma fecha, misma hora
  const existentes = await getAppointments({ professional_id: data.professional_id, fecha: data.fecha });
  const conflicto = existentes.find((a) => a.hora_inicio === data.hora_inicio && a.estado === 'CONFIRMADA');
  if (conflicto) {
    throw makeError('SLOT_CONFLICT', 'Ese horario se cruza con una cita confirmada. Elige otro bloque.');
  }
  // Pre-reserva: PENDING_PAYMENT + TTL 10 min (RF-07)
  const ahora = new Date();
  const expiracion = new Date(ahora.getTime() + 10 * 60 * 1000).toISOString();
  const payload = {
    ...data,
    estado: 'PENDIENTE_PAGO',
    expiracion_pre_reserva: expiracion,
    created_by: userId,
    updated_by: userId,
    created_at: ahora.toISOString(),
    updated_at: ahora.toISOString()
  };
  const response = await fetch(`${API_BASE_URL}/appointments/pre-reserve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw makeError(err.error?.code || 'FETCH_ERROR', err.error?.message || 'No se pudo crear la cita. Inténtalo de nuevo.');
  }
  return await response.json();
}

export async function updateAppointment(id, data, userId = 'usr-1', userRole = 'ADMIN') {
  // Si es reprogramacion a nuevo horario, validar 409 antes del PATCH
  if (data.fecha && data.hora_inicio && data.professional_id) {
    const existentes = await getAppointments({ professional_id: data.professional_id, fecha: data.fecha });
    const conflicto = existentes.find((a) => a.id !== id && a.hora_inicio === data.hora_inicio && a.estado === 'CONFIRMADA');
    if (conflicto) {
      throw makeError('SLOT_CONFLICT', 'Ese horario se cruza con una cita confirmada. Elige otro bloque.');
    }
  }
  if (data.motivo_cancelacion === '' && data.estado === 'CANCELADA') {
    throw makeError('VALIDATION_ERROR', 'El motivo es obligatorio para cancelar.');
  }
  const payload = { ...data, updated_by: userId, updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/appointments/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo actualizar la cita. Inténtalo de nuevo.');
  return await response.json();
}

export async function checkInAppointment(id, userId = 'usr-1', userRole = 'ADMIN') {
  return updateAppointment(id, { estado: 'ATENDIDA' }, userId, userRole);
}

export async function noShowAppointment(id, userId = 'usr-1', userRole = 'ADMIN') {
  return updateAppointment(id, { estado: 'NO_SHOW' }, userId, userRole);
}
