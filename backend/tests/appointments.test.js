// ============================================================
// appointments.test.js — Tests Jest + Supertest
// Integrante 2 | AGENTS.md v1.3 | RF-06, RF-07, RF-08, RF-09, RF-10 | DEF-8 limpieza + DEF-10 helper + DEF-9 HH:MM + DEF-BACKEND-404 listado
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

// DEF-8: Limpieza automatica - no dejar basura en BD
const FECHAS_PRUEBA = ['2026-11-25', '2026-11-26', '2026-11-27', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'];
async function limpiarCitasPrueba() {
  await pool.query(
    `DELETE FROM payments WHERE appointment_id IN (SELECT id FROM appointments WHERE fecha = ANY($1))`,
    [FECHAS_PRUEBA]
  );
  await pool.query(
    `DELETE FROM appointments WHERE fecha = ANY($1)`,
    [FECHAS_PRUEBA]
  );
}
beforeAll(async () => {
  await limpiarCitasPrueba();
  const resAdmin = await request(app).post('/api/auth/login').send({ email: 'daniel@agendapro.demo', password: 'secret' });
  tokenAdmin = resAdmin.body.token;
  const resCliente = await request(app).post('/api/auth/login').send({ email: 'maria.torres@gmail.com', password: 'secret' });
  tokenCliente = resCliente.body.token;
});
afterAll(async () => {
  await limpiarCitasPrueba();
  await pool.end();
});
// DEF-10: Helper para PT-4 - cada test crea su propia cita, 0 aptIdCreado compartido
let contadorPago = 0;
async function crearCitaPendienteParaPago() {
  contadorPago += 1;
  const fecha = `2026-12-${String(10 + contadorPago).padStart(2, '0')}`;
  const res = await request(app).post('/api/appointments').set('Authorization', `Bearer ${tokenAdmin}`).send({ client_id: 'usr-4', professional_id: 'prof-1', service_id: 'srv-1', fecha, hora_inicio: '09:00' });
  if (res.status !== 201) throw new Error(`Helper crearCitaPendienteParaPago fallo: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body;
}
async function obtenerMontoSena(citaId) {
  const citaRes = await request(app).get(`/api/appointments/${citaId}`).set('Authorization', `Bearer ${tokenAdmin}`);
  if (citaRes.status !== 200) throw new Error(`Helper obtenerMontoSena fallo: ${citaRes.status} ${JSON.stringify(citaRes.body)}`);
  return citaRes.body.monto_sena;
}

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

    // DEF-10: CP-01 ya no guarda id para PT-4. PT-4 crea su propia cita.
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
  test('RF-09: rechaza monto incorrecto con 422', async () => {
    const cita = await crearCitaPendienteParaPago();
    const res = await request(app).post('/api/payments').set('Authorization', `Bearer ${tokenAdmin}`).send({ appointment_id: cita.id, monto: 1.00, metodo_pago: 'TARJETA_SANDBOX' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_PAYMENT_AMOUNT');
  });
  test('RF-09, RF-11: pago correcto deja cita CONFIRMADA en la misma TX', async () => {
    const cita = await crearCitaPendienteParaPago();
    const montoSena = await obtenerMontoSena(cita.id);
    const res = await request(app).post('/api/payments').set('Authorization', `Bearer ${tokenAdmin}`).send({ appointment_id: cita.id, monto: parseFloat(montoSena), metodo_pago: 'TARJETA_SANDBOX' });
    expect(res.status).toBe(201);
    expect(res.body.pago.estado).toBe('APROBADO');
    expect(res.body.cita.estado).toBe('CONFIRMADA');
    expect(res.body.pago.comprobante_codigo).toMatch(/^COMP-/);
  });
  test('RF-10: segundo pago APROBADO para la misma cita es rechazado (409)', async () => {
    const cita = await crearCitaPendienteParaPago();
    const montoSena = await obtenerMontoSena(cita.id);
    await request(app).post('/api/payments').set('Authorization', `Bearer ${tokenAdmin}`).send({ appointment_id: cita.id, monto: parseFloat(montoSena), metodo_pago: 'TARJETA_SANDBOX' });
    const res = await request(app).post('/api/payments').set('Authorization', `Bearer ${tokenAdmin}`).send({ appointment_id: cita.id, monto: parseFloat(montoSena), metodo_pago: 'TARJETA_SANDBOX' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PAYMENT_ALREADY_APPROVED');
  });
  test('RF-09: rechaza pago de cita en estado no permitido (422)', async () => {
    const res = await request(app).post('/api/payments').set('Authorization', `Bearer ${tokenAdmin}`).send({ appointment_id: 'apt-4', monto: 36.00, metodo_pago: 'TARJETA_SANDBOX' });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('INVALID_APPOINTMENT_STATE');
  });
});

// SUITE: DEF-BACKEND-404 - GET /api/appointments listado
describe('DEF-BACKEND-404 GET /api/appointments listado', () => {
  test('GET /api/appointments?fecha=2026-11-16 con token CLIENTE maria da 200 y no 404', async () => {
    const res = await request(app).get('/api/appointments?fecha=2026-11-16').set('Authorization', `Bearer ${tokenCliente}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
  test('GET /api/appointments?fecha=2026-11-16 con token ADMIN daniel da 200 y no 404', async () => {
    const res = await request(app).get('/api/appointments?fecha=2026-11-16').set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
  test('GET /api/appointments?professional_id=prof-1 da 200 y filtra por profesional', async () => {
    const res = await request(app).get('/api/appointments?professional_id=prof-1').set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    for (const cita of res.body) { expect(cita.professional_id).toBe('prof-1'); }
  });
  test('GET /api/appointments sin filtro da 200 y devuelve array', async () => {
    const res = await request(app).get('/api/appointments').set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
  test('GET /api/payments?appointment_id=apt-4 da 200 para anti-duplicado', async () => {
    const res = await request(app).get('/api/payments?appointment_id=apt-4').set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

// SUITE: PT-5 — PATCH /api/appointments/:id (Check-in / No-Show + RBAC)
describe('PT-5 PATCH /api/appointments/:id', () => {
  test('ADMIN puede marcar cita CONFIRMADA como ATENDIDA (200) y rechaza doble check-in (422)', async () => {
    const cita = await crearCitaPendienteParaPago();
    const montoSena = await obtenerMontoSena(cita.id);
    await request(app)
      .post('/api/payments')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ appointment_id: cita.id, monto: parseFloat(montoSena), metodo_pago: 'TARJETA_SANDBOX' });

    const resOk = await request(app)
      .patch(`/api/appointments/${cita.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ estado: 'ATENDIDA' });
    expect(resOk.status).toBe(200);
    expect(resOk.body.estado).toBe('ATENDIDA');

    const resDup = await request(app)
      .patch(`/api/appointments/${cita.id}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ estado: 'NO_SHOW' });
    expect(resDup.status).toBe(422);
    expect(resDup.body.error.code).toBe('INVALID_STATE_TRANSITION');
  });

  test('CLIENTE no puede hacer check-in en PATCH /api/appointments/:id (403)', async () => {
    const res = await request(app)
      .patch('/api/appointments/apt-2')
      .set('Authorization', `Bearer ${tokenCliente}`)
      .send({ estado: 'ATENDIDA' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
