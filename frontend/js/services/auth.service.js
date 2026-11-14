import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

export async function getTestUsers() {
  const response = await fetch(`${API_BASE_URL}/users`, { cache: 'no-store' });
  if (!response.ok) throw makeError('FETCH_ERROR', 'No se pudo conectar con el servidor. Inténtalo de nuevo.');
  return await response.json();
}

export async function loginAs(userId) {
  const response = await fetch(`${API_BASE_URL}/users/${userId}`, { cache: 'no-store' });
  if (!response.ok) throw makeError('FETCH_ERROR', 'Usuario no encontrado');
  const user = await response.json();
  localStorage.setItem('currentUser', JSON.stringify(user));
  return user;
}
