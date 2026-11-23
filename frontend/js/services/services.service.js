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

export async function getServices(professionalId = null) {
  let url = `${API_BASE_URL}/services`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url, { cache: 'no-store', headers: authHeaders() });
  if (!response.ok) await throwFromResponse(response, 'No se pudo cargar los servicios. Inténtalo de nuevo.');
  return await response.json();
}

export async function createService(data, userId = 'usr-2', userRole = 'PROFESIONAL') {
  if (userRole === 'CLIENTE') throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta accion.');
  if (data.porcentaje_sena < 0 || data.porcentaje_sena > 100) {
    throw makeError('VALIDATION_ERROR', 'La seña debe estar entre 0% y 100%.');
  }
  if (data.precio < 0) throw makeError('VALIDATION_ERROR', 'El precio no puede ser negativo.');
  if (!data.duracion_min || data.duracion_min <= 0) throw makeError('VALIDATION_ERROR', 'La duración debe ser mayor que 0.');
  if (!data.nombre) throw makeError('VALIDATION_ERROR', 'El nombre del servicio es obligatorio.');
  const payload = { ...data, created_by: userId, updated_by: userId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/services`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
  });
  if (!response.ok) await throwFromResponse(response, 'No se pudo crear el servicio. Inténtalo de nuevo.');
  return await response.json();
}

export async function updateService(id, data, userId = 'usr-2', userRole = 'PROFESIONAL') {
  if (userRole === 'CLIENTE') throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta accion.');
  if (data.porcentaje_sena !== undefined && (data.porcentaje_sena < 0 || data.porcentaje_sena > 100)) {
    throw makeError('VALIDATION_ERROR', 'La seña debe estar entre 0% y 100%.');
  }
  const payload = { ...data, updated_by: userId, updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/services/${id}`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
  });
  if (!response.ok) await throwFromResponse(response, 'No se pudo actualizar el servicio. Inténtalo de nuevo.');
  return await response.json();
}
