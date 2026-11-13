import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

export async function getPayments(appointmentId = null) {
  let url = `${API_BASE_URL}/payments`;
  if (appointmentId) url += `?appointment_id=${appointmentId}`;
  const response = await fetch(url);
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo cargar los pagos. Inténtalo de nuevo.');
  return await response.json();
}

export async function createPayment(data, userId = 'usr-4', userRole = 'CLIENTE') {
  if (!data.appointment_id || data.monto === undefined) {
    throw makeError('VALIDATION_ERROR', 'Faltan datos para procesar el pago.');
  }
  const payload = { ...data, created_by: userId, updated_by: userId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw makeError('FETCH_ERROR', 'El pago no pudo procesarse. Intenta con otra tarjeta de prueba.');
  const payment = await response.json();
  // Webhook simulado: si APROBADO, cita pasa a CONFIRMADA (RF-10, RF-11)
  if (payment.estado === 'APROBADO' && payment.appointment_id) {
    await fetch(`${API_BASE_URL}/appointments/${payment.appointment_id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-User-Id': userId, 'X-User-Role': userRole },
      body: JSON.stringify({ estado: 'CONFIRMADA', updated_by: userId, updated_at: new Date().toISOString() })
    });
  }
  return payment;
}
