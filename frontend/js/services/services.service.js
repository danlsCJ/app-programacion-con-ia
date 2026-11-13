import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

export async function getServices(professionalId = null) {
  let url = `${API_BASE_URL}/services`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url);
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo cargar los servicios. Inténtalo de nuevo.');
  return await response.json();
}

export async function createService(data, userId = 'usr-2', userRole = 'PROFESIONAL') {
  if (userRole === 'CLIENTE') throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta acción.');
  // 422 - validaciones RF-04 y RF-05
  if (data.porcentaje_sena < 0 || data.porcentaje_sena > 100) {
    throw makeError('VALIDATION_ERROR', 'La seña debe estar entre 0% y 100%.');
  }
  if (data.precio < 0) throw makeError('VALIDATION_ERROR', 'El precio no puede ser negativo.');
  if (!data.duracion_min || data.duracion_min <= 0) throw makeError('VALIDATION_ERROR', 'La duración debe ser mayor que 0.');
  if (!data.nombre) throw makeError('VALIDATION_ERROR', 'El nombre del servicio es obligatorio.');
  const payload = { ...data, created_by: userId, updated_by: userId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/services`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo crear el servicio. Inténtalo de nuevo.');
  return await response.json();
}

export async function updateService(id, data, userId = 'usr-2', userRole = 'PROFESIONAL') {
  if (userRole === 'CLIENTE') throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta acción.');
  if (data.porcentaje_sena !== undefined && (data.porcentaje_sena < 0 || data.porcentaje_sena > 100)) {
    throw makeError('VALIDATION_ERROR', 'La seña debe estar entre 0% y 100%.');
  }
  const payload = { ...data, updated_by: userId, updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/services/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo actualizar el servicio. Inténtalo de nuevo.');
  return await response.json();
}
