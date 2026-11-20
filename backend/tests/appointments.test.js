// ============================================================
// appointments.test.js — Tests Jest + Supertest
// Integrante 2 | AGENTS.md v1.3 | RF-06, RF-07, RF-08, RF-09, RF-10
// Comando: npm test  (desde carpeta backend/)
// IMPORTANTE: ESModules — usar import, NO require
// ============================================================

import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/config/db.js';

// ─────────────────────────────────────────────────────────────
// Token de prueba: se obtiene haciendo login real antes de los tests
// ─────────────────────────────────────────────────────────────
let tokenAdmin = '';
let tokenCliente = '';
let aptIdCreado = '';

// Antes de todos los tests: login para obtener tokens reales
beforeAll(async () => {
  // Login ADMIN (usr-1 — daniel@agendapro.demo)
  const resAdmin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'daniel@agendapro.demo', password: 'secret' });
  tokenAdmin = resAdmin.body.token;

  // Login CLIENTE (usr-4 — maria.torres@gmail.com)
  const resCliente = await request(app)
    .post('/api/auth/login')
    .send({ email: 'maria.torres@gmail.com', password: 'secret' });
  tokenCliente = resCliente.body.token;
});

// Al terminar: cerrar pool de conexiones
afterAll(async () => {
  await pool.end();
});

// ─────────────────────────────────────────────────────────────
// SUITE: PT-3 — POST /api/appointments
// ─────────────────────────────────────────────────────────────
describe('PT-3 POST /api/appointments', () => {

  // CP-01: Crear cita válida
  test('RF-06, RF-07: crea cita PENDIENTE_PAGO con hora_fin y TTL', async () => {
    const res = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        client_id: 'usr-4',
        professional_id: 'prof-1',
        service_id: 'srv-1',
        fecha: '2026-11-25',   // Fecha libre, no en seed
        hora_inicio: '09:00'
      });

    expect(res.status).toBe(201);
    expect(res.body.estado).toBe('PENDIENTE_PAGO');
    expect(res.body.hora_fin).toBe('10:00');       // srv-1 = 60 min
    expect(res.body.monto_sena).toBeDefined();
    expect(res.body.expiracion_pre_reserva).not.toBeNull(); // TTL 10 min

    aptIdCreado = res.body.id; // Guardar para tests de pago
  });

  // CP-02: Traslape — mismo profesional, mismo día, horario que choca
  test('RF-07: rechaza traslape con 409 y code SLOT_CONFLICT', async () => {
    const res = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        client_id: 'usr-5',
        professional_id: 'prof-1',
        service_id: 'srv-1',
        fecha: '2026-11-25',   // Misma fecha que CP-01
        hora_inicio: '09:30'   // Choca: 09:00–10:00 y 09:30–10:30 se solapan
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SLOT_CONFLICT');
    expect(res.body.error.message).toBe('Ese horario se cruza con una cita confirmada. Elige otro bloque.');
  });

  // CP-03: Datos incompletos
  test('RF-06: rechaza datos incompletos con 400', async () => {
    const res = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        client_id: 'usr-4',
        // sin professional_id, fecha ni hora_inicio
        service_id: 'srv-1'
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  // Email inválido
  test('RF-06: rechaza email con formato inválido con 422', async () => {
    const res = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        client_id: 'usr-4',
        professional_id: 'prof-1',
        service_id: 'srv-1',
        fecha: '2026-11-26',
        hora_inicio: '09:00',
        email: 'no-es-un-email'
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_EMAIL');
  });

  // TTL verificado: expiracion_pre_reserva debe ser ~10 min en el futuro
  test('RF-08: expiracion_pre_reserva está en el futuro (TTL 10 min)', async () => {
    const res = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        client_id: 'usr-6',
        professional_id: 'prof-1',
        service_id: 'srv-2',
        fecha: '2026-11-27',
        hora_inicio: '11:00'
      });

    expect(res.status).toBe(201);
    const expiracion = new Date(res.body.expiracion_pre_reserva);
    const ahora = new Date();
    const diffMin = (expiracion - ahora) / 60000;
    expect(diffMin).toBeGreaterThan(8);   // Al menos 8 min en el futuro
    expect(diffMin).toBeLessThan(12);     // No más de 12 min
  });

});

// ─────────────────────────────────────────────────────────────
// SUITE: PT-4 — POST /api/payments
// ─────────────────────────────────────────────────────────────
describe('PT-4 POST /api/payments', () => {

  // CP-05: Monto incorrecto
  test('RF-09: rechaza monto incorrecto con 422', async () => {
    const res = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        appointment_id: aptIdCreado,
        monto: 1.00,                 // No coincide con monto_sena
        metodo_pago: 'TARJETA_SANDBOX'
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_PAYMENT_AMOUNT');
  });

  // CP-04: Pago válido → cita CONFIRMADA
  test('RF-09, RF-11: pago correcto deja cita CONFIRMADA en la misma TX', async () => {
    // Primero obtener monto_sena de la cita creada
    const citaRes = await request(app)
      .get(`/api/appointments/${aptIdCreado}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    const montoSena = citaRes.body.monto_sena;

    const res = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        appointment_id: aptIdCreado,
        monto: parseFloat(montoSena),
        metodo_pago: 'TARJETA_SANDBOX'
      });

    expect(res.status).toBe(201);
    expect(res.body.pago.estado).toBe('APROBADO');
    expect(res.body.cita.estado).toBe('CONFIRMADA');
    expect(res.body.pago.comprobante_codigo).toMatch(/^COMP-/);
  });

  // RF-10: Segundo pago APROBADO debe rechazarse
  test('RF-10: segundo pago APROBADO para la misma cita es rechazado (409)', async () => {
    const citaRes = await request(app)
      .get(`/api/appointments/${aptIdCreado}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    const montoSena = citaRes.body.monto_sena;

    const res = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        appointment_id: aptIdCreado,
        monto: parseFloat(montoSena),
        metodo_pago: 'TARJETA_SANDBOX'
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PAYMENT_ALREADY_APPROVED');
  });

  // RF-09: No se puede pagar cita CANCELADA
  test('RF-09: rechaza pago de cita en estado no permitido (422)', async () => {
    // apt-4 está CANCELADA en el seed
    const res = await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        appointment_id: 'apt-4',
        monto: 36.00,
        metodo_pago: 'TARJETA_SANDBOX'
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_APPOINTMENT_STATE');
  });

});
