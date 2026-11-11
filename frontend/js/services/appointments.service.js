import { API_BASE_URL } from '../config.js';

export async function getAppointments(filters = {}) {
  const params = new URLSearchParams(filters);
  const response = await fetch(`${API_BASE_URL}/appointments?${params.toString()}`);
  if (!response.ok) throw new Error('Error al obtener lista de citas');
  return await response.json();
}

export async function createAppointment(data, userId = 'usr-4', userRole = 'CLIENTE') {
  // SIMULACIÓN: reemplazar en el Laboratorio 5 con SELECT FOR UPDATE o restricción de base de datos
  const existingRes = await fetch(
    `${API_BASE_URL}/appointments?professional_id=${data.professional_id}&fecha=${data.fecha}&hora_inicio=${data.hora_inicio}`
  );
  if (existingRes.ok) {
    const existing = await existingRes.json();
    const conflict = existing.find(apt => apt.estado === 'CONFIRMADA' || apt.estado === 'PENDIENTE_PAGO');
    if (conflict) {
      throw {
        status: 409,
        error: {
          code: 'SLOT_CONFLICT',
          message: 'Ese horario se cruza con una cita confirmada. Elige otro bloque.'
        }
      };
    }
  }

  const payload = {
    ...data,
    created_by: userId,
    updated_by: userId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const response = await fetch(`${API_BASE_URL}/appointments`, {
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
    throw errorData;
  }
  return await response.json();
}

export async function updateAppointment(id, data, userId = 'usr-1', userRole = 'ADMIN') {
  const payload = {
    ...data,
    updated_by: userId,
    updated_at: new Date().toISOString()
  };
  const response = await fetch(`${API_BASE_URL}/appointments/${id}`, {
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
