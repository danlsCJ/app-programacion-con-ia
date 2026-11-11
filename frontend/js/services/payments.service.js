import { API_BASE_URL } from '../config.js';

export async function getPayments(appointmentId = null) {
  let url = `${API_BASE_URL}/payments`;
  if (appointmentId) url += `?appointment_id=${appointmentId}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Error al obtener lista de pagos');
  return await response.json();
}

export async function createPayment(data, userId = 'usr-4', userRole = 'CLIENTE') {
  const payload = {
    ...data,
    created_by: userId,
    updated_by: userId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  const response = await fetch(`${API_BASE_URL}/payments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-User-Id': userId,
      'X-User-Role': userRole
    },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error('Error al procesar pago');
  
  const payment = await response.json();
  
  if (payment.estado === 'APROBADO' && payment.appointment_id) {
    await fetch(`${API_BASE_URL}/appointments/${payment.appointment_id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Id': userId,
        'X-User-Role': userRole
      },
      body: JSON.stringify({
        estado: 'CONFIRMADA',
        updated_by: userId,
        updated_at: new Date().toISOString()
      })
    });
  }
  return payment;
}
