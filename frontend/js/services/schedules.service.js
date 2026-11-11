import { API_BASE_URL } from '../config.js';

export async function getSchedules(professionalId = null) {
  let url = `${API_BASE_URL}/schedules`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Error al cargar horarios');
  return await response.json();
}

export async function createSchedule(data, userId = 'usr-1', userRole = 'ADMIN') {
  const payload = {
    ...data,
    created_by: userId,
    updated_by: userId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  const response = await fetch(`${API_BASE_URL}/schedules`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Id': userId,
      'X-User-Role': userRole
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || 'Error al crear horario');
  }
  return await response.json();
}
