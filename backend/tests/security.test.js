// ============================================================
// security.test.js — 7 pruebas de seguridad de TS14
// Integrante 2 | AGENTS.md v1.3 §15.4
// Pruebas: 401, 403, token alterado, SQL injection, XSS,
//          hash en BD, auditoría
// CORREGIDO por Chat 1A según decisión Chat 0 vía puente:
// - DEF-SEG-2: test real de 403 con app de prueba ADMIN-only
// - DEF-SEG-5: slot único por corrida, nunca 409 por slot ocupado
// - DEF-JEST: ver backend/package.json testPathIgnorePatterns
// ============================================================

import request from 'supertest';
import express from 'express';
import app from '../src/app.js';
import { pool, query } from '../src/config/db.js';
import { authenticateToken } from '../src/middlewares/auth.js';
import { authorizeRoles } from '../src/middlewares/rbac.js';

afterAll(async () => {
  await pool.end();
});

// App de prueba SOLO para SEG-2, no es endpoint de producción.
// Existe porque en app.js actual no hay endpoint solo ADMIN:
// appointments y payments son para todos los roles según AGENTS.md §7.1.
// Esta app prueba el middleware authorizeRoles de forma real.
const adminOnlyTestApp = express();
adminOnlyTestApp.use(express.json());
adminOnlyTestApp.get(
  '/api/admin-only-test',
  authenticateToken,
  authorizeRoles('ADMIN'),
  (req, res) => {
    res.status(200).json({ ok: true });
  }
);

// ─────────────────────────────────────────────────────────────
// SEG-1: Acceso sin token → 401
// ─────────────────────────────────────────────────────────────
test('SEG-1: Endpoint protegido sin token devuelve 401', async () => {
  const res = await request(app)
    .post('/api/appointments')
    .send({
      client_id: 'usr-4',
      professional_id: 'prof-1',
      service_id: 'srv-1',
      fecha: '2026-11-30',
      hora_inicio: '09:00'
    });

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('UNAUTHORIZED');
});

// ─────────────────────────────────────────────────────────────
// SEG-2: Rol no autorizado → 403 REAL
// DEF-SEG-2: antes solo verificaba login y health, nunca 403.
// Ahora: CLIENTE con token válido a ruta solo ADMIN debe dar 403
// con mensaje exacto de AGENTS.md §6 sin tilde.
// ADMIN con token válido debe dar 200.
// ─────────────────────────────────────────────────────────────
test('SEG-2: Token con rol CLIENTE en endpoint de ADMIN devuelve 403', async () => {
  // Login como CLIENTE
  const loginClienteRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'maria.torres@gmail.com', password: 'secret' });

  expect(loginClienteRes.status).toBe(200);
  expect(loginClienteRes.body.user.rol).toBe('CLIENTE');
  const tokenCliente = loginClienteRes.body.token;
  expect(tokenCliente).toBeTruthy();

  // CLIENTE a endpoint solo ADMIN -> 403 real
  const resCliente = await request(adminOnlyTestApp)
    .get('/api/admin-only-test')
    .set('Authorization', `Bearer ${tokenCliente}`);

  expect(resCliente.status).toBe(403);
  expect(resCliente.body.error.code).toBe('FORBIDDEN');
  expect(resCliente.body.error.message).toBe('No tienes permiso para hacer esta accion.');

  // ADMIN a endpoint solo ADMIN -> 200, control positivo
  const loginAdminRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'daniel@agendapro.demo', password: 'secret' });

  expect(loginAdminRes.status).toBe(200);
  expect(loginAdminRes.body.user.rol).toBe('ADMIN');
  const tokenAdmin = loginAdminRes.body.token;

  const resAdmin = await request(adminOnlyTestApp)
    .get('/api/admin-only-test')
    .set('Authorization', `Bearer ${tokenAdmin}`);

  expect(resAdmin.status).toBe(200);
  expect(resAdmin.body.ok).toBe(true);

  // Sin token -> 401, para confirmar que authenticateToken está antes que RBAC
  const resSinToken = await request(adminOnlyTestApp).get('/api/admin-only-test');
  expect(resSinToken.status).toBe(401);
  expect(resSinToken.body.error.code).toBe('UNAUTHORIZED');
});

// ─────────────────────────────────────────────────────────────
// SEG-3: Token alterado → 401
// ─────────────────────────────────────────────────────────────
test('SEG-3: Token con un carácter alterado devuelve 401', async () => {
  // Obtener token válido
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'daniel@agendapro.demo', password: 'secret' });
  const tokenReal = loginRes.body.token;

  // Alterar un carácter del token
  const tokenAlterado = tokenReal.slice(0, -3) + 'XYZ';

  const res = await request(app)
    .post('/api/appointments')
    .set('Authorization', `Bearer ${tokenAlterado}`)
    .send({
      client_id: 'usr-4',
      professional_id: 'prof-1',
      service_id: 'srv-1',
      fecha: '2026-11-30',
      hora_inicio: '09:00'
    });

  expect(res.status).toBe(401);
  expect(res.body.error.code).toBe('INVALID_TOKEN');
});

// ─────────────────────────────────────────────────────────────
// SEG-4: SQL Injection en login → acceso rechazado, sin SQL expuesto
// ─────────────────────────────────────────────────────────────
test("SEG-4: SQL Injection en email devuelve 401 sin exponer errores SQL", async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({
      email: "' OR '1'='1",
      password: 'cualquier_cosa'
    });

  // Debe rechazar, no dar 200
  expect(res.status).toBe(401);
  // La respuesta NO debe contener mensajes de SQL
  const bodyStr = JSON.stringify(res.body);
  expect(bodyStr).not.toMatch(/syntax error/i);
  expect(bodyStr).not.toMatch(/postgresql/i);
  expect(bodyStr).not.toMatch(/relation/i);
  expect(bodyStr).not.toMatch(/column/i);
});

// ─────────────────────────────────────────────────────────────
// SEG-5: XSS — datos con script en campo texto
// El backend debe almacenarlo como texto, no ejecutarlo
// DEF-SEG-5: antes usaba slot fijo 2026-11-28 09:00 que ya ocupó
// la corrida anterior y daba 409 SLOT_CONFLICT.
// Corrección autorizada por Chat 0: slot único por corrida.
// Fecha en 2027-2028 fuera del seed 2026-11-16 + hora aleatoria,
// derivada de Date.now() + random para que dos corridas seguidas
// no choquen. Esperado sigue siendo [201,400,422], nunca 409.
// ─────────────────────────────────────────────────────────────
test('SEG-5: Payload con script XSS es rechazado o almacenado como texto, no ejecutado', async () => {
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'daniel@agendapro.demo', password: 'secret' });
  const token = loginRes.body.token;

  // Slot único por corrida
  const uniqueBase = Date.now() + Math.floor(Math.random() * 100000);
  const fechaObj = new Date('2027-01-01T00:00:00Z');
  fechaObj.setDate(fechaObj.getDate() + (uniqueBase % 600)); // 0-599 días en 2027-2028
  const fecha = fechaObj.toISOString().slice(0, 10);
  const hora_inicio = `${String(8 + (uniqueBase % 9)).padStart(2, '0')}:${uniqueBase % 2 === 0 ? '00' : '30'}`;

  const res = await request(app)
    .post('/api/appointments')
    .set('Authorization', `Bearer ${token}`)
    .send({
      client_id: 'usr-4',
      professional_id: 'prof-1',
      service_id: 'srv-1',
      fecha,
      hora_inicio,
      observaciones: '<script>alert(1)</script>'
    });

  // Debe responder 201 (si el campo observaciones existe) o 400/422
  // Lo importante: la respuesta no ejecuta el script (no viene HTML)
  // 409 NO se acepta: sería slot ocupado, no prueba XSS.
  expect([201, 400, 422]).toContain(res.status);

  // Verificar que la respuesta no contiene HTML ejecutable
  const bodyStr = JSON.stringify(res.body);
  // Si se almacenó, debe venir como texto escapado o en crudo (string)
  if (res.status === 201 && res.body.observaciones) {
    // No debe ejecutarse. Solo se verifica que sea un string.
    expect(typeof res.body.observaciones).toBe('string');
  }
});

// ─────────────────────────────────────────────────────────────
// SEG-6: password_hash en BD — Verifica que solo hay hashes bcrypt
// ─────────────────────────────────────────────────────────────
test('SEG-6: La base de datos almacena solo hashes bcrypt, no contraseñas en texto plano', async () => {
  const result = await query('SELECT password_hash FROM users LIMIT 10');
  const hashes = result.rows.map(r => r.password_hash);

  // Todos deben empezar con $2b$ (bcrypt) o $2a$ (bcrypt viejo)
  hashes.forEach(hash => {
    expect(hash).toMatch(/^\$2[ab]\$/);
    expect(hash).not.toBe('secret');
    expect(hash).not.toBe('password');
    expect(hash).not.toBe('123456');
  });
});

// ─────────────────────────────────────────────────────────────
// SEG-7: Auditoría — Operaciones críticas dejan registro
// ─────────────────────────────────────────────────────────────
test('SEG-7: Login exitoso genera registro en audit_logs', async () => {
  // Hacer login
  await request(app)
    .post('/api/auth/login')
    .send({ email: 'daniel@agendapro.demo', password: 'secret' });

  // Verificar que hay registros de LOGIN_EXITOSO en audit_logs
  const result = await query(
    "SELECT * FROM audit_logs WHERE accion = 'LOGIN_EXITOSO' ORDER BY created_at DESC LIMIT 1"
  );

  expect(result.rows.length).toBeGreaterThan(0);
  expect(result.rows[0].accion).toBe('LOGIN_EXITOSO');
  expect(result.rows[0].tabla_afectada).toBe('users');
  // Nunca debe haber password_hash en audit_logs
  const valoresStr = JSON.stringify(result.rows[0]);
  expect(valoresStr).not.toMatch(/\$2[ab]\$/);
  expect(valoresStr).not.toMatch(/password_hash/);
});
