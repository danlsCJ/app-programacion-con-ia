import { API_BASE_URL } from '../config.js';

function makeError(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

export function getToken() {
  try { return sessionStorage.getItem('token') || null; } catch { return null; }
}

export function getCurrentUser() {
  try {
    const raw = sessionStorage.getItem('currentUser');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function getSession() {
  try {
    const rawUser = sessionStorage.getItem('currentUser');
    return { token: sessionStorage.getItem('token') || null, user: rawUser ? JSON.parse(rawUser) : null };
  } catch { return { token: null, user: null }; }
}

export function getAuthHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function isAuthenticated() {
  try { return !!sessionStorage.getItem('token'); } catch { return false; }
}

export function clearSession() {
  try {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('currentUser');
  } catch {}
}

// AGENTS.md v1.3 sec 7 y 11.1: POST /api/auth/login reemplaza a GET /users.
// GET /users eliminado en backend real. No se expone password_hash.
// Mensaje de login fallido generico, sin indicar si fallo correo o contrasena, sec 6.
export async function login(email, password) {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !password) throw makeError('VALIDATION_ERROR', 'Ingresa correo y contraseña.');
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: cleanEmail, password }),
    cache: 'no-store'
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = data?.error?.code || (response.status === 401 ? 'UNAUTHORIZED' : 'LOGIN_FAILED');
    const message = data?.error?.message || 'Correo o contraseña incorrectos.';
    throw makeError(code, message);
  }
  const token = data?.token || data?.data?.token || null;
  const user = data?.user || data?.usuario || data?.data?.user || null;
  if (!token) throw makeError('LOGIN_FAILED', 'Correo o contraseña incorrectos.');
  try {
    sessionStorage.setItem('token', token);
    if (user) sessionStorage.setItem('currentUser', JSON.stringify(user));
  } catch {}
  return { token, user };
}

// AGENTS.md v1.3 sec 11.1: POST /api/auth/logout invalida sesion en cliente.
// Aunque el backend falle, siempre limpia sesion local.
export async function logout() {
  const token = getToken();
  try {
    if (token) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        cache: 'no-store'
      });
    }
  } catch {}
  clearSession();
}

export function isUnauthorizedStatus(status) {
  return status === 401;
}
