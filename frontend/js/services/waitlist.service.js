import { API_BASE_URL } from '../config.js';

export async function getWaitlist(professionalId = null) {
  let url = `${API_BASE_URL}/waitlist`;
  if (professionalId) url += `?professional_id=${professionalId}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Error al cargar lista de espera');
  return await response.json();
}

export async function createWaitlistEntry(data, userId = 'usr-7', userRole = 'CLIENTE') {
  const payload = {
    ...data,
    created_by: userId,
    updated_by: userId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  const response = await fetch(`${API_BASE_URL}/waitlist`, {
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

export async function updateWaitlistEntry(id, data, userId = 'usr-1', userRole = 'ADMIN') {
  const payload = {
    ...data,
    updated_by: userId,
    updated_at: new Date().toISOString()
  };
  const response = await fetch(`${API_BASE_URL}/waitlist/${id}`, {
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
