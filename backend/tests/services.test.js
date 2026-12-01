// ============================================================
// services.test.js — Tests Jest + Supertest para PT-2
// AGENTS.md v1.3 | RF-04, RF-05 | RBAC §7 y §7.1
// ============================================================

import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/config/db.js';

let tokenAdmin = '';
let tokenProf = '';
let tokenCliente = '';

async function limpiarServiciosPrueba() {
  await pool.query(`DELETE FROM services WHERE nombre LIKE 'Test Servicio PT2%'`);
}

beforeAll(async () => {
  await limpiarServiciosPrueba();
  const resAdmin = await request(app).post('/api/auth/login').send({ email: 'daniel@agendapro.demo', password: 'secret' });
  tokenAdmin = resAdmin.body.token;
  const resProf = await request(app).post('/api/auth/login').send({ email: 'ana.torres@agendapro.demo', password: 'secret' });
  tokenProf = resProf.body.token;
  const resCli = await request(app).post('/api/auth/login').send({ email: 'maria.torres@gmail.com', password: 'secret' });
  tokenCliente = resCli.body.token;
});

afterAll(async () => {
  await limpiarServiciosPrueba();
  await pool.end();
});

describe('PT-2 GET, POST y PATCH /api/services', () => {
  test('GET /api/services?professional_id=prof-1 como PROFESIONAL retorna 200 con servicios semilla', async () => {
    const res = await request(app)
      .get('/api/services?professional_id=prof-1')
      .set('Authorization', `Bearer ${tokenProf}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(4);
    expect(res.body[0].id).toMatch(/^srv-/);
  });

  test('GET /api/services?professional_id=prof-1 como CLIENTE retorna solo servicios activos (200)', async () => {
    const res = await request(app)
      .get('/api/services?professional_id=prof-1')
      .set('Authorization', `Bearer ${tokenCliente}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.every((s) => s.activo === true)).toBe(true);
    expect(res.body.some((s) => s.id === 'srv-4')).toBe(false);
  });

  test('PROFESIONAL puede crear (201) y editar/desactivar (200) un servicio de su propio perfil', async () => {
    const resCreate = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenProf}`)
      .send({
        professional_id: 'prof-1',
        nombre: 'Test Servicio PT2',
        descripcion: 'Servicio temporal de prueba',
        duracion_min: 45,
        precio: 85.00,
        porcentaje_sena: 30
      });
    expect(resCreate.status).toBe(201);
    expect(resCreate.body.id).toMatch(/^srv-/);
    expect(resCreate.body.activo).toBe(true);

    const resPatch = await request(app)
      .patch(`/api/services/${resCreate.body.id}`)
      .set('Authorization', `Bearer ${tokenProf}`)
      .send({ activo: false, porcentaje_sena: 40 });
    expect(resPatch.status).toBe(200);
    expect(resPatch.body.activo).toBe(false);
    expect(resPatch.body.porcentaje_sena).toBe(40);
  });

  test('RF-05: rechaza porcentaje_sena fuera de 0-100 o precio negativo (422)', async () => {
    const resSena = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        professional_id: 'prof-1',
        nombre: 'Test Servicio PT2 Invalido',
        duracion_min: 30,
        precio: 50,
        porcentaje_sena: 120
      });
    expect(resSena.status).toBe(422);
    expect(resSena.body.error.code).toBe('VALIDATION_ERROR');

    const resPrecio = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        professional_id: 'prof-1',
        nombre: 'Test Servicio PT2 Negativo',
        duracion_min: 30,
        precio: -10,
        porcentaje_sena: 30
      });
    expect(resPrecio.status).toBe(422);
    expect(resPrecio.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('CLIENTE no puede crear servicios (403) y PROFESIONAL no puede crear para prof-2 (403)', async () => {
    const resCli = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenCliente}`)
      .send({
        professional_id: 'prof-1',
        nombre: 'Test Servicio PT2 Cliente',
        duracion_min: 30,
        precio: 50,
        porcentaje_sena: 30
      });
    expect(resCli.status).toBe(403);
    expect(resCli.body.error.code).toBe('FORBIDDEN');

    const resOtroProf = await request(app)
      .post('/api/services')
      .set('Authorization', `Bearer ${tokenProf}`)
      .send({
        professional_id: 'prof-2',
        nombre: 'Test Servicio PT2 Otro Prof',
        duracion_min: 30,
        precio: 50,
        porcentaje_sena: 30
      });
    expect(resOtroProf.status).toBe(403);
    expect(resOtroProf.body.error.code).toBe('FORBIDDEN');
  });
});
