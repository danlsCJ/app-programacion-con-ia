import { API_BASE_URL } from '../config.js';

export async function getPolicies(professionalId = null) {
  let url = `${API_BASE_URL}/policies`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Error al obtener políticas');
  return await response.json();
}

export async function updatePolicy(id, data, userId = 'usr-2', userRole = 'PROFESIONAL') {
  const payload = {
    ...data,
    updated_by: userId,
    updated_at: new Date().toISOString()
  };
  const response = await fetch(`${API_BASE_URL}/policies/${id}`, {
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
