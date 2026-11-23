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

export async function getPolicies(professionalId = null) {
  let url = `${API_BASE_URL}/policies`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url, { cache: 'no-store', headers: authHeaders() });
  if (!response.ok) await throwFromResponse(response, 'No se pudo cargar la política. Inténtalo de nuevo.');
  return await response.json();
}

export async function updatePolicy(id, data, userId = 'usr-2', userRole = 'PROFESIONAL') {
  if (userRole === 'CLIENTE') throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta accion.');
  if (data.umbral_no_shows !== undefined && data.umbral_no_shows <= 0) {
    throw makeError('VALIDATION_ERROR', 'El umbral de no-shows debe ser mayor que 0.');
  }
  if (data.anticipacion_horas !== undefined && data.anticipacion_horas < 0) {
    throw makeError('VALIDATION_ERROR', 'La anticipación no puede ser negativa.');
  }
  if (data.porcentaje_sena_default !== undefined && (data.porcentaje_sena_default < 0 || data.porcentaje_sena_default > 100)) {
    throw makeError('VALIDATION_ERROR', 'La seña debe estar entre 0% y 100%.');
  }
  // CORREGIDO: faltaba validar alto_riesgo
  if (data.porcentaje_sena_alto_riesgo !== undefined && (data.porcentaje_sena_alto_riesgo < 0 || data.porcentaje_sena_alto_riesgo > 100)) {
    throw makeError('VALIDATION_ERROR', 'La seña debe estar entre 0% y 100%.');
  }
  const payload = { ...data, updated_by: userId, updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/policies/${id}`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
  });
  if (!response.ok) await throwFromResponse(response, 'No se pudo guardar la política. Inténtalo de nuevo.');
  return await response.json();
}
