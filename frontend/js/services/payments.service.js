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
function clearSessionAndRedirect() { try { sessionStorage.removeItem('token'); sessionStorage.removeItem('currentUser'); } catch { } if (typeof window !== 'undefined') { try { window.location.hash = '#/login'; } catch { } } }
async function throwFromResponse(response, fallback) { let data = {}; try { data = await response.json(); } catch { } const msg = data?.error?.message || fallback; const code = data?.error?.code || ''; if (response.status === 401) { clearSessionAndRedirect(); throw makeError('UNAUTHORIZED', 'Sesión expirada. Inicia sesión de nuevo.'); } if (response.status === 403) { throw makeError('FORBIDDEN', 'No tienes permiso para hacer esta accion.'); } if (response.status === 400) { throw makeError(code || 'VALIDATION_ERROR', msg); } if (response.status === 409) { throw makeError('SLOT_CONFLICT', 'Ese horario se cruza con una cita confirmada. Elige otro bloque.'); } throw makeError(code || 'FETCH_ERROR', msg); }

export async function getPayments(appointmentId = null) {
  let url = `${API_BASE_URL}/payments`;
  if (appointmentId) url += `?appointment_id=${appointmentId}`;
  const response = await fetch(url, { cache: 'no-store', headers: authHeaders() });
  if (!response.ok) await throwFromResponse(response, 'No se pudo cargar los pagos. Inténtalo de nuevo.');
  return await response.json();
}

export async function createPayment(data, userId = 'usr-4', userRole = 'CLIENTE') {
  if (!data.appointment_id || data.monto === undefined) {
    throw makeError('VALIDATION_ERROR', 'Faltan datos para procesar el pago.');
  }
  // CORREGIDO: anti-duplicado - si ya hay un pago APROBADO para esa cita, no crear otro
  const resExist = await fetch(`${API_BASE_URL}/payments?appointment_id=${data.appointment_id}`, { cache: 'no-store', headers: authHeaders() });
  if (resExist.ok) {
    const existentes = await resExist.json();
    const yaPagado = existentes.find((p) => p.estado === 'APROBADO');
    if (yaPagado) throw makeError('VALIDATION_ERROR', 'Este pago ya fue registrado.');
  }
  const payload = { ...data, created_by: userId, updated_by: userId, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  const response = await fetch(`${API_BASE_URL}/payments`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
  });
  if (!response.ok) await throwFromResponse(response, 'El pago no pudo procesarse. Intenta con otra tarjeta de prueba.');
  const payment = await response.json();
  // Webhook simulado: si APROBADO, cita pasa a CONFIRMADA (RF-10, RF-11)
  // Este es el ÚNICO PATCH a CONFIRMADA - en main.js se quitó el duplicado
  if (payment.estado === 'APROBADO' && payment.appointment_id) {
    await fetch(`${API_BASE_URL}/appointments/${payment.appointment_id}`, {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ estado: 'CONFIRMADA', updated_by: userId, updated_at: new Date().toISOString() })
    });
  }
  return payment;
}
