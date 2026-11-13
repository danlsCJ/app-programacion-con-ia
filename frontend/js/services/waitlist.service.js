import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '');
}

export async function getWaitlist(professionalId = null) {
  let url = `${API_BASE_URL}/waitlist`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url);
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo cargar la lista de espera. Inténtalo de nuevo.');
  return await response.json();
}

export async function createWaitlistEntry(data, userId = 'usr-7', userRole = 'CLIENTE') {
  // 422 - correo para avisar (RF-16)
  if (data.email && !isValidEmail(data.email)) {
    throw makeError('VALIDATION_ERROR', 'Revisa tu correo para avisarte.');
  }
  if (!data.client_id || !data.professional_id || !data.service_id) {
    throw makeError('VALIDATION_ERROR', 'Faltan datos para inscribirte en lista de espera.');
  }
  const payload = { ...data, estado: data.estado || 'EN_ESPERA', created_by: userId, updated_by: userId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/waitlist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo inscribir en lista de espera. Inténtalo de nuevo.');
  return await response.json();
}

export async function updateWaitlistEntry(id, data, userId = 'usr-1', userRole = 'ADMIN') {
  // PATCH /waitlist/:id es solo para ofertar / aceptar cupo, no para crear (Paso 3 v1.1)
  const payload = { ...data, updated_by: userId, updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/waitlist/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo actualizar la lista de espera. Inténtalo de nuevo.');
  return await response.json();
}
