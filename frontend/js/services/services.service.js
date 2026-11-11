import { API_BASE_URL } from '../config.js';

export async function getServices(professionalId = null) {
  let url = `${API_BASE_URL}/services`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Error al obtener servicios');
  return await response.json();
}

export async function createService(data, userId = 'usr-2', userRole = 'PROFESIONAL') {
  if (data.porcentaje_sena < 0 || data.porcentaje_sena > 100) {
    return {
      status: 422,
      error: { code: 'UNPROCESSABLE_ENTITY', message: 'El porcentaje de seña debe estar entre 0% y 100%' }
    };
  }
  const payload = {
    ...data,
    created_by: userId,
    updated_by: userId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  const response = await fetch(`${API_BASE_URL}/services`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Id': userId,
      'X-User-Role': userRole
    },
    body: JSON.stringify(payload)
  });
  return await response.json();
}

export async function updateService(id, data, userId = 'usr-2', userRole = 'PROFESIONAL') {
  const payload = {
    ...data,
    updated_by: userId,
    updated_at: new Date().toISOString()
  };
  const response = await fetch(`${API_BASE_URL}/services/${id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Id': userId,
      'X-User-Role': userRole
    },
    body: JSON.stringify(payload)
  });
  return await response.json();
}
