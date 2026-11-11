import { API_BASE_URL } from '../config.js';

export async function getTestUsers() {
  const response = await fetch(`${API_BASE_URL}/users`);
  if (!response.ok) throw new Error('Error al obtener usuarios de prueba');
  return await response.json();
}

export async function loginAs(userId) {
  const response = await fetch(`${API_BASE_URL}/users/${userId}`);
  if (!response.ok) throw new Error('Usuario no encontrado');
  const user = await response.json();
  localStorage.setItem('currentUser', JSON.stringify(user));
  return user;
}
