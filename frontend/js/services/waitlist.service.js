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
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo cargar la lista de espera. Inténtalo de nuevo.');
  return await response.json();
}

export async function createWaitlistEntry(data, userId = 'usr-7', userRole = 'CLIENTE') {
  if (data.email && !isValidEmail(data.email)) {
    throw makeError('VALIDATION_ERROR', 'Revisa tu correo para avisarte.');
  }
  if (!data.client_id || !data.professional_id || !data.service_id) {
    throw makeError('VALIDATION_ERROR', 'Faltan datos para inscribirte en lista de espera.');
  }
  // CORREGIDO: posicion automática + anti-duplicado
  let posicion = 1;
  const resCola = await fetch(`${API_BASE_URL}/waitlist?professional_id=${data.professional_id}`, { cache: 'no-store' });
  if (resCola.ok) {
    const cola = await resCola.json();
    const enEspera = cola.filter((w) => w.estado === 'EN_ESPERA');
    const duplicado = enEspera.find((w) => w.client_id === data.client_id && w.service_id === data.service_id && w.fecha_deseada === data.fecha_deseada);
    if (duplicado) throw makeError('VALIDATION_ERROR', 'Ya estás en lista de espera para esa fecha y servicio.');
    posicion = enEspera.length + 1;
  }
  const payload = { ...data, estado: data.estado || 'EN_ESPERA', posicion, created_by: userId, updated_by: userId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/waitlist`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo inscribir en lista de espera. Inténtalo de nuevo.');
  return await response.json();
}

export async function updateWaitlistEntry(id, data, userId = 'usr-1', userRole = 'ADMIN') {
  const payload = { ...data, updated_by: userId, updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/waitlist/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo actualizar la lista de espera. Inténtalo de nuevo.');
  return await response.json();
}
