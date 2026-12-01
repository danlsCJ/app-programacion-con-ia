// ============================================================
// waitlist.test.js — Tests Jest + Supertest para PT-7
// AGENTS.md v1.3 | RF-16, RF-17 | RBAC §7.1
// ============================================================

import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/config/db.js';

let tokenAdmin = '';
let tokenProf = '';
let tokenCliente = '';

async function limpiarEsperaPrueba() {
  await pool.query(
    `DELETE FROM waitlist WHERE fecha_deseada IN ('2026-12-26', '2026-12-27')`
  );
}

beforeAll(async () => {
  await limpiarEsperaPrueba();
  const resAdmin = await request(app).post('/api/auth/login').send({ email: 'daniel@agendapro.demo', password: 'secret' });
  tokenAdmin = resAdmin.body.token;
  const resProf = await request(app).post('/api/auth/login').send({ email: 'ana.torres@agendapro.demo', password: 'secret' });
  tokenProf = resProf.body.token;
  const resCli = await request(app).post('/api/auth/login').send({ email: 'maria.torres@gmail.com', password: 'secret' });
  tokenCliente = resCli.body.token;
});

afterAll(async () => {
  await limpiarEsperaPrueba();
  await pool.end();
});

describe('PT-7 GET, POST y PATCH /api/waitlist', () => {
  test('GET /api/waitlist?professional_id=prof-1 retorna 200 y no 404', async () => {
    const res = await request(app)
      .get('/api/waitlist?professional_id=prof-1')
      .set('Authorization', `Bearer ${tokenCliente}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
  });

  test('CLIENTE puede inscribirse en lista de espera (201) y rechaza duplicado (422)', async () => {
    const resOk = await request(app)
      .post('/api/waitlist')
      .set('Authorization', `Bearer ${tokenCliente}`)
      .send({
        client_id: 'usr-4',
        professional_id: 'prof-1',
        service_id: 'srv-1',
        fecha_deseada: '2026-12-26',
        email: 'maria.torres@gmail.com'
      });
    expect(resOk.status).toBe(201);
    expect(resOk.body.id).toMatch(/^wtl-/);
    expect(resOk.body.estado).toBe('EN_ESPERA');

    const resDup = await request(app)
      .post('/api/waitlist')
      .set('Authorization', `Bearer ${tokenCliente}`)
      .send({
        client_id: 'usr-4',
        professional_id: 'prof-1',
        service_id: 'srv-1',
        fecha_deseada: '2026-12-26'
      });
    expect(resDup.status).toBe(422);
    expect(resDup.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('PROFESIONAL puede ofertar cupo mediante PATCH /api/waitlist/:id (200)', async () => {
    const resCreate = await request(app)
      .post('/api/waitlist')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        client_id: 'usr-5',
        professional_id: 'prof-1',
        service_id: 'srv-2',
        fecha_deseada: '2026-12-27',
        franja_horaria: 'MANANA'
      });
    expect(resCreate.status).toBe(201);

    const resOffer = await request(app)
      .patch(`/api/waitlist/${resCreate.body.id}`)
      .set('Authorization', `Bearer ${tokenProf}`)
      .send({ estado: 'OFERTADO' });
    expect(resOffer.status).toBe(200);
    expect(resOffer.body.estado).toBe('OFERTADO');
    expect(resOffer.body.ventana_expiracion).not.toBeNull();
  });

  test('CLIENTE no puede ofertar cupos ajenos (403)', async () => {
    const res = await request(app)
      .patch('/api/waitlist/wtl-2')
      .set('Authorization', `Bearer ${tokenCliente}`)
      .send({ estado: 'OFERTADO' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
