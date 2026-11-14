import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

export async function getPolicies(professionalId = null) {
  let url = `${API_BASE_URL}/policies`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo cargar la política. Inténtalo de nuevo.');
  return await response.json();
}

export async function updatePolicy(id, data, userId = 'usr-2', userRole = 'PROFESIONAL') {
  if (userRole === 'CLIENTE') throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta acción.');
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
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo guardar la política. Inténtalo de nuevo.');
  return await response.json();
}
