// ============================================================
// schedules.test.js — Tests Jest + Supertest para PT-1
// AGENTS.md v1.3 | RF-01, RF-02, RF-03 | RBAC §7 y §7.1
// ============================================================

import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/config/db.js';

let tokenAdmin = '';
let tokenProf = '';
let tokenCliente = '';

async function limpiarHorariosPrueba() {
  await pool.query(
    `DELETE FROM schedules
     WHERE (professional_id = 'prof-1' AND dia_semana IN (3, 4))
        OR fecha_bloqueo = '2026-12-25'`
  );
}

beforeAll(async () => {
  await limpiarHorariosPrueba();
  const resAdmin = await request(app).post('/api/auth/login').send({ email: 'daniel@agendapro.demo', password: 'secret' });
  tokenAdmin = resAdmin.body.token;
  const resProf = await request(app).post('/api/auth/login').send({ email: 'ana.torres@agendapro.demo', password: 'secret' });
  tokenProf = resProf.body.token;
  const resCli = await request(app).post('/api/auth/login').send({ email: 'maria.torres@gmail.com', password: 'secret' });
  tokenCliente = resCli.body.token;
});

afterAll(async () => {
  await limpiarHorariosPrueba();
  await pool.end();
});

describe('PT-1 GET y POST /api/schedules', () => {
  test('GET /api/schedules?professional_id=prof-1 retorna 200 y no 404', async () => {
    const res = await request(app)
      .get('/api/schedules?professional_id=prof-1')
      .set('Authorization', `Bearer ${tokenProf}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
  });

  test('PROFESIONAL puede crear jornada en su propio perfil (201) y rechaza traslape (409)', async () => {
    const resOk = await request(app)
      .post('/api/schedules')
      .set('Authorization', `Bearer ${tokenProf}`)
      .send({
        professional_id: 'prof-1',
        dia_semana: 3,
        hora_inicio: '09:00',
        hora_fin: '13:00',
        es_bloqueo: false
      });
    expect(resOk.status).toBe(201);
    expect(resOk.body.id).toMatch(/^sch-/);

    const resConflict = await request(app)
      .post('/api/schedules')
      .set('Authorization', `Bearer ${tokenProf}`)
      .send({
        professional_id: 'prof-1',
        dia_semana: 3,
        hora_inicio: '10:00',
        hora_fin: '12:00',
        es_bloqueo: false
      });
    expect(resConflict.status).toBe(409);
    expect(resConflict.body.error.code).toBe('SLOT_CONFLICT');
  });

  test('ADMIN puede crear bloqueo de feriado (201)', async () => {
    const res = await request(app)
      .post('/api/schedules')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        professional_id: 'prof-1',
        fecha_bloqueo: '2026-12-25',
        hora_inicio: '00:00',
        hora_fin: '23:59',
        es_bloqueo: true,
        motivo_bloqueo: 'Bloqueo test PT-1'
      });
    expect(res.status).toBe(201);
    expect(res.body.es_bloqueo).toBe(true);
  });

  test('CLIENTE no puede crear horarios (403)', async () => {
    const res = await request(app)
      .post('/api/schedules')
      .set('Authorization', `Bearer ${tokenCliente}`)
      .send({
        professional_id: 'prof-1',
        dia_semana: 4,
        hora_inicio: '09:00',
        hora_fin: '13:00'
      });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('PROFESIONAL no puede crear horario para otro profesional prof-2 (403)', async () => {
    const res = await request(app)
      .post('/api/schedules')
      .set('Authorization', `Bearer ${tokenProf}`)
      .send({
        professional_id: 'prof-2',
        dia_semana: 4,
        hora_inicio: '09:00',
        hora_fin: '13:00'
      });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('Rechaza hora_inicio >= hora_fin (422)', async () => {
    const res = await request(app)
      .post('/api/schedules')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        professional_id: 'prof-1',
        dia_semana: 4,
        hora_inicio: '18:00',
        hora_fin: '09:00'
      });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
